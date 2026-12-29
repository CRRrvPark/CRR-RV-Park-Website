import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  geoFromRequest,
  handleGuestMetrics,
  handleGuestStats,
  incrementDayDoc,
  parseMetricsBody,
  parseNfGeoHeader,
  reduceGeo,
  sanitizeDayDoc,
  summarizeDays,
  utcDay,
  type DayCounts,
  type MetricsStore,
} from './guest-metrics.ts';

class MemoryStore implements MetricsStore {
  docs = new Map<string, { data: unknown; etag: string }>();
  writes: unknown[] = [];
  failNext = 0;

  async getWithMetadata(key: string) {
    const entry = this.docs.get(key);
    return entry ? { data: structuredClone(entry.data), etag: entry.etag } : null;
  }

  async setJSON(key: string, data: unknown, options?: { onlyIfNew?: boolean; onlyIfMatch?: string }) {
    if (this.failNext > 0) {
      this.failNext -= 1;
      return { modified: false };
    }
    const current = this.docs.get(key);
    if (options?.onlyIfNew && current) return { modified: false };
    if (options?.onlyIfMatch && current?.etag !== options.onlyIfMatch) return { modified: false };
    const etag = `etag-${this.docs.size + 1}-${Math.random().toString(16).slice(2)}`;
    this.docs.set(key, { data: structuredClone(data), etag });
    this.writes.push(structuredClone(data));
    return { modified: true, etag };
  }
}

function metricsRequest(body: unknown, init: RequestInit & { origin?: string | null; geo?: string } = {}) {
  const headers = new Headers(init.headers);
  if (init.origin !== null) headers.set('origin', init.origin ?? 'https://crookedriverranchrv.com');
  if (init.geo) headers.set('x-nf-geo', init.geo);
  headers.set('content-type', 'application/json');
  return new Request('https://crookedriverranchrv.com/api/guest/metrics', {
    method: init.method ?? 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('guest metrics allowlist and body', () => {
  it('accepts only { event } with an allowlisted name', () => {
    assert.equal(parseMetricsBody(new TextEncoder().encode('{"event":"portal_view"}')), 'portal_view');
    assert.equal(parseMetricsBody(new TextEncoder().encode('{"event":"not_real"}')), null);
    assert.equal(parseMetricsBody(new TextEncoder().encode('{"event":"portal_view","ip":"1.1.1.1"}')), null);
    assert.equal(parseMetricsBody(new TextEncoder().encode('{"event":"portal_view","email":"a@b.c"}')), null);
  });

  it('rejects unknown events, extra fields, and non-POST', async () => {
    const store = new MemoryStore();
    const unknown = await handleGuestMetrics(metricsRequest({ event: 'page_view' }), { store });
    assert.equal(unknown.status, 400);

    const extra = await handleGuestMetrics(
      metricsRequest({ event: 'portal_view', ua: 'Mozilla', email: 'guest@example.com' }),
      { store },
    );
    assert.equal(extra.status, 400);

    const get = await handleGuestMetrics(
      new Request('https://crookedriverranchrv.com/api/guest/metrics', {
        method: 'GET',
        headers: { origin: 'https://crookedriverranchrv.com' },
      }),
      { store },
    );
    assert.equal(get.status, 405);
    assert.equal(store.docs.size, 0);
  });

  it('rejects oversized bodies and foreign origins', async () => {
    const store = new MemoryStore();
    const huge = await handleGuestMetrics(
      metricsRequest(`{"event":"portal_view","pad":"${'x'.repeat(400)}"}`),
      { store },
    );
    assert.equal(huge.status, 413);

    const foreign = await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { origin: 'https://evil.example' }),
      { store },
    );
    assert.equal(foreign.status, 403);

    const preview = await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { origin: 'https://deploy-preview-12--rvparksite.netlify.app' }),
      { store, now: new Date('2026-12-29T12:00:00Z') },
    );
    assert.equal(preview.status, 204);
  });
});

