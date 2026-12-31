/**
 * POST /api/admin/reservations — staff search of imported Firefly stays.
 *
 * Admin session required (editor or owner). Uses the service role.
 * Unauthenticated requests get 401. Search terms are not logged.
 */

import type { APIRoute } from 'astro';
import { handleAdminReservationsSearch } from '@lib/guest-reservations-admin';

export const prerender = false;

export const GET: APIRoute = ({ request }) => handleAdminReservationsSearch(request);
export const POST: APIRoute = ({ request }) => handleAdminReservationsSearch(request);
