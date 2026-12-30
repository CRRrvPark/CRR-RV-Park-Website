/**
 * Privacy-first Guest Portal reservation lookup + Firefly CSV ingest.
 *
 * Matching requires last name AND (email OR phone). Arrival date is optional
 * and only narrows the result. Public responses never include email, phone,
 * last name, or the raw Firefly reservation code.
 * Lookup logs must not include the submitted fields.
 */

import { createHash, timingSafeEqual } from 'node:crypto';

export const LOOKUP_NOT_FOUND = 'not found';
export const LOOKUP_MAX_BODY_BYTES = 2048;
export const IMPORT_MAX_BODY_BYTES = 2 * 1024 * 1024;
export const LOOKUP_MIN_MS = 350;
export const LOOKUP_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const LOOKUP_RATE_LIMIT_MAX = 8;
export const LOOKUP_TARGET_RATE_WINDOW_MS = 60 * 60 * 1000;
export const LOOKUP_TARGET_RATE_MAX = 10;
export const LOOKUP_MAX_RESULTS = 10;
export const RETENTION_DAYS = 30;
export const PARK_TIME_ZONE = 'America/Los_Angeles';

export const PUBLIC_RESERVATION_KEYS = [
  'id',
  'firstName',
  'site',
  'arrivalDate',
  'departureDate',
  'status',
] as const;

export const FIREFLY_CANONICAL_COLUMNS = [
  'reservationId',
  'firstName',
  'lastName',
  'email',
  'phone',
  'site',
  'arrivalDate',
  'departureDate',
  'status',
] as const;

export type FireflyCanonicalColumn = (typeof FIREFLY_CANONICAL_COLUMNS)[number];

export interface GuestReservationRow {
  reservationId: string;
  firstName: string;
  lastName: string;
  firstNameNormalized: string;
  lastNameNormalized: string;
  emailNormalized: string | null;
  phoneNormalized: string | null;
  siteName: string | null;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

export interface PublicReservation {
  id: string;
  firstName: string;
  site: string;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

export interface LookupQuery {
  lastNameNormalized: string;
  arrivalDate: string | null;
  emailNormalized: string | null;
  phoneNormalized: string | null;
}

export type LookupParseResult =
  | { ok: true; value: LookupQuery }
  | { ok: false; error: string; status: number };

export interface FireflyParseResult {
  rows: GuestReservationRow[];
  cancelledIds: string[];
  skipped: number;
  missingColumns: FireflyCanonicalColumn[];
}

export interface RateBucket {
  count: number;
  resetAt: number;
}

export interface LookupRateStore {
  get(key: string): Promise<RateBucket | null>;
  set(key: string, bucket: RateBucket): Promise<void>;
  /** Claim a key only when it is absent. Used for cross-instance rate-limit slots. */
  setIfNew?(key: string, bucket: RateBucket): Promise<boolean>;
}

const HEADER_ALIASES: Record<FireflyCanonicalColumn, string[]> = {
  reservationId: [
    'confirmationnumber',
    'confirmation',
    'confirmationno',
    'confirmationid',
    'confirmationcode',
    'reservationid',
    'reservationnumber',
    'reservation',
    'reservationno',
    'resid',
    'lookupcode',
    'confnumber',
    'conf',
    'id',
  ],
  firstName: ['firstname', 'guestfirstname', 'first', 'givenname'],
  lastName: ['lastname', 'guestlastname', 'last', 'surname', 'familyname'],
  email: ['email', 'emailaddress', 'guestemail', 'primaryemail', 'mail'],
  phone: [
    'phone',
    'phonenumber',
    'guestphone',
    'mobile',
    'mobilephone',
    'cellphone',
    'cell',
    'primaryphone',
    'telephone',
    'tel',
  ],
  site: [
    'unit',
    'unitname',
    'unitnumber',
    'site',
    'sitename',
    'sitenumber',
    'siteid',
    'space',
    'spot',
    'rvspot',
  ],
  arrivalDate: [
    'arrival',
    'arrivaldate',
    'checkin',
    'checkindate',
    'startdate',
    'arrive',
    'arrivedate',
  ],
  departureDate: [
    'departure',
    'departuredate',
    'checkout',
    'checkoutdate',
    'enddate',
    'depart',
    'departdate',
  ],
  status: ['status', 'reservationstatus', 'bookingstatus', 'state'],
};

const FULL_NAME_ALIASES = ['guest', 'guestname', 'name', 'fullname', 'customer', 'customername'];

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9,
  september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

export function normalizeHeader(value: string): string {
  return value.replace(/^\uFEFF/, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

export function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizePhone(value: string): string {
  const digits = value.replace(/\D+/g, '');
  if (digits.length === 11 && digits.startsWith('1')) return digits.slice(1);
  return digits;
}

export function looksLikeLookupEmail(value: string): boolean {
  const v = normalizeEmail(value);
  if (v.length < 5 || v.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function looksLikeLookupPhone(value: string): boolean {
  const digits = normalizePhone(value);
  return digits.length >= 10 && digits.length <= 15;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function isoDate(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function normalizeDate(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;

  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T].*)?$/);
  if (iso) return isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));

  const us = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (us) {
    let year = Number(us[3]);
    if (year < 100) year += 2000;
    return isoDate(year, Number(us[1]), Number(us[2]));
  }

  const named = raw.match(/^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/);
  if (named) {
    const month = MONTHS[named[1].toLowerCase()];
    if (!month) return null;
    return isoDate(Number(named[3]), month, Number(named[2]));
  }

  const namedDayFirst = raw.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (namedDayFirst) {
    const month = MONTHS[namedDayFirst[2].toLowerCase()];
    if (!month) return null;
    return isoDate(Number(namedDayFirst[3]), month, Number(namedDayFirst[1]));
  }

  return null;
}

export function isCancelledStatus(status: string): boolean {
  const value = status.trim().toLowerCase();
  if (!value) return false;
  return (
    value.includes('cancel') ||
    value.includes('void') ||
    value.includes('no show') ||
    value.includes('noshow') ||
    value.includes('incomplete') ||
    value === 'cart'
  );
}

export function isStaleDeparture(departureDate: string, today = new Date()): boolean {
  const cutoff = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  cutoff.setUTCDate(cutoff.getUTCDate() - RETENTION_DAYS);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  return departureDate < cutoffIso;
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === ',') {
      row.push(field);
      field = '';
      continue;
    }
    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      continue;
    }
    if (ch === '\r') continue;
    field += ch;
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim() !== ''));
}

