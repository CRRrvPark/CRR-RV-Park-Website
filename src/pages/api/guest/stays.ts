/**
 * GET /api/guest/stays — current and upcoming stays for the signed-in guest.
 * Verifies the Supabase JWT, then reads guest_reservations with the service
 * role filtered to that verified email. Never returns another guest's stay.
 */

import type { APIRoute } from 'astro';
import { handleError } from '@lib/api';
import { handleGuestStays } from '@lib/guest-auth-http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  try {
    return await handleGuestStays(request);
  } catch (err) {
    return handleError(err);
  }
};

export const ALL: APIRoute = async ({ request }) => {
  try {
    return await handleGuestStays(request);
  } catch (err) {
    return handleError(err);
  }
};
