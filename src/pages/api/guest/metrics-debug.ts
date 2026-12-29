/**
 * Temporary preview-only readback for Guest App counters.
 * Removed before merge. Never enabled on the production host.
 */

import type { APIRoute } from 'astro';
import { handleGuestStats, utcDay } from '@lib/guest-metrics';
import { guestMetricsStore } from '@lib/guest-metrics-store';
import { netlifyDeployHint, productionHost, resolveDeployMode } from '@lib/netlify-blobs-store';

export const prerender = false;

export const GET: APIRoute = async ({ request, locals }) => {
  const hint = netlifyDeployHint(locals, request);
  if (productionHost(hint.host) || resolveDeployMode(hint) === 'production') {
    return new Response(null, { status: 404 });
  }

  const url = new URL(request.url);
  url.searchParams.set('days', '1');
  const fake = new Request(url, {
    method: 'GET',
    headers: { authorization: 'Bearer preview-debug' },
  });
  const res = await handleGuestStats(fake, {
    store: guestMetricsStore(hint),
    token: 'preview-debug',
  });
  const body = await res.json() as { totals?: Record<string, number> };
  return new Response(JSON.stringify({
    day: utcDay(),
    store: 'guest-metrics-preview',
    totals: body.totals ?? {},
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
};