export function mapFireflyHeaders(
  headers: string[],
  overrides: Partial<Record<FireflyCanonicalColumn, string>> = {},
  options: { requireContactColumns?: boolean } = {},
): {
  index: Partial<Record<FireflyCanonicalColumn, number>>;
  fullNameIndex: number | null;
  missingColumns: FireflyCanonicalColumn[];
} {
  const normalized = headers.map(normalizeHeader);
  const index: Partial<Record<FireflyCanonicalColumn, number>> = {};

  for (const column of FIREFLY_CANONICAL_COLUMNS) {
    const override = overrides[column];
    if (override) {
      const want = normalizeHeader(override);
      const found = normalized.findIndex((header) => header === want);
      if (found >= 0) index[column] = found;
      continue;
    }
    const aliases = HEADER_ALIASES[column];
    const found = normalized.findIndex((header) => aliases.includes(header));
    if (found >= 0) index[column] = found;
  }

  let fullNameIndex: number | null = null;
  if (index.firstName == null || index.lastName == null) {
    const found = normalized.findIndex((header) => FULL_NAME_ALIASES.includes(header));
    if (found >= 0) fullNameIndex = found;
  }

  const missingColumns: FireflyCanonicalColumn[] = [];
  if (index.reservationId == null) missingColumns.push('reservationId');
  if (index.firstName == null && fullNameIndex == null) missingColumns.push('firstName');
  if (index.lastName == null && fullNameIndex == null) missingColumns.push('lastName');
  if (index.arrivalDate == null) missingColumns.push('arrivalDate');
  if (index.departureDate == null) missingColumns.push('departureDate');
  if (options.requireContactColumns !== false && index.email == null && index.phone == null) {
    missingColumns.push('email');
    missingColumns.push('phone');
  }

  return { index, fullNameIndex, missingColumns };
}

function cell(row: string[], idx: number | undefined): string {
  if (idx == null) return '';
  return (row[idx] ?? '').trim();
}

