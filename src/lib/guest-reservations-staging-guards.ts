/**
 * TEMPORARY staging guards for PR #22. No Supabase imports so unit tests can load this.
 * Delete with the one-shot route before merge.
 */

import { normalizeEmail, normalizeName, normalizePhone, type GuestReservationRow } from './guest-reservations';

export const GUEST_RESERVATIONS_MIGRATION = '20261230_guest_reservations.sql';

/** Same statements as supabase/migrations/20261230_guest_reservations.sql. Additive only. */
export const GUEST_RESERVATIONS_SCHEMA_STATEMENTS = [
  `create table if not exists guest_reservations (
  reservation_id         text primary key,
  first_name             text not null,
  last_name              text not null,
  first_name_normalized  text not null,
  last_name_normalized   text not null,
  email_normalized       text,
  phone_normalized       text,
  site_name              text,
  arrival_date           date not null,
  departure_date         date not null,
  status                 text not null,
  imported_at            timestamptz not null default now(),
  constraint guest_reservations_dates_ok check (departure_date >= arrival_date),
  constraint guest_reservations_contact_ok check (
    email_normalized is not null or phone_normalized is not null
  )
)`,
  `create index if not exists idx_guest_reservations_lookup
  on guest_reservations (last_name_normalized, arrival_date)`,
  `create index if not exists idx_guest_reservations_email
  on guest_reservations (email_normalized)
  where email_normalized is not null`,
  `create index if not exists idx_guest_reservations_phone
  on guest_reservations (phone_normalized)
  where phone_normalized is not null`,
  `create index if not exists idx_guest_reservations_departure
  on guest_reservations (departure_date)`,
  `alter table guest_reservations enable row level security`,
  `revoke all on table guest_reservations from anon, authenticated, public`,
  `create or replace function purge_guest_reservations()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted_count integer;
begin
  delete from guest_reservations
  where departure_date < (current_date - 30);
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$`,
  `revoke all on function purge_guest_reservations() from public, anon, authenticated`,
  `grant execute on function purge_guest_reservations() to service_role`,
  `comment on table guest_reservations is
  'Guest Portal lookup rows imported from Firefly CSV exports. Deny-all RLS; service role only.'`,
  `comment on function purge_guest_reservations() is
  'Deletes guest_reservations rows whose departure_date is more than 30 days ago.'`,
] as const;

export interface FakeStagingSeed {
  reservationId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  site: string;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

/**
 * Fake staging rows only. FAKE-1006 departed more than 30 days ago (purge target).
 * FAKE-1008 departed within 30 days (must survive purge). Cancelled FAKE-1005 is omitted.
 */
export const FAKE_STAGING_SEEDS: FakeStagingSeed[] = [
  {
    reservationId: 'FAKE-1001',
    firstName: 'Pat',
    lastName: 'Lookup',
    email: 'pat.lookup@example.test',
    phone: '5415550101',
    site: 'T1',
    arrivalDate: '2027-01-15',
    departureDate: '2027-01-18',
    status: 'Confirmed',
  },
  {
    reservationId: 'FAKE-1002',
    firstName: 'Riley',
    lastName: 'Sample',
    email: 'riley.sample@example.test',
    phone: '5415550102',
    site: 'A12',
    arrivalDate: '2027-01-20',
    departureDate: '2027-01-22',
    status: 'Reserved',
  },
  {
    reservationId: 'FAKE-1003',
    firstName: 'Casey',
    lastName: 'Twin',
    email: 'casey.twin@example.test',
    phone: '5415550103',
    site: 'B3',
    arrivalDate: '2027-02-01',
    departureDate: '2027-02-03',
    status: 'Confirmed',
  },
  {
    reservationId: 'FAKE-1004',
    firstName: 'Jordan',
    lastName: 'Twin',
    email: 'jordan.twin@example.test',
    phone: '5415550104',
    site: 'B4',
    arrivalDate: '2027-02-01',
    departureDate: '2027-02-03',
    status: 'Confirmed',
  },
  {
    reservationId: 'FAKE-1006',
    firstName: 'Avery',
    lastName: 'Stale',
    email: 'avery.stale@example.test',
    phone: '5415550106',
    site: 'D8',
    arrivalDate: '2025-01-02',
    departureDate: '2025-01-05',
    status: 'Checked Out',
  },
  {
    reservationId: 'FAKE-1007',
    firstName: 'Quinn',
    lastName: 'Phoneonly',
    email: null,
    phone: '5415550107',
    site: 'MAGIC',
    arrivalDate: '2027-03-15',
    departureDate: '2027-03-18',
    status: 'Confirmed',
  },
  {
    reservationId: 'FAKE-1008',
    firstName: 'Morgan',
    lastName: 'Recent',
    email: 'morgan.recent@example.test',
    phone: '5415550108',
    site: 'C2',
    arrivalDate: '2026-12-08',
    departureDate: '2026-12-10',
    status: 'Checked Out',
  },
];

const ALLOWED_SQL_PREFIXES = [
  'create table if not exists guest_reservations',
  'create index if not exists idx_guest_reservations_',
  'alter table guest_reservations enable row level security',
  'revoke all on table guest_reservations',
  'create or replace function purge_guest_reservations',
  'revoke all on function purge_guest_reservations',
  'grant execute on function purge_guest_reservations',
  'comment on table guest_reservations',
  'comment on function purge_guest_reservations',
];

export function assertFakeStagingSeed(row: FakeStagingSeed): void {
  if (!row.reservationId.startsWith('FAKE-')) {
    throw new Error('Staging seed refused a non-FAKE reservation id.');
  }
  if (row.email && !normalizeEmail(row.email).endsWith('@example.test')) {
    throw new Error('Staging seed refused a non-example.test email.');
  }
  if (row.phone && !normalizePhone(row.phone).includes('555')) {
    throw new Error('Staging seed refused a non-555 phone.');
  }
  if (!row.email && !row.phone) {
    throw new Error('Staging seed requires email or phone.');
  }
}

export function fakeSeedToRow(seed: FakeStagingSeed): GuestReservationRow {
  assertFakeStagingSeed(seed);
  return {
    reservationId: seed.reservationId,
    firstName: seed.firstName,
    lastName: seed.lastName,
    firstNameNormalized: normalizeName(seed.firstName),
    lastNameNormalized: normalizeName(seed.lastName),
    emailNormalized: seed.email ? normalizeEmail(seed.email) : null,
    phoneNormalized: seed.phone ? normalizePhone(seed.phone) : null,
    siteName: seed.site,
    arrivalDate: seed.arrivalDate,
    departureDate: seed.departureDate,
    status: seed.status,
  };
}

export function assertAdditiveGuestReservationsSql(sql: string): void {
  const compact = sql.replace(/\s+/g, ' ').trim().toLowerCase();
  if (/\bdrop\s+(table|index|function|schema)\b/.test(compact)) {
    throw new Error('Staging migrate refused a DROP statement.');
  }
  if (/\btruncate\b/.test(compact)) {
    throw new Error('Staging migrate refused TRUNCATE.');
  }
  if (/\balter\s+table\b/.test(compact) && compact !== 'alter table guest_reservations enable row level security') {
    throw new Error('Staging migrate refused an ALTER other than enabling RLS on guest_reservations.');
  }
  if (!ALLOWED_SQL_PREFIXES.some((prefix) => compact.startsWith(prefix))) {
    throw new Error('Staging migrate refused SQL that is not an additive guest_reservations statement.');
  }
}
