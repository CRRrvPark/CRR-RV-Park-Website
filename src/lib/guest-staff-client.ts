/**
 * Browser helpers for Guest Portal staff mode.
 *
 * Password sign-in reuses the admin Supabase session (default storage key)
 * so a staff login already on this device carries into /guest, and a guest
 * OTP session in crr-guest-auth stays separate. A guest-code JWT still
 * counts as staff when that user has an active owner or editor app_users row.
 */

import { browserClient } from './supabase';
import { guestBrowserClient } from './guest-supabase';
import { STAFF_SESSION_PATH } from './guest-staff';

export type StaffSessionSource = 'admin' | 'guest';

export const STAFF_ARMED_KEY = 'crr-guest-staff-armed';

export interface StaffSession {
  token: string;
  source: StaffSessionSource;
}

export function armStaffSession(): void {
  try {
    sessionStorage.setItem(STAFF_ARMED_KEY, '1');
  } catch {
    /* private mode */
  }
}

export function disarmStaffSession(): void {
  try {
    sessionStorage.removeItem(STAFF_ARMED_KEY);
  } catch {
    /* private mode */
  }
}

export function staffSessionArmed(): boolean {
  try {
    return sessionStorage.getItem(STAFF_ARMED_KEY) === '1';
  } catch {
    return false;
  }
}

async function tokenIsStaff(token: string): Promise<boolean> {
  const response = await fetch(STAFF_SESSION_PATH, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.ok;
}

export async function readStaffSession(): Promise<StaffSession | null> {
  // A leftover admin login on a shared tablet must not open staff search
  // for the next visitor. Staff mode starts only after Staff sign in on
  // this tab, which sets a sessionStorage flag.
  if (!staffSessionArmed()) return null;

  try {
    const admin = await browserClient().auth.getSession();
    const adminToken = admin.data.session?.access_token;
    if (adminToken && (await tokenIsStaff(adminToken))) {
      return { token: adminToken, source: 'admin' };
    }
  } catch {
    /* admin client may be unavailable */
  }

  try {
    const guest = await guestBrowserClient().auth.getSession();
    const guestToken = guest.data.session?.access_token;
    if (guestToken && (await tokenIsStaff(guestToken))) {
      return { token: guestToken, source: 'guest' };
    }
  } catch {
    /* guest client may be unavailable */
  }

  return null;
}

export async function signOutStaffSession(_source: StaffSessionSource | null = null): Promise<void> {
  disarmStaffSession();
  try {
    await browserClient().auth.signOut();
  } catch {
    /* ignore */
  }
  try {
    await guestBrowserClient().auth.signOut();
  } catch {
    /* ignore */
  }
}