describe('guest metrics geo reduction', () => {
  it('keeps country and subdivision codes only', () => {
    assert.equal(reduceGeo({ country: { code: 'us' }, subdivision: { code: 'or' } }), 'US-OR');
    assert.equal(reduceGeo({ country: { code: 'IN' } }), 'IN');
    assert.equal(reduceGeo({}), 'XX');
    assert.equal(reduceGeo(null), 'XX');
  });

  it('parses JSON and base64 x-nf-geo and drops city / coordinates', () => {
    const raw = JSON.stringify({
      city: 'Terrebonne',
      country: { code: 'US', name: 'United States' },
      subdivision: { code: 'OR', name: 'Oregon' },
      latitude: 44.3,
      longitude: -121.2,
      postalCode: '97760',
    });
    assert.deepEqual(parseNfGeoHeader(raw), {
      country: { code: 'US' },
      subdivision: { code: 'OR' },
    });
    const encoded = Buffer.from(raw, 'utf8').toString('base64');
    assert.equal(reduceGeo(parseNfGeoHeader(encoded)), 'US-OR');
  });

  it('prefers function geo over the header and falls back to XX', () => {
    const req = new Request('https://crookedriverranchrv.com/api/guest/metrics', {
      headers: { 'x-nf-geo': JSON.stringify({ country: { code: 'IN' }, city: 'Pune' }) },
    });
    assert.equal(geoFromRequest(req, { country: { code: 'US' }, subdivision: { code: 'OR' } }), 'US-OR');
    assert.equal(geoFromRequest(req), 'IN');
    assert.equal(geoFromRequest(new Request('https://crookedriverranchrv.com/api/guest/metrics')), 'XX');
  });
});

describe('guest metrics aggregation and privacy', () => {
  it('increments date + event + geo counters and stores nothing else', async () => {
    const store = new MemoryStore();
    const now = new Date('2026-12-29T18:00:00Z');
    const first = await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { geo: JSON.stringify({ country: { code: 'US' }, subdivision: { code: 'OR' }, city: 'Bend' }) }),
      { store, now },
    );
    const second = await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { geo: JSON.stringify({ country: { code: 'US' }, subdivision: { code: 'OR' } }) }),
      { store, now },
    );
    const india = await handleGuestMetrics(
      metricsRequest({ event: 'app_installed' }, { geo: JSON.stringify({ country: { code: 'IN' }, subdivision: { code: 'MH' } }) }),
      { store, now },
    );
    assert.equal(first.status, 204);
    assert.equal(second.status, 204);
    assert.equal(india.status, 204);

    const stored = store.docs.get('2026-12-29')?.data as DayCounts;
    assert.deepEqual(stored, {
      portal_view: { 'US-OR': 2 },
      app_installed: { 'IN-MH': 1 },
    });

    const serialized = JSON.stringify(stored);
    for (const leak of ['Bend', 'Terrebonne', '97760', 'Mozilla', '1.1.1.1', 'email', 'cookie', 'latitude']) {
      assert.equal(serialized.includes(leak), false, leak);
    }
    assert.deepEqual(Object.keys(stored).sort(), ['app_installed', 'portal_view']);
  });

  it('strips unexpected keys if a blob was tampered with', () => {
    const clean = sanitizeDayDoc({
      portal_view: { 'US-OR': 3, 'not a geo': 9 },
      stolen_email: { 'US-OR': 1 },
      ip: '8.8.8.8',
    });
    assert.deepEqual(clean, { portal_view: { 'US-OR': 3 } });
  });

  it('retries a conflicting write and still returns 204', async () => {
    const store = new MemoryStore();
    store.failNext = 1;
    const res = await handleGuestMetrics(metricsRequest({ event: 'tab_home' }), {
      store,
      now: new Date('2026-12-29T00:00:00Z'),
      geo: { country: { code: 'US' }, subdivision: { code: 'OR' } },
    });
    assert.equal(res.status, 204);
    assert.deepEqual(store.docs.get(utcDay(new Date('2026-12-29T00:00:00Z')))?.data, {
      tab_home: { 'US-OR': 1 },
    });
  });

  it('caps a runaway bucket without throwing', () => {
    const capped = incrementDayDoc({ portal_view: { 'US-OR': 20_000 } }, 'portal_view', 'US-OR');
    assert.equal(capped.portal_view['US-OR'], 20_000);
  });
});

