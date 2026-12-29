/**
 * POST /api/guest/metrics — anonymous Guest Portal counters.
 *
 * Body is `{ event }` only. Geo is reduced server-side to country +
 * subdivision. The write is awaited before 204 so the function cannot
 * freeze before the blob lands.
 */

import type { APIRoute } from 'astro';
import { handleGuestMetrics, type GeoHint } from '@lib/guest-metrics';
import { guestMetricsStore } from '@lib/guest-metrics-store';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

function localsGeo(locals: unknown): GeoHint | null {
  const geo = (locals as { netlify?: { context?: { geo?: GeoHint } } })?.netlify?.context?.geo;
  return geo ?? null;
}

export const POST: APIRoute = async ({ request, locals }) => {
  return handleGuestMetrics(request, {
    geo: localsGeo(locals),
    store: guestMetricsStore(netlifyDeployHint(locals, request)),
  });
};

export const GET: APIRoute = async ({ request }) => handleGuestMetrics(request);

export const ALL: APIRoute = async ({ request }) => handleGuestMetrics(request);
