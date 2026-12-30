/**
 * POST/GET /api/guest/reservations-purge — delete lookup rows 30 days after departure.
 * Auth: admin session or x-cron-secret. The scheduled Netlify function is the
 * daily runner; this route is the manual/cron fallback.
 */

import type { APIRoute } from 'astro';
import { handleError, json, requireScheduledOrAuth } from '@lib/api';
import { purgeExpiredGuestReservations } from '@lib/guest-reservations-store';

export const prerender = false;

async function runPurge(): Promise<Response> {
  const deleted = await purgeExpiredGuestReservations();
  console.info('[guest-reservations-purge] deleted', deleted);
  return json({ ok: true, deleted });
}

export const POST: APIRoute = async ({ request }) => {
  try {
    await requireScheduledOrAuth(request);
    return await runPurge();
  } catch (err) {
    return handleError(err);
  }
};

export const GET: APIRoute = POST;
