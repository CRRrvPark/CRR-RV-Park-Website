/**
 * GET /api/guest/stats?days=30 — aggregate Guest Portal counters.
 *
 * Protected by GUEST_STATS_TOKEN. Returns 503 when that env var is unset.
 * Never logs the token.
 */

import type { APIRoute } from 'astro';
import { handleGuestStats } from '@lib/guest-metrics';
import { guestMetricsStore } from '@lib/guest-metrics-store';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

function statsToken(): string | null {
  const fromProcess = typeof process !== 'undefined' ? process.env.GUEST_STATS_TOKEN : undefined;
  const fromMeta = (import.meta.env as { GUEST_STATS_TOKEN?: string }).GUEST_STATS_TOKEN;
  const value = (fromProcess || fromMeta || '').trim();
  return value || null;
}

export const GET: APIRoute = async ({ request, locals }) => {
  return handleGuestStats(request, {
    store: guestMetricsStore(netlifyDeployHint(locals, request)),
    token: statsToken(),
  });
};

export const POST: APIRoute = async ({ request }) => handleGuestStats(request);

export const ALL: APIRoute = async ({ request }) => handleGuestStats(request);