describe('guest stats endpoint', () => {
  const now = new Date('2026-12-29T12:00:00Z');

  async function seededStore() {
    const store = new MemoryStore();
    await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { geo: JSON.stringify({ country: { code: 'US' }, subdivision: { code: 'OR' } }) }),
      { store, now },
    );
    await handleGuestMetrics(
      metricsRequest({ event: 'portal_view' }, { geo: JSON.stringify({ country: { code: 'IN' } }) }),
      { store, now },
    );
    await handleGuestMetrics(
      metricsRequest({ event: 'standalone_open' }, { geo: JSON.stringify({ country: { code: 'US' }, subdivision: { code: 'WA' } }) }),
      { store, now },
    );
    return store;
  }

  it('returns 503 when GUEST_STATS_TOKEN is unset', async () => {
    const res = await handleGuestStats(new Request('https://crookedriverranchrv.com/api/guest/stats?days=30'), {
      token: '',
      now,
    });
    assert.equal(res.status, 503);
    assert.equal(res.headers.get('Cache-Control')?.includes('no-store'), true);
    assert.equal(res.headers.get('X-Robots-Tag')?.includes('noindex'), true);
  });

  it('rejects a missing or wrong bearer token', async () => {
    const store = await seededStore();
    const missing = await handleGuestStats(new Request('https://crookedriverranchrv.com/api/guest/stats'), {
      store,
      token: 'correct-token',
      now,
    });
    assert.equal(missing.status, 401);

    const wrong = await handleGuestStats(
      new Request('https://crookedriverranchrv.com/api/guest/stats', {
        headers: { authorization: 'Bearer wrong-token' },
      }),
      { store, token: 'correct-token', now },
    );
    assert.equal(wrong.status, 401);
  });

  it('returns totals, per-day series, countries, and US states', async () => {
    const store = await seededStore();
    const res = await handleGuestStats(
      new Request('https://crookedriverranchrv.com/api/guest/stats?days=2', {
        headers: { authorization: 'Bearer correct-token' },
      }),
      { store, token: 'correct-token', now },
    );
    assert.equal(res.status, 200);
    const body = await res.json() as {
      days: number;
      totals: Record<string, number>;
      series: Record<string, Record<string, number>>;
      countries: Record<string, Record<string, number>>;
      usStates: Record<string, Record<string, number>>;
    };
    assert.equal(body.days, 2);
    assert.equal(body.totals.portal_view, 2);
    assert.equal(body.totals.standalone_open, 1);
    assert.equal(body.series['2026-12-29'].portal_view, 2);
    assert.equal(body.countries.portal_view.US, 1);
    assert.equal(body.countries.portal_view.IN, 1);
    assert.equal(body.usStates.portal_view.OR, 1);
    assert.equal(body.usStates.standalone_open.WA, 1);
    const text = JSON.stringify(body);
    assert.equal(text.includes('correct-token'), false);
  });

  it('summarizes empty days without inventing geo detail', () => {
    const summary = summarizeDays(['2026-12-28', '2026-12-29'], {
      '2026-12-29': { portal_view: { XX: 4 } },
    });
    assert.equal(summary.totals.portal_view, 4);
    assert.equal(summary.countries.portal_view.XX, 4);
    assert.deepEqual(summary.usStates.portal_view, {});
  });
});
