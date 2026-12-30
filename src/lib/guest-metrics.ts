/**
 * Privacy-first Guest Portal metrics.
 *
 * Persist only UTC-day aggregate counters:
 *   { [event]: { ["US-OR"]: n } }
 *
 * Never store IP, user agent, cookies, visitor IDs, referrers, form
 * contents, or any other personal identifier.
 */

import { createHash, timingSafeEqual } from 'node:crypto';

export const GUEST_METRIC_EVENTS = [
  'portal_view',
  'standalone_open',
  'install_prompt_shown',
  'install_prompt_accepted',
  'install_prompt_dismissed',
  'app_installed',
  'ios_install_help_viewed',
  'tab_home',
  'tab_explore',
  'tab_policies',
  'tab_requests',
  'tab_feedback',
  'directions_tap',
  'call_tap',
  'firefly_tap',
  'review_tap',
  'request_submitted',
  'feedback_submitted',
  'policy_signed',
] as const;

export type GuestMetricEvent = (typeof GUEST_METRIC_EVENTS)[number];

export const GUEST_METRICS_STORE = 'guest-metrics';
export const GUEST_METRICS_PREVIEW_STORE = 'guest-metrics-preview';
export const MAX_METRICS_BODY_BYTES = 256;
export const MAX_COUNT_PER_BUCKET = 20_000;
export const MAX_COUNT_PER_DAY = 200_000;
export const DEFAULT_STATS_DAYS = 30;
export const MAX_STATS_DAYS = 90;
export const METRICS_WRITE_RETRIES = 8;

const EVENT_SET = new Set<string>(GUEST_METRIC_EVENTS);
const GEO_KEY_RE = /^(XX|[A-Z]{2}(?:-[A-Z0-9]{1,3})?)$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const SUBDIVISION_RE = /^[A-Z0-9]{1,3}$/;

export type DayCounts = Record<string, Record<string, number>>;

export interface GeoHint {
  country?: { code?: string | null } | null;
  subdivision?: { code?: string | null } | null;
}

export interface MetricsStore {
  getWithMetadata(
    key: string,
    options?: { type?: 'json'; consistency?: 'strong' | 'eventual' },
  ): Promise<{ data: unknown; etag?: string } | null>;
  setJSON(
    key: string,
    data: unknown,
    options?: { onlyIfNew?: boolean; onlyIfMatch?: string },
  ): Promise<{ modified: boolean; etag?: string }>;
}

export interface MetricsHandlerOptions {
  geo?: GeoHint | null;
  store?: MetricsStore | null;
  now?: Date;
  allowedHosts?: (host: string) => boolean;
}

export interface StatsHandlerOptions {
  store?: MetricsStore | null;
  token?: string | null;
  now?: Date;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  'X-Robots-Tag': 'noindex, nofollow',
};

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function isGuestMetricEvent(value: unknown): value is GuestMetricEvent {
  return typeof value === 'string' && EVENT_SET.has(value);
}

export function metricsStoreName(mode: 'production' | 'preview' | string | undefined = process.env.CONTEXT): string {
  return mode === 'production' ? GUEST_METRICS_STORE : GUEST_METRICS_PREVIEW_STORE;
}

export function noStoreHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { ...NO_STORE_HEADERS, ...extra };
}

function emptyResponse(status: number): Response {
  return new Response(null, { status, headers: noStoreHeaders() });
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: noStoreHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
  });
}

function sanitizeCountry(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return COUNTRY_RE.test(code) ? code : null;
}

function sanitizeSubdivision(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return SUBDIVISION_RE.test(code) ? code : null;
}

/** Reduce Netlify geo to `US-OR`, `US`, or `XX`. Drops city, coords, names. */
export function reduceGeo(geo: GeoHint | null | undefined): string {
  const country = sanitizeCountry(geo?.country?.code);
  if (!country) return 'XX';
  const subdivision = sanitizeSubdivision(geo?.subdivision?.code);
  return subdivision ? `${country}-${subdivision}` : country;
}

