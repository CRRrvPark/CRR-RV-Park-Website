/**
 * Guest Portal passwordless sign-in helpers.
 *
 * Guests prove control of an email with a 6-digit code or magic link.
 * Stay matching uses the verified email only. Admin roles never come from
 * JWT metadata — staff still need an active app_users row.
 */

import { createHash } from 'node:crypto';
import {
  isCurrentOrUpcoming,
  looksLikeLookupEmail,
  normalizeEmail,
  parkTodayIso,
  toPublicReservation,
  type GuestReservationRow,
  type LookupRateStore,
  type PublicReservation,
  type RateBucket,
} from './guest-reservations';
import {
  GUEST_AUTH_STORAGE_KEY,
  GUEST_CODE_SENT_MESSAGE,
  adminUserFromRecords,
  jwtMetadataRole,
  type AdminAccessUser,
  type AppUsersRow,
  type GuestAuthUser,
} from './guest-auth-public';

export {
  GUEST_AUTH_STORAGE_KEY,
  GUEST_CODE_SENT_MESSAGE,
  adminUserFromRecords,
  jwtMetadataRole,
};
export type { AdminAccessUser, AppUsersRow, GuestAuthUser };
export const GUEST_AUTH_MAX_BODY_BYTES = 2048;
export const GUEST_CODE_RATE_WINDOW_MS = 10 * 60 * 1000;
export const GUEST_CODE_RATE_MAX_IP = 8;
export const GUEST_CODE_RATE_MAX_EMAIL = 4;
export const GUEST_STAYS_MAX_RESULTS = 25;

const PRODUCTION_HOSTS = new Set([
  'crookedriverranchrv.com',
  'www.crookedriverranchrv.com',
]);

export function parseGuestEmail(raw: unknown): { ok: true; email: string } | { ok: false; error: string } {
  const value = typeof raw === 'string' ? raw : '';
  if (!looksLikeLookupEmail(value)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  return { ok: true, email: normalizeEmail(value) };
}

export function verifiedGuestEmail(user: GuestAuthUser | null | undefined): string | null {
  if (!user?.email) return null;
  if (!user.email_confirmed_at && !user.confirmed_at) return null;
  const email = normalizeEmail(user.email);
  return looksLikeLookupEmail(email) ? email : null;
}

export function staysForVerifiedEmail(
  rows: GuestReservationRow[],
  verifiedEmail: string,
  today = parkTodayIso(),
): GuestReservationRow[] {
  const email = normalizeEmail(verifiedEmail);
  if (!looksLikeLookupEmail(email)) return [];
  return rows
    .filter((row) => row.emailNormalized === email && isCurrentOrUpcoming(row.departureDate, today))
    .sort((a, b) => {
      if (a.arrivalDate !== b.arrivalDate) return a.arrivalDate < b.arrivalDate ? -1 : 1;
      if (a.departureDate !== b.departureDate) return a.departureDate < b.departureDate ? -1 : 1;
      return (a.siteName || '').localeCompare(b.siteName || '');
    })
    .slice(0, GUEST_STAYS_MAX_RESULTS);
}

export function publicStaysForVerifiedEmail(
  rows: GuestReservationRow[],
  verifiedEmail: string,
  today = parkTodayIso(),
): PublicReservation[] {
  return staysForVerifiedEmail(rows, verifiedEmail, today).map(toPublicReservation);
}

export function hashGuestAuthIp(ip: string): string {
  return createHash('sha256').update(`guest-auth-ip:${ip}`).digest('hex');
}

export function hashGuestAuthEmail(email: string): string {
  return createHash('sha256').update(`guest-auth-email:${normalizeEmail(email)}`).digest('hex');
}

export function isAllowedGuestOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    const host = url.hostname.toLowerCase();
    if (PRODUCTION_HOSTS.has(host)) return url.protocol === 'https:';
    if (host === 'localhost' || host === '127.0.0.1') return true;
    // Only this site's Netlify previews. A wildcard *.netlify.app allow-list
    // would let an attacker host a lookalike callback and steal magic-link tokens.
    if (host === 'rvparksite.netlify.app' || host.endsWith('--rvparksite.netlify.app')) {
      return url.protocol === 'https:';
    }
    return false;
  } catch {
    return false;
  }
}

