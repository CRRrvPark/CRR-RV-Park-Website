/**
 * Staff-session probe for Guest Portal staff mode.
 * Guests and unauthenticated callers get 401. Search terms are never involved.
 */

import { isGuestStaffRole } from './guest-staff';
import type { UserRole } from './rbac';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export async function handleStaffSession(
  request: Request,
  options: {
    verifyUser?: (request: Request) => Promise<{ role: UserRole } | null>;
  } = {},
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const verifyUser = options.verifyUser ?? (await import('./auth')).verifyRequestUser;
  const user = await verifyUser(request);
  if (!user) return json({ error: 'Authentication required' }, 401);
  if (!isGuestStaffRole(user.role)) {
    return json({ error: 'This action requires capability: view_guest_reservations' }, 403);
  }
  return json({ ok: true, staff: true, role: user.role }, 200);
}
