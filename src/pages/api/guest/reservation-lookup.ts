/**
 * POST /api/guest/reservation-lookup — privacy-first stay lookup.
 *
 * Last name + (email or phone). Arrival date is optional and only narrows
 * results. Returns current and upcoming stays with a hashed id, first name,
 * site, dates, and status. Never returns contact fields. Misses share a
 * generic not found. Per-IP and per-target rate limits apply.
 */

import type { APIRoute } from 'astro';
import { handleError } from '@lib/api';
import { handleReservationLookup } from '@lib/guest-reservations-lookup';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    return await handleReservationLookup(request, {
      deployHint: netlifyDeployHint(locals, request),
    });
  } catch (err) {
    return handleError(err);
  }
};

export const ALL: APIRoute = async ({ request, locals }) => {
  try {
    return await handleReservationLookup(request, {
      deployHint: netlifyDeployHint(locals, request),
    });
  } catch (err) {
    return handleError(err);
  }
};