export function guestAuthRedirectOrigin(request: Request): string {
  const origin = request.headers.get('origin');
  if (origin && isAllowedGuestOrigin(origin)) return origin.replace(/\/$/, '');

  const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  if (forwardedHost) {
    const candidate = `${proto}://${forwardedHost.split(',')[0]?.trim()}`;
    if (isAllowedGuestOrigin(candidate)) return candidate.replace(/\/$/, '');
  }

  try {
    const url = new URL(request.url);
    if (isAllowedGuestOrigin(url.origin)) return url.origin;
  } catch {
    /* fall through */
  }
  return 'https://www.crookedriverranchrv.com';
}

export function guestMagicLinkRedirect(request: Request): string {
  return `${guestAuthRedirectOrigin(request)}/guest`;
}

async function allowRateKey(options: {
  key: string;
  memory: LookupRateStore;
  blobs?: LookupRateStore | null;
  now: number;
  windowMs: number;
  max: number;
}): Promise<boolean> {
  const { key, memory, now, windowMs, max } = options;
  const memoryBucket = await memory.get(key);
  if (memoryBucket && memoryBucket.resetAt > now && memoryBucket.count >= max) {
    return false;
  }

  if (options.blobs?.setIfNew) {
    const windowId = Math.floor(now / windowMs);
    const resetAt = (windowId + 1) * windowMs;
    let claimedSlot = 0;
    for (let slot = 1; slot <= max; slot += 1) {
      const slotKey = `${key}:${windowId}:${slot}`;
      try {
        const claimed = await options.blobs.setIfNew(slotKey, { count: slot, resetAt });
        if (claimed) {
          claimedSlot = slot;
          break;
        }
      } catch {
        claimedSlot = -1;
        break;
      }
    }
    if (claimedSlot > 0) {
      await memory.set(key, { count: claimedSlot, resetAt });
      return true;
    }
    if (claimedSlot === 0) {
      await memory.set(key, { count: max, resetAt });
      return false;
    }
  }

  let blobsBucket: RateBucket | null = null;
  if (options.blobs) {
    try {
      blobsBucket = await options.blobs.get(key);
    } catch {
      blobsBucket = null;
    }
  }

  const currentCount = Math.max(memoryBucket?.count ?? 0, blobsBucket?.count ?? 0);
  const resetAt = Math.max(memoryBucket?.resetAt ?? 0, blobsBucket?.resetAt ?? 0);
  if (resetAt > now && currentCount >= max) return false;

  const next: RateBucket =
    resetAt > now
      ? { count: currentCount + 1, resetAt }
      : { count: 1, resetAt: now + windowMs };

  await memory.set(key, next);
  if (options.blobs) {
    try {
      await options.blobs.set(key, next);
    } catch {
      /* memory limiter still applies on this instance */
    }
  }
  return true;
}

export async function allowGuestCodeRequest(options: {
  ip: string;
  email: string;
  memory: LookupRateStore;
  blobs?: LookupRateStore | null;
  now?: number;
  windowMs?: number;
  maxIp?: number;
  maxEmail?: number;
}): Promise<boolean> {
  const now = options.now ?? Date.now();
  const windowMs = options.windowMs ?? GUEST_CODE_RATE_WINDOW_MS;
  const ipAllowed = await allowRateKey({
    key: hashGuestAuthIp(options.ip || 'unknown'),
    memory: options.memory,
    blobs: options.blobs,
    now,
    windowMs,
    max: options.maxIp ?? GUEST_CODE_RATE_MAX_IP,
  });
  if (!ipAllowed) return false;
  return allowRateKey({
    key: hashGuestAuthEmail(options.email),
    memory: options.memory,
    blobs: options.blobs,
    now,
    windowMs,
    max: options.maxEmail ?? GUEST_CODE_RATE_MAX_EMAIL,
  });
}