/** Strip spreadsheet formula prefixes so a later CSV export cannot execute. */
export function neutralizeCsvFormula(value: string): string {
  return value.replace(/^[=+\-@\t\r]+/, '').trim();
}

function splitFullName(full: string): { firstName: string; lastName: string } {
  const parts = full.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: parts[0] };
  return { firstName: parts[0], lastName: parts[parts.length - 1] };
}

export function parseFireflyCsv(
  text: string,
  options: {
    overrides?: Partial<Record<FireflyCanonicalColumn, string>>;
    today?: Date;
    allowMissingContact?: boolean;
  } = {},
): FireflyParseResult {
  const table = parseCsv(text);
  if (table.length === 0) {
    return { rows: [], cancelledIds: [], skipped: 0, missingColumns: [...FIREFLY_CANONICAL_COLUMNS] };
  }

  const mapped = mapFireflyHeaders(table[0], options.overrides, {
    requireContactColumns: !options.allowMissingContact,
  });
  if (mapped.missingColumns.length > 0) {
    return { rows: [], cancelledIds: [], skipped: 0, missingColumns: mapped.missingColumns };
  }

  const today = options.today ?? new Date();
  const rows: GuestReservationRow[] = [];
  const cancelledIds: string[] = [];
  let skipped = 0;
  const seen = new Set<string>();

  for (const raw of table.slice(1)) {
    const reservationId = neutralizeCsvFormula(cell(raw, mapped.index.reservationId));
    if (!reservationId) {
      skipped += 1;
      continue;
    }

    const status = neutralizeCsvFormula(cell(raw, mapped.index.status)) || 'Confirmed';
    if (isCancelledStatus(status)) {
      cancelledIds.push(reservationId);
      continue;
    }

    let firstName = neutralizeCsvFormula(cell(raw, mapped.index.firstName));
    let lastName = neutralizeCsvFormula(cell(raw, mapped.index.lastName));
    if ((!firstName || !lastName) && mapped.fullNameIndex != null) {
      const split = splitFullName(neutralizeCsvFormula(cell(raw, mapped.fullNameIndex)));
      firstName = firstName || split.firstName;
      lastName = lastName || split.lastName;
    }

    const arrivalDate = normalizeDate(cell(raw, mapped.index.arrivalDate));
    const departureDate = normalizeDate(cell(raw, mapped.index.departureDate));
    const emailRaw = cell(raw, mapped.index.email);
    const phoneRaw = cell(raw, mapped.index.phone);
    const emailNormalized = emailRaw && looksLikeLookupEmail(emailRaw) ? normalizeEmail(emailRaw) : null;
    const phoneNormalized = phoneRaw && looksLikeLookupPhone(phoneRaw) ? normalizePhone(phoneRaw) : null;
    const firstNameNormalized = normalizeName(firstName);
    const lastNameNormalized = normalizeName(lastName);

    if (
      !firstNameNormalized ||
      !lastNameNormalized ||
      !arrivalDate ||
      !departureDate ||
      departureDate < arrivalDate ||
      (!options.allowMissingContact && !emailNormalized && !phoneNormalized)
    ) {
      skipped += 1;
      continue;
    }

    if (isStaleDeparture(departureDate, today)) {
      cancelledIds.push(reservationId);
      continue;
    }

    if (seen.has(reservationId)) {
      const existing = rows.findIndex((row) => row.reservationId === reservationId);
      if (existing >= 0) rows.splice(existing, 1);
    }
    seen.add(reservationId);

    rows.push({
      reservationId,
      firstName: firstName.replace(/\s+/g, ' ').trim(),
      lastName: lastName.replace(/\s+/g, ' ').trim(),
      firstNameNormalized,
      lastNameNormalized,
      emailNormalized,
      phoneNormalized,
      siteName: neutralizeCsvFormula(cell(raw, mapped.index.site)) || null,
      arrivalDate,
      departureDate,
      status: status.replace(/\s+/g, ' ').trim(),
    });
  }

  return { rows, cancelledIds, skipped, missingColumns: [] };
}

export function parkTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PARK_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isCurrentOrUpcoming(departureDate: string, today = parkTodayIso()): boolean {
  return departureDate >= today;
}

