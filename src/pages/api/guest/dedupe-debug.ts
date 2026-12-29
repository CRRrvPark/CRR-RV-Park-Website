/**
 * Temporary preview-only probe for Guest Portal duplicate detection.
 * Writes a short-lived blobs key and never sends office email.
 * Removed before merge. Never enabled on the production host.
 */

import type { APIRoute } from 'astro';
import { createBlobsDedupeStore } from '@lib/guest-portal-dedupe-store';
import { netlifyDeployHint, productionHost, resolveDeployMode } from '@lib/netlify-blobs-store';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const hint = netlifyDeployHint(locals, request);
  if (productionHost(hint.host) || resolveDeployMode(hint) === 'production') {
    return new Response(null, { status: 404 });
  }

  const store = createBlobsDedupeStore(hint);
  if (!store) {
    return new Response(JSON.stringify({ ok: false, error: 'store unavailable' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const key = `probe:preview-dedupe`;
  const now = Date.now();
  const record = {
    status: 'pending' as const,
    referenceId: 'CRR-F-PROBE',
    stored: false,
    createdAt: now,
    expiresAt: now + 60_000,
  };

  try {
    await store.delete(key);
    const first = await store.setIfNew(key, record);
    const second = await store.setIfNew(key, record);
    const read = await store.get(key);
    await store.delete(key);
    const gone = await store.get(key);
    const ok = first === true && second === false && read?.referenceId === 'CRR-F-PROBE' && gone === null;
    return new Response(JSON.stringify({
      ok,
      first,
      second,
      persisted: Boolean(read),
      deleted: gone === null,
    }), {
      status: ok ? 200 : 500,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error';
    console.error('[guest-dedupe] preview probe failed', message);
    return new Response(JSON.stringify({ ok: false, error: 'probe failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
};
