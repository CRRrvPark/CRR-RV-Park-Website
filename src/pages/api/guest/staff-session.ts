/**
 * GET /api/guest/staff-session — whether this JWT belongs to an active
 * owner or editor. Guests and unauthenticated callers get 401.
 */

import type { APIRoute } from 'astro';
import { handleStaffSession } from '@lib/guest-staff-http';

export const prerender = false;

export const GET: APIRoute = ({ request }) => handleStaffSession(request);
export const POST: APIRoute = ({ request }) => handleStaffSession(request);
