/**
 * POST /api/guest/reservations-purge — delete lookup rows 30 days after departure.
 * Auth: editor/owner session or x-cron-secret. GET is rejected so a logged-in
 * browser cannot trigger a purge by opening the URL. The scheduled Netlify
 * function is the daily runner; this route is the manual/cron fallback.
 */

import type { APIRoute } from 'astro';
import { handleError, json, requireRole, UnauthenticatedError } from '@lib/api';
import { verifyRequestUser } from '@lib/auth';
import { purgeExpiredGuestReservations } from '@lib/guest-reservations-store';

export const prerender = false;

async function requirePurgeAuth(request: Request): Promise<void> {
  const expected = (typeof process !== 'undefined' ? process.env.SCHEDULED_FN_SECRET : undefined)
    ?? (import.meta.env as { SCHEDULED_FN_SECRET?: string }).SCHEDULED_FN_SECRET;
  const fromHeader = request.headers.get('x-cron-secret');
  if (expected && fromHeader && fromHeader === expected) return;

  const user = await verifyRequestUser(request);
  if (!user) {
    if (!expected) {
      throw new UnauthenticatedError('Scheduled endpoints are disabled: SCHEDULED_FN_SECRET is not configured.');
    }
    throw new UnauthenticatedError('Missing or invalid cron secret (expected in x-cron-secret header)');
  }
  await requireRole(request, 'import_guest_reservations');
}

async function runPurge(): Promise<Response> {
  const deleted = await purgeExpiredGuestReservations();
  console.info('[guest-reservations-purge] deleted', deleted);
  return json({ ok: true, deleted });
}

export const POST: APIRoute = async ({ request }) => {
  try {
    await requirePurgeAuth(request);
    return await runPurge();
  } catch (err) {
    return handleError(err);
  }
};

export const GET: APIRoute = async () => json({ error: 'Method not allowed.' }, 405);
