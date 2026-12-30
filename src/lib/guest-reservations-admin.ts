/**
 * Staff reservation search + Firefly Reservation Guests email join.
 *
 * Search terms must never be written to logs. Address fields from the
 * Reservation Guests CSV are ignored and never stored.
 */

import {
  looksLikeLookupEmail,
  looksLikeLookupPhone,
  normalizeDate,
  normalizeEmail,
  normalizeHeader,
  normalizeName,
  neutralizeCsvFormula,
  normalizePhone,
  parseCsv,
  type GuestReservationRow,
} from './guest-reservations';
import { can, type UserRole } from './rbac';

export const STAFF_PAGE_SIZE = 50;
export const STAFF_SEARCH_CAPABILITY = 'view_guest_reservations' as const;

export interface ReservationGuestContact {
  firstNameNormalized: string;
  lastNameNormalized: string;
  emailNormalized: string | null;
  phoneNormalized: string | null;
}

export interface GuestsParseResult {
  guests: ReservationGuestContact[];
  skipped: number;
  missingColumns: string[];
}

export interface EmailJoinResult {
  rows: GuestReservationRow[];
  filled: number;
  skippedAmbiguous: number;
}

export interface StaffReservation {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  site: string | null;
  arrivalDate: string;
  departureDate: string;
  status: string;
  lookupCode: string;
}

export interface StaffSearchQuery {
  q: string;
  from: string | null;
  to: string | null;
  page: number;
}

export interface StaffSearchResult {
  lastImportedAt: string | null;
  page: number;
  pageSize: number;
  total: number;
  rows: StaffReservation[];
}

const GUEST_FIRST_ALIASES = ['first', 'firstname', 'guestfirstname'];
const GUEST_LAST_ALIASES = ['last', 'lastname', 'guestlastname', 'surname'];
const GUEST_EMAIL_ALIASES = ['email', 'emailaddress'];
const GUEST_PHONE_ALIASES = ['phone', 'phonenumber', 'mobile'];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function headerIndex(headers: string[], aliases: string[]): number {
  const normalized = headers.map(normalizeHeader);
  return normalized.findIndex((header) => aliases.includes(header));
}

function cell(row: string[], idx: number): string {
  if (idx < 0) return '';
  return (row[idx] ?? '').trim();
}

export function parseReservationGuestsCsv(text: string): GuestsParseResult {
  const table = parseCsv(text);
  if (table.length === 0) {
    return { guests: [], skipped: 0, missingColumns: ['First', 'Last', 'Email'] };
  }
  const headers = table[0];
  const firstIdx = headerIndex(headers, GUEST_FIRST_ALIASES);
  const lastIdx = headerIndex(headers, GUEST_LAST_ALIASES);
  const emailIdx = headerIndex(headers, GUEST_EMAIL_ALIASES);
  const phoneIdx = headerIndex(headers, GUEST_PHONE_ALIASES);
  const missingColumns: string[] = [];
  if (firstIdx < 0) missingColumns.push('First');
  if (lastIdx < 0) missingColumns.push('Last');
  if (emailIdx < 0) missingColumns.push('Email');
  if (missingColumns.length > 0) {
    return { guests: [], skipped: 0, missingColumns };
  }

  const guests: ReservationGuestContact[] = [];
  let skipped = 0;
  for (const raw of table.slice(1)) {
    const firstNameNormalized = normalizeName(neutralizeCsvFormula(cell(raw, firstIdx)));
    const lastNameNormalized = normalizeName(neutralizeCsvFormula(cell(raw, lastIdx)));
    const emailRaw = cell(raw, emailIdx);
    const phoneRaw = phoneIdx >= 0 ? cell(raw, phoneIdx) : '';
    const emailNormalized = emailRaw && looksLikeLookupEmail(emailRaw) ? normalizeEmail(emailRaw) : null;
    const phoneNormalized = phoneRaw && looksLikeLookupPhone(phoneRaw) ? normalizePhone(phoneRaw) : null;
    if (!firstNameNormalized || !lastNameNormalized || !emailNormalized) {
      skipped += 1;
      continue;
    }
    guests.push({
      firstNameNormalized,
      lastNameNormalized,
      emailNormalized,
      phoneNormalized,
    });
  }
  return { guests, skipped, missingColumns: [] };
}

