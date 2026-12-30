/** Client-safe Guest Portal auth constants and role helpers. No Node crypto. */

import type { UserRole } from './rbac';

export const GUEST_AUTH_STORAGE_KEY = 'crr-guest-auth';
export const GUEST_CODE_SENT_MESSAGE =
  'If that email can receive mail, we sent a 6-digit code. Check your inbox, and your spam folder.';

/** Guest email OTP stays off until the owner sets PUBLIC_GUEST_SIGNIN_ENABLED=true. */
export function parseGuestSigninEnabled(value: unknown): boolean {
  return String(value ?? '').trim().toLowerCase() === 'true';
}

export function guestSigninEnabled(): boolean {
  const fromProcess =
    typeof process !== 'undefined' ? process.env.PUBLIC_GUEST_SIGNIN_ENABLED : undefined;
  let fromMeta: unknown;
  try {
    fromMeta = import.meta.env?.PUBLIC_GUEST_SIGNIN_ENABLED;
  } catch {
    fromMeta = undefined;
  }
  return parseGuestSigninEnabled(fromProcess || fromMeta);
}

export interface GuestAuthUser {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
  app_metadata?: Record<string, unknown> | null;
}

export interface AppUsersRow {
  id: string;
  email: string;
  display_name: string;
  role: UserRole;
  is_active: boolean;
}

export interface AdminAccessUser {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
}

/**
 * Admin access is granted only from app_users. JWT user_metadata / app_metadata
 * roles are ignored so a guest cannot promote themselves.
 */
export function adminUserFromRecords(
  authUser: GuestAuthUser | null | undefined,
  appUsersRow: AppUsersRow | null | undefined,
): AdminAccessUser | null {
  if (!authUser || !appUsersRow) return null;
  if (appUsersRow.id !== authUser.id) return null;
  if (!appUsersRow.is_active) return null;
  return {
    id: appUsersRow.id,
    email: appUsersRow.email,
    displayName: appUsersRow.display_name,
    role: appUsersRow.role,
    isActive: appUsersRow.is_active,
  };
}

export function jwtMetadataRole(user: GuestAuthUser | null | undefined): unknown {
  return user?.app_metadata?.role ?? user?.user_metadata?.role ?? null;
}