export function parseNfGeoHeader(raw: string | null): GeoHint | null {
  if (!raw) return null;
  const tryParse = (text: string): GeoHint | null => {
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') return null;
      const country = parsed.country && typeof parsed.country === 'object'
        ? (parsed.country as { code?: unknown })
        : null;
      const subdivision = parsed.subdivision && typeof parsed.subdivision === 'object'
        ? (parsed.subdivision as { code?: unknown })
        : null;
      return {
        country: country ? { code: typeof country.code === 'string' ? country.code : null } : null,
        subdivision: subdivision
          ? { code: typeof subdivision.code === 'string' ? subdivision.code : null }
          : null,
      };
    } catch {
      return null;
    }
  };

  const direct = tryParse(raw);
  if (direct) return direct;
  try {
    return tryParse(Buffer.from(raw, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}

export function geoFromRequest(request: Request, localsGeo?: GeoHint | null): string {
  if (localsGeo && (localsGeo.country?.code || localsGeo.subdivision?.code)) {
    return reduceGeo(localsGeo);
  }
  return reduceGeo(parseNfGeoHeader(request.headers.get('x-nf-geo')));
}

export function hostFromUrl(raw: string | null): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isAllowedMetricsHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  if (h === 'crookedriverranchrv.com' || h === 'www.crookedriverranchrv.com') return true;
  if (h === 'localhost' || h === '127.0.0.1') return true;
  if (h.endsWith('.netlify.app')) return true;
  return false;
}

export function requestOriginHost(request: Request): string | null {
  return hostFromUrl(request.headers.get('origin')) ?? hostFromUrl(request.headers.get('referer'));
}

export function sanitizeDayDoc(raw: unknown): DayCounts {
  const out: DayCounts = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [event, regions] of Object.entries(raw as Record<string, unknown>)) {
    if (!isGuestMetricEvent(event) || !regions || typeof regions !== 'object' || Array.isArray(regions)) {
      continue;
    }
    const bucket: Record<string, number> = {};
    for (const [geo, count] of Object.entries(regions as Record<string, unknown>)) {
      if (!GEO_KEY_RE.test(geo)) continue;
      const n = typeof count === 'number' ? count : Number(count);
      if (!Number.isFinite(n) || n <= 0) continue;
      bucket[geo] = Math.min(Math.floor(n), MAX_COUNT_PER_BUCKET);
    }
    if (Object.keys(bucket).length > 0) out[event] = bucket;
  }
  return out;
}

export function dayTotal(doc: DayCounts): number {
  let total = 0;
  for (const regions of Object.values(doc)) {
    for (const n of Object.values(regions)) total += n;
  }
  return total;
}

export function incrementDayDoc(doc: DayCounts, event: GuestMetricEvent, geoKey: string): DayCounts {
  const next: DayCounts = {};
  for (const [name, regions] of Object.entries(doc)) {
    next[name] = { ...regions };
  }
  const key = GEO_KEY_RE.test(geoKey) ? geoKey : 'XX';
  const bucket = { ...(next[event] ?? {}) };
  const current = bucket[key] ?? 0;
  if (current >= MAX_COUNT_PER_BUCKET || dayTotal(next) >= MAX_COUNT_PER_DAY) {
    return next;
  }
  bucket[key] = current + 1;
  next[event] = bucket;
  return next;
}

export async function incrementMetric(
  store: MetricsStore,
  day: string,
  event: GuestMetricEvent,
  geoKey: string,
): Promise<void> {
  for (let attempt = 0; attempt < METRICS_WRITE_RETRIES; attempt += 1) {
    const entry = await store.getWithMetadata(day, { type: 'json', consistency: 'strong' });
    const current = sanitizeDayDoc(entry?.data);
    const next = incrementDayDoc(current, event, geoKey);
    if (JSON.stringify(next) === JSON.stringify(current) && dayTotal(current) > 0) {
      return;
    }
    const result = entry?.etag
      ? await store.setJSON(day, next, { onlyIfMatch: entry.etag })
      : await store.setJSON(day, next, { onlyIfNew: true });
    if (result.modified) return;
  }
  throw new Error('metrics write retries exhausted');
}

async function readBodyBytes(request: Request): Promise<Uint8Array | 'too_large'> {
  const declared = Number(request.headers.get('content-length') || '');
  if (Number.isFinite(declared) && declared > MAX_METRICS_BODY_BYTES) return 'too_large';
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength > MAX_METRICS_BODY_BYTES) return 'too_large';
  return buf;
}

export function parseMetricsBody(bytes: Uint8Array): GuestMetricEvent | null {
  if (bytes.byteLength === 0) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const keys = Object.keys(parsed as Record<string, unknown>);
  if (keys.length !== 1 || keys[0] !== 'event') return null;
  const event = (parsed as { event?: unknown }).event;
  return isGuestMetricEvent(event) ? event : null;
}