export function publicReservationRef(reservationId: string): string {
  return createHash('sha256')
    .update(`guest-reservation-ref:${reservationId}`)
    .digest('hex')
    .slice(0, 20);
}

export function parseLookupInput(raw: Record<string, unknown>): LookupParseResult {
  const lastName = typeof raw.lastName === 'string' ? raw.lastName : String(raw.lastName ?? raw.last_name ?? '');
  const arrival = typeof raw.arrivalDate === 'string' ? raw.arrivalDate : String(raw.arrivalDate ?? raw.arrival_date ?? '');
  const email = typeof raw.email === 'string' ? raw.email : String(raw.email ?? '');
  const phone = typeof raw.phone === 'string' ? raw.phone : String(raw.phone ?? '');

  const lastNameNormalized = normalizeName(lastName);
  const arrivalTrim = arrival.trim();
  const arrivalDate = arrivalTrim ? normalizeDate(arrivalTrim) : null;
  const emailTrim = email.trim();
  const phoneTrim = phone.trim();

  if (!lastNameNormalized || lastNameNormalized.length > 80) {
    return { ok: false, error: 'Please enter the last name on the reservation.', status: 400 };
  }
  if (arrivalTrim && !arrivalDate) {
    return { ok: false, error: 'Please enter a valid arrival date, or leave it blank.', status: 400 };
  }
  if (!emailTrim && !phoneTrim) {
    return { ok: false, error: 'Please enter the email or phone number on the reservation.', status: 400 };
  }

  let emailNormalized: string | null = null;
  let phoneNormalized: string | null = null;
  if (emailTrim) {
    if (!looksLikeLookupEmail(emailTrim)) {
      return { ok: false, error: 'Please enter a valid email address, or use the phone number instead.', status: 400 };
    }
    emailNormalized = normalizeEmail(emailTrim);
  }
  if (phoneTrim) {
    if (!looksLikeLookupPhone(phoneTrim)) {
      return { ok: false, error: 'Please enter a valid phone number, or use the email instead.', status: 400 };
    }
    phoneNormalized = normalizePhone(phoneTrim);
  }

  return {
    ok: true,
    value: { lastNameNormalized, arrivalDate, emailNormalized, phoneNormalized },
  };
}

export function rowMatchesLookup(
  row: GuestReservationRow,
  query: LookupQuery,
  today = parkTodayIso(),
): boolean {
  if (row.lastNameNormalized !== query.lastNameNormalized) return false;
  if (query.arrivalDate && row.arrivalDate !== query.arrivalDate) return false;
  if (query.emailNormalized && row.emailNormalized !== query.emailNormalized) return false;
  if (query.phoneNormalized && row.phoneNormalized !== query.phoneNormalized) return false;
  if (!query.emailNormalized && !query.phoneNormalized) return false;
  if (!isCurrentOrUpcoming(row.departureDate, today)) return false;
  return true;
}

export function reservationVisibleToVerifiedEmail(
  row: GuestReservationRow,
  verifiedEmail: string,
): boolean {
  const email = normalizeEmail(verifiedEmail);
  if (!looksLikeLookupEmail(email)) return false;
  // Phone-only rows have no email on file, so a signed-in guest may still
  // match them with last name + phone. Rows that do have an email must
  // belong to the signed-in address.
  if (!row.emailNormalized) return true;
  return row.emailNormalized === email;
}

export function matchReservations(
  rows: GuestReservationRow[],
  query: LookupQuery,
  today = parkTodayIso(),
  verifiedEmail?: string | null,
): GuestReservationRow[] {
  return rows
    .filter((row) => rowMatchesLookup(row, query, today))
    .filter((row) => (verifiedEmail ? reservationVisibleToVerifiedEmail(row, verifiedEmail) : true))
    .sort((a, b) => {
      if (a.arrivalDate !== b.arrivalDate) return a.arrivalDate < b.arrivalDate ? -1 : 1;
      if (a.departureDate !== b.departureDate) return a.departureDate < b.departureDate ? -1 : 1;
      return (a.siteName || '').localeCompare(b.siteName || '');
    })
    .slice(0, LOOKUP_MAX_RESULTS);
}

export function toPublicReservation(row: GuestReservationRow): PublicReservation {
  return {
    id: publicReservationRef(row.reservationId),
    firstName: row.firstName,
    site: row.siteName || '',
    arrivalDate: row.arrivalDate,
    departureDate: row.departureDate,
    status: row.status,
  };
}

