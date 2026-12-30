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

export interface StaffSession {
  token: string;
  source: StaffSessionSource;
}

async function tokenIsStaff(token: string): Promise<boolean> {
  const response = await fetch(STAFF_SESSION_PATH, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return response.ok;
}

export async function readStaffSession(): Promise<StaffSession | null> {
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

export async function signOutStaffSession(source: StaffSessionSource | null): Promise<void> {
  if (source === 'admin' || source === null) {
    try {
      await browserClient().auth.signOut();
    } catch {
      /* ignore */
    }
  }
  if (source === 'guest' || source === null) {
    try {
      await guestBrowserClient().auth.signOut();
    } catch {
      /* ignore */
    }
  }
}
