/**
 * TEMPORARY preview staging helpers for PR #22.
 * Apply the additive guest_reservations migration once, seed fake rows, and
 * run purge. Delete this file with the one-shot route before merge.
 *
 * The public lookup API must never import this module.
 */

import { serverClient } from './supabase';
import { isMissingRelationError } from './guest-portal';
import { purgeExpiredGuestReservations, upsertGuestReservations } from './guest-reservations-store';
import {
  assertAdditiveGuestReservationsSql,
  FAKE_STAGING_SEEDS,
  fakeSeedToRow,
  GUEST_RESERVATIONS_MIGRATION,
  GUEST_RESERVATIONS_SCHEMA_STATEMENTS,
} from './guest-reservations-staging-guards';

export {
  FAKE_STAGING_SEEDS,
  GUEST_RESERVATIONS_MIGRATION,
  GUEST_RESERVATIONS_SCHEMA_STATEMENTS,
};

async function execSql(sql: string): Promise<void> {
  assertAdditiveGuestReservationsSql(sql);
  const sb = serverClient();
  const { error } = await sb.rpc('exec_sql', { sql });
  if (error) {
    throw new Error(`exec_sql failed: ${error.message}`);
  }
}

async function migrationRecorded(): Promise<boolean> {
  const sb = serverClient();
  const { data, error } = await sb
    .from('_migrations')
    .select('filename')
    .eq('filename', GUEST_RESERVATIONS_MIGRATION)
    .maybeSingle();
  if (error) return false;
  return Boolean(data?.filename);
}

async function tableExists(): Promise<boolean> {
  const sb = serverClient();
  const { error } = await sb.from('guest_reservations').select('reservation_id').limit(1);
  if (!error) return true;
  if (isMissingRelationError(error)) return false;
  throw error;
}

export async function applyGuestReservationsMigrationOnce(): Promise<{
  applied: boolean;
  alreadyApplied: boolean;
  statements: number;
}> {
  const exists = await tableExists();
  const recorded = await migrationRecorded();
  if (exists && recorded) {
    return { applied: false, alreadyApplied: true, statements: 0 };
  }

  for (const sql of GUEST_RESERVATIONS_SCHEMA_STATEMENTS) {
    await execSql(sql);
  }

  const sb = serverClient();
  const { error } = await sb.from('_migrations').upsert(
    { filename: GUEST_RESERVATIONS_MIGRATION },
    { onConflict: 'filename' },
  );
  if (error) {
    console.error('[guest-reservations-staging] could not record migration:', error.message);
  }

  return {
    applied: true,
    alreadyApplied: false,
    statements: GUEST_RESERVATIONS_SCHEMA_STATEMENTS.length,
  };
}

export async function seedFakeGuestReservations(): Promise<{ upserted: number; ids: string[] }> {
  const rows = FAKE_STAGING_SEEDS.map(fakeSeedToRow);
  const upserted = await upsertGuestReservations(rows);
  return { upserted, ids: rows.map((row) => row.reservationId) };
}

export interface FakeReservationStatus {
  reservationId: string;
  departureDate: string;
  site: string;
  status: string;
}

export async function listFakeGuestReservations(): Promise<FakeReservationStatus[]> {
  const sb = serverClient();
  const { data, error } = await sb
    .from('guest_reservations')
    .select('reservation_id, departure_date, site_name, status')
    .like('reservation_id', 'FAKE-%')
    .order('reservation_id', { ascending: true });
  if (error) {
    if (isMissingRelationError(error)) return [];
    throw error;
  }
  return (data ?? []).map((row) => ({
    reservationId: String((row as { reservation_id?: string }).reservation_id ?? ''),
    departureDate: String((row as { departure_date?: string }).departure_date ?? '').slice(0, 10),
    site: String((row as { site_name?: string }).site_name ?? ''),
    status: String((row as { status?: string }).status ?? ''),
  }));
}

export async function stagingStatus(): Promise<{
  tableExists: boolean;
  migrationRecorded: boolean;
  fakeRows: FakeReservationStatus[];
}> {
  const exists = await tableExists();
  return {
    tableExists: exists,
    migrationRecorded: await migrationRecorded(),
    fakeRows: exists ? await listFakeGuestReservations() : [],
  };
}

export async function runStagingPurge(): Promise<{
  deleted: number;
  before: FakeReservationStatus[];
  after: FakeReservationStatus[];
}> {
  const before = await listFakeGuestReservations();
  const deleted = await purgeExpiredGuestReservations();
  const after = await listFakeGuestReservations();
  return { deleted, before, after };
}