function nameKey(first: string, last: string): string {
  return `${first}\t${last}`;
}

function uniqueEmails(guests: ReservationGuestContact[]): string[] {
  return [...new Set(guests.map((guest) => guest.emailNormalized).filter((email): email is string => Boolean(email)))];
}

/**
 * Fill a missing reservation email from the Reservation Guests CSV.
 *
 * Join rule:
 * 1. Match on normalized first + last name.
 * 2. When the reservation and a guest row both have a phone, keep only
 *    guests whose phone digits match.
 * 3. Fill email only when that leaves exactly one email: either the name
 *    match is unique, or the phone confirms a single guest.
 * 4. Ambiguous same-name guests with no confirming phone are left blank.
 * Address columns are never read into storage.
 */
export function fillEmailsFromGuests(
  rows: GuestReservationRow[],
  guests: ReservationGuestContact[],
): EmailJoinResult {
  const byName = new Map<string, ReservationGuestContact[]>();
  for (const guest of guests) {
    const key = nameKey(guest.firstNameNormalized, guest.lastNameNormalized);
    const list = byName.get(key) ?? [];
    list.push(guest);
    byName.set(key, list);
  }

  let filled = 0;
  let skippedAmbiguous = 0;
  const next = rows.map((row) => {
    if (row.emailNormalized) return row;
    const candidates = byName.get(nameKey(row.firstNameNormalized, row.lastNameNormalized)) ?? [];
    if (candidates.length === 0) return row;

    const reservationHasPhone = Boolean(row.phoneNormalized);
    const phoneConfirmed = reservationHasPhone
      ? candidates.filter((guest) => guest.phoneNormalized && guest.phoneNormalized === row.phoneNormalized)
      : [];

    let chosen: ReservationGuestContact[] = [];
    if (phoneConfirmed.length > 0) {
      chosen = phoneConfirmed;
    } else if (reservationHasPhone && candidates.some((guest) => guest.phoneNormalized)) {
      skippedAmbiguous += 1;
      return row;
    } else if (candidates.length === 1) {
      chosen = candidates;
    } else {
      skippedAmbiguous += 1;
      return row;
    }

    const emails = uniqueEmails(chosen);
    if (emails.length !== 1) {
      skippedAmbiguous += 1;
      return row;
    }
    filled += 1;
    return { ...row, emailNormalized: emails[0] };
  });

  return { rows: next, filled, skippedAmbiguous };
}

export function dropRowsMissingContact(rows: GuestReservationRow[]): {
  rows: GuestReservationRow[];
  skipped: number;
} {
  const kept = rows.filter((row) => row.emailNormalized || row.phoneNormalized);
  return { rows: kept, skipped: rows.length - kept.length };
}

export function staffReservationMatches(row: GuestReservationRow, rawQuery: string): boolean {
  const q = rawQuery.trim();
  if (!q) return true;
  const name = normalizeName(q);
  const email = normalizeEmail(q);
  const digits = q.replace(/\D+/g, '');
  const needle = q.toLowerCase();
  if (name && (row.lastNameNormalized.includes(name) || row.firstNameNormalized.includes(name))) return true;
  if (row.emailNormalized && (row.emailNormalized.includes(email) || row.emailNormalized.includes(needle))) return true;
  if (digits.length >= 3 && row.phoneNormalized && row.phoneNormalized.includes(digits)) return true;
  if (row.siteName && row.siteName.toLowerCase().includes(needle)) return true;
  if (row.reservationId.toLowerCase().includes(needle)) return true;
  return false;
}

