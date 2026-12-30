/**
 * POST /api/guest/reservation-lookup — privacy-first stay lookup.
 *
 * Requires last name + arrival date + (email or phone). Returns one
 * reservation's first name, site, dates, and status. Never returns
 * contact fields. Misses and ambiguous matches share a generic not found.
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