export function publicReservationLeaks(value: unknown): boolean {
  if (!value || typeof value !== 'object') return true;
  const keys = Object.keys(value as Record<string, unknown>);
  if (keys.length !== PUBLIC_RESERVATION_KEYS.length) return true;
  return PUBLIC_RESERVATION_KEYS.some((key) => !keys.includes(key));
}

export function hashLookupIp(ip: string): string {
  return createHash('sha256').update(`guest-reservation-lookup:${ip}`).digest('hex');
}

export function hashLookupTarget(query: LookupQuery): string {
  const contact = `${query.emailNormalized || ''}|${query.phoneNormalized || ''}`;
  return createHash('sha256')
    .update(`guest-reservation-lookup-target:${query.lastNameNormalized}:${contact}`)
    .digest('hex');
}

export function createMemoryLookupRateStore(now: () => number = Date.now): LookupRateStore {
  const data = new Map<string, RateBucket>();
  return {
    async get(key) {
      const bucket = data.get(key) ?? null;
      if (!bucket) return null;
      if (bucket.resetAt <= now()) {
        data.delete(key);
        return null;
      }
      return bucket;
    },
    async set(key, bucket) {
      data.set(key, bucket);
    },
    async setIfNew(key, bucket) {
      const existing = data.get(key);
      if (existing && existing.resetAt > now()) return false;
      data.set(key, bucket);
      return true;
    },
  };
}

export async function allowLookupAttempt(options: {
  ip: string;
  memory: LookupRateStore;
  blobs?: LookupRateStore | null;
  now?: number;
  windowMs?: number;
  max?: number;
  key?: string;
}): Promise<boolean> {
  const now = options.now ?? Date.now();
  const windowMs = options.windowMs ?? LOOKUP_RATE_LIMIT_WINDOW_MS;
  const max = options.max ?? LOOKUP_RATE_LIMIT_MAX;
  const key = options.key ?? hashLookupIp(options.ip || 'unknown');

  const memoryBucket = await options.memory.get(key);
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
      await options.memory.set(key, { count: claimedSlot, resetAt });
      return true;
    }
    if (claimedSlot === 0) {
      await options.memory.set(key, { count: max, resetAt });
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

  await options.memory.set(key, next);
  if (options.blobs) {
    try {
      await options.blobs.set(key, next);
    } catch {
      /* memory limiter still applies on this instance */
    }
  }
  return true;
}

export function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function padLookupTiming(startedAt: number, minMs = LOOKUP_MIN_MS): Promise<void> {
  const wait = minMs - (Date.now() - startedAt);
  if (wait > 0) await sleep(wait);
}

export function dbRowToReservation(row: Record<string, unknown>): GuestReservationRow | null {
  const reservationId = String(row.reservation_id ?? '');
  const arrivalDate = String(row.arrival_date ?? '').slice(0, 10);
  const departureDate = String(row.departure_date ?? '').slice(0, 10);
  if (!reservationId || !arrivalDate || !departureDate) return null;
  return {
    reservationId,
    firstName: String(row.first_name ?? ''),
    lastName: String(row.last_name ?? ''),
    firstNameNormalized: String(row.first_name_normalized ?? ''),
    lastNameNormalized: String(row.last_name_normalized ?? ''),
    emailNormalized: row.email_normalized ? String(row.email_normalized) : null,
    phoneNormalized: row.phone_normalized ? String(row.phone_normalized) : null,
    siteName: row.site_name ? String(row.site_name) : null,
    arrivalDate,
    departureDate,
    status: String(row.status ?? ''),
  };
}

export function reservationToDb(row: GuestReservationRow, importedAt = new Date().toISOString()) {
  return {
    reservation_id: row.reservationId,
    first_name: row.firstName,
    last_name: row.lastName,
    first_name_normalized: row.firstNameNormalized,
    last_name_normalized: row.lastNameNormalized,
    email_normalized: row.emailNormalized,
    phone_normalized: row.phoneNormalized,
    site_name: row.siteName,
    arrival_date: row.arrivalDate,
    departure_date: row.departureDate,
    status: row.status,
    imported_at: importedAt,
  };
}
