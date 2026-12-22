/**
 * Booking confirmation redirect helpers.
 *
 * Firefly Reservations sends guests here with a query string that can include
 * first and last name. Those names must never appear in HTML, cookies,
 * dataLayer, analytics, or the Referer of any later request.
 *
 * This module only accepts lookupcode / total / subtotal, each validated and
 * length-limited. It never reads firstname, lastname, or other personal fields.
 */

export const BOOKING_CONFIRMED_PATH = '/booking-confirmed';
export const BOOKING_COOKIE_NAME = 'crr_ff_booking';
export const BOOKING_COOKIE_PATH = '/booking-confirmed';
export const BOOKING_COOKIE_MAX_AGE = 120;
/** Marker query so Netlify will not copy the inbound Firefly query onto Location. */
export const STRIP_SENTINEL = '_crr';

export const LOOKUP_MAX_LEN = 64;
export const MONEY_MAX_LEN = 12;
export const COOKIE_VALUE_MAX_LEN = 160;

const LOOKUP_RE = /^[A-Za-z0-9._-]+$/;
const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const MONEY_MAX = 999_999.99;

export type SafeBooking = {
  lookupcode: string | null;
  total: string | null;
  subtotal: string | null;
};

export function hasAnyQuery(url: URL): boolean {
  return [...url.searchParams.keys()].length > 0;
}

/**
 * True when the request still has Firefly (or other) query params that must
 * be stripped. A lone `_crr=1` sentinel is the post-strip landing URL:
 * Netlify re-appends the original query onto a Location with no `?`, which
 * would otherwise 303-loop and keep names in the URL.
 */
export function shouldStripQuery(url: URL): boolean {
  const keys = [...url.searchParams.keys()];
  if (keys.length === 0) return false;
  if (keys.length === 1 && keys[0] === STRIP_SENTINEL) return false;
  return true;
}

export function strippedLocation(origin: string): string {
  return `${origin}${BOOKING_CONFIRMED_PATH}?${STRIP_SENTINEL}=1`;
}

export function parseLookupCode(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || s.length > LOOKUP_MAX_LEN) return null;
  if (!LOOKUP_RE.test(s)) return null;
  return s;
}

export function parseMoney(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || s.length > MONEY_MAX_LEN) return null;
  if (!MONEY_RE.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > MONEY_MAX) return null;
  return n.toFixed(2);
}

/**
 * Pull only the non-personal Firefly fields. firstname / lastname / deposits
 * and anything else in the query string are ignored and never returned.
 */
export function extractSafeBooking(params: URLSearchParams): SafeBooking {
  return {
    lookupcode: parseLookupCode(params.get('lookupcode')),
    total: parseMoney(params.get('total')),
    subtotal: parseMoney(params.get('subtotal')),
  };
}

export function hasSafeValues(booking: SafeBooking): boolean {
  return Boolean(booking.lookupcode || booking.total || booking.subtotal);
}

export function hasFireableConversion(booking: SafeBooking): boolean {
  return Boolean(booking.lookupcode && booking.total);
}

export function serializeSafeBooking(booking: SafeBooking): string | null {
  if (!hasSafeValues(booking)) return null;
  const parts = new URLSearchParams();
  if (booking.lookupcode) parts.set('c', booking.lookupcode);
  if (booking.total) parts.set('t', booking.total);
  if (booking.subtotal) parts.set('s', booking.subtotal);
  const value = parts.toString();
  if (!value || value.length > COOKIE_VALUE_MAX_LEN) return null;
  return value;
}

export function deserializeSafeBooking(raw: string | null | undefined): SafeBooking | null {
  if (typeof raw !== 'string' || !raw || raw.length > COOKIE_VALUE_MAX_LEN * 3) return null;
  let value = raw;
  try {
    if (value.includes('%')) value = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (!value || value.length > COOKIE_VALUE_MAX_LEN) return null;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(value);
  } catch {
    return null;
  }
  const booking: SafeBooking = {
    lookupcode: parseLookupCode(params.get('c')),
    total: parseMoney(params.get('t')),
    subtotal: parseMoney(params.get('s')),
  };
  return hasSafeValues(booking) ? booking : null;
}

export function cookieSetHeader(value: string, secure: boolean): string {
  const bits = [
    `${BOOKING_COOKIE_NAME}=${encodeURIComponent(value)}`,
    `Path=${BOOKING_COOKIE_PATH}`,
    `Max-Age=${BOOKING_COOKIE_MAX_AGE}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) bits.push('Secure');
  return bits.join('; ');
}

export function cookieClearHeader(secure: boolean): string {
  const bits = [
    `${BOOKING_COOKIE_NAME}=`,
    `Path=${BOOKING_COOKIE_PATH}`,
    'Max-Age=0',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) bits.push('Secure');
  return bits.join('; ');
}

export function noStoreHeaders(): Record<string, string> {
  return {
    'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    Pragma: 'no-cache',
    Expires: '0',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
  };
}

export function moneyNumber(raw: string | null | undefined): number | null {
  const parsed = parseMoney(raw);
  if (!parsed) return null;
  const n = Number(parsed);
  return Number.isFinite(n) ? n : null;
}