export async function handleGuestMetrics(
  request: Request,
  options: MetricsHandlerOptions = {},
): Promise<Response> {
  if (request.method !== 'POST') return emptyResponse(405);

  const host = requestOriginHost(request);
  const allowed = options.allowedHosts ?? isAllowedMetricsHost;
  if (!host || !allowed(host)) return emptyResponse(403);

  let bytes: Uint8Array | 'too_large';
  try {
    bytes = await readBodyBytes(request);
  } catch {
    return emptyResponse(400);
  }
  if (bytes === 'too_large') return emptyResponse(413);

  const event = parseMetricsBody(bytes);
  if (!event) return emptyResponse(400);

  const geoKey = geoFromRequest(request, options.geo);
  const day = utcDay(options.now);
  const store = options.store;
  if (!store) {
    console.error('[guest-metrics] blobs store unavailable');
  } else {
    try {
      await incrementMetric(store, day, event, geoKey);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'unknown error';
      console.error('[guest-metrics] write failed', message);
    }
  }
  return emptyResponse(204);
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

export function tokensMatch(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

export function parseStatsDays(raw: string | null): number {
  const n = Number.parseInt(raw || '', 10);
  if (!Number.isFinite(n)) return DEFAULT_STATS_DAYS;
  return Math.min(MAX_STATS_DAYS, Math.max(1, n));
}

export function utcDaysBack(days: number, now = new Date()): string[] {
  const out: string[] = [];
  const end = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = days - 1; i >= 0; i -= 1) {
    out.push(new Date(end - i * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

function addCount(map: Record<string, number>, key: string, n: number) {
  map[key] = (map[key] ?? 0) + n;
}

function topEntries(map: Record<string, number>, limit = 25): Record<string, number> {
  return Object.fromEntries(
    Object.entries(map)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit),
  );
}

export function summarizeDays(
  days: string[],
  docs: Record<string, DayCounts>,
): {
  totals: Record<string, number>;
  series: Record<string, Record<string, number>>;
  countries: Record<string, Record<string, number>>;
  usStates: Record<string, Record<string, number>>;
} {
  const totals: Record<string, number> = {};
  const series: Record<string, Record<string, number>> = {};
  const countries: Record<string, Record<string, number>> = {};
  const usStates: Record<string, Record<string, number>> = {};

  for (const event of GUEST_METRIC_EVENTS) {
    totals[event] = 0;
    countries[event] = {};
    usStates[event] = {};
  }

  for (const day of days) {
    const doc = docs[day] ?? {};
    const daySeries: Record<string, number> = {};
    for (const event of GUEST_METRIC_EVENTS) daySeries[event] = 0;

    for (const [event, regions] of Object.entries(doc)) {
      if (!isGuestMetricEvent(event)) continue;
      for (const [geo, count] of Object.entries(regions)) {
        totals[event] += count;
        daySeries[event] += count;
        const country = geo === 'XX' ? 'XX' : geo.slice(0, 2);
        addCount(countries[event], country, count);
        if (country === 'US' && geo.startsWith('US-') && geo.length > 3) {
          addCount(usStates[event], geo.slice(3), count);
        }
      }
    }
    series[day] = daySeries;
  }

  for (const event of GUEST_METRIC_EVENTS) {
    countries[event] = topEntries(countries[event]);
    usStates[event] = topEntries(usStates[event]);
  }

  return { totals, series, countries, usStates };
}

export async function handleGuestStats(
  request: Request,
  options: StatsHandlerOptions = {},
): Promise<Response> {
  if (request.method !== 'GET') return emptyResponse(405);

  const expected = (options.token ?? process.env.GUEST_STATS_TOKEN ?? '').trim();
  if (!expected) {
    return jsonResponse({ error: 'Guest stats are not configured.' }, 503);
  }

  const provided = bearerToken(request);
  if (!provided || !tokensMatch(provided, expected)) {
    return jsonResponse({ error: 'Unauthorized.' }, 401);
  }

  const url = new URL(request.url);
  const days = parseStatsDays(url.searchParams.get('days'));
  const dayKeys = utcDaysBack(days, options.now);
  const docs: Record<string, DayCounts> = {};
  const store = options.store;

  if (store) {
    for (const day of dayKeys) {
      try {
        const entry = await store.getWithMetadata(day, { type: 'json', consistency: 'strong' });
        docs[day] = sanitizeDayDoc(entry?.data);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'unknown error';
        console.error('[guest-metrics] stats read failed', message);
        docs[day] = {};
      }
    }
  }

  const summary = summarizeDays(dayKeys, docs);
  return jsonResponse(
    {
      days,
      from: dayKeys[0],
      to: dayKeys[dayKeys.length - 1],
      ...summary,
    },
    200,
  );
}