export function staffRowInDateRange(
  row: GuestReservationRow,
  from: string | null,
  to: string | null,
): boolean {
  if (from && row.arrivalDate < from) return false;
  if (to && row.arrivalDate > to) return false;
  return true;
}

export function parseStaffSearchInput(raw: Record<string, unknown>):
  | { ok: true; value: StaffSearchQuery }
  | { ok: false; error: string; status: number } {
  const q = typeof raw.q === 'string' ? raw.q.trim() : '';
  if (q.length > 120) return { ok: false, error: 'Search is too long.', status: 400 };
  const fromRaw = typeof raw.from === 'string' ? raw.from.trim() : '';
  const toRaw = typeof raw.to === 'string' ? raw.to.trim() : '';
  const from = fromRaw ? normalizeDate(fromRaw) : null;
  const to = toRaw ? normalizeDate(toRaw) : null;
  if (fromRaw && !from) return { ok: false, error: 'Enter a valid start date.', status: 400 };
  if (toRaw && !to) return { ok: false, error: 'Enter a valid end date.', status: 400 };
  if (from && to && from > to) return { ok: false, error: 'The start date must be on or before the end date.', status: 400 };
  const pageNum = Number(raw.page ?? 1);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
  return { ok: true, value: { q, from, to, page } };
}

export function toStaffReservation(row: GuestReservationRow): StaffReservation {
  return {
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.emailNormalized,
    phone: row.phoneNormalized,
    site: row.siteName,
    arrivalDate: row.arrivalDate,
    departureDate: row.departureDate,
    status: row.status,
    lookupCode: row.reservationId,
  };
}

export function searchStaffRows(
  rows: GuestReservationRow[],
  query: StaffSearchQuery,
  lastImportedAt: string | null = null,
): StaffSearchResult {
  const matched = rows
    .filter((row) => staffReservationMatches(row, query.q) && staffRowInDateRange(row, query.from, query.to))
    .sort((a, b) => {
      if (a.arrivalDate !== b.arrivalDate) return a.arrivalDate < b.arrivalDate ? -1 : 1;
      return a.lastNameNormalized.localeCompare(b.lastNameNormalized);
    });
  const start = (query.page - 1) * STAFF_PAGE_SIZE;
  return {
    lastImportedAt,
    page: query.page,
    pageSize: STAFF_PAGE_SIZE,
    total: matched.length,
    rows: matched.slice(start, start + STAFF_PAGE_SIZE).map(toStaffReservation),
  };
}

export function escapeIlike(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_').replace(/,/g, '');
}

export async function handleAdminReservationsSearch(
  request: Request,
  options: {
    verifyUser?: (request: Request) => Promise<{ role: UserRole } | null>;
    search?: (query: StaffSearchQuery) => Promise<StaffSearchResult>;
  } = {},
): Promise<Response> {
  if (request.method !== 'POST' && request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const verifyUser = options.verifyUser ?? (await import('./auth')).verifyRequestUser;
  const user = await verifyUser(request);
  if (!user) return json({ error: 'Authentication required' }, 401);
  if (!can(user.role, STAFF_SEARCH_CAPABILITY)) {
    return json({ error: 'This action requires capability: view_guest_reservations' }, 403);
  }

  let raw: Record<string, unknown> = {};
  if (request.method === 'POST') {
    try {
      const parsed = JSON.parse((await request.text()) || '{}') as unknown;
      raw = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
    } catch {
      return json({ error: 'Invalid JSON body.' }, 400);
    }
  }

  const query = parseStaffSearchInput(raw);
  if (!query.ok) return json({ error: query.error }, query.status);

  try {
    const search = options.search ?? (await import('./guest-reservations-store')).searchStaffReservations;
    const result = await search(query.value);
    console.info('[admin-reservations] search');
    return json({ ok: true, ...result }, 200);
  } catch {
    console.error('[admin-reservations] search failed');
    return json({ error: 'Could not search reservations.' }, 500);
  }
}
