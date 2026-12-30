/**
 * Server-only Guest Portal reservation storage and lookup rate-limit blobs.
 * Do not import from React islands.
 */

import type { Store } from '@netlify/blobs';
import { serverClient } from './supabase';
import { isMissingRelationError } from './guest-portal';
import {
  dbRowToReservation,
  parkTodayIso,
  reservationToDb,
  type GuestReservationRow,
  type LookupQuery,
  type LookupRateStore,
  type RateBucket,
} from './guest-reservations';
import {
  openSiteBlobsStore,
  resolveDeployMode,
  type DeployHint,
  type GetSiteStore,
} from './netlify-blobs-store';

const RATE_STORE = 'guest-reservation-lookup';

function hasSupabaseAdmin(): boolean {
  const url =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).PUBLIC_SUPABASE_URL : undefined) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_URL : undefined);
  const key =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).SUPABASE_SERVICE_ROLE_KEY : undefined) ||
    (typeof process !== 'undefined' ? process.env.SUPABASE_SERVICE_ROLE_KEY : undefined);
  return Boolean(url && key);
}

function blobsStore(getStoreFn?: GetSiteStore): Store | null {
  return getStoreFn ? openSiteBlobsStore(RATE_STORE, getStoreFn) : openSiteBlobsStore(RATE_STORE);
}

export function lookupRateScopedKey(key: string, hint: DeployHint = {}): string {
  if (resolveDeployMode(hint) === 'production') return `production/${key}`;
  const deploy = hint.deployId || (typeof process !== 'undefined' ? process.env.DEPLOY_ID : undefined) || 'preview';
  return `${deploy}/${key}`;
}

function asBucket(value: unknown): RateBucket | null {
  if (!value || typeof value !== 'object') return null;
  const rec = value as Partial<RateBucket>;
  if (typeof rec.count !== 'number' || typeof rec.resetAt !== 'number') return null;
  return { count: rec.count, resetAt: rec.resetAt };
}

export function createBlobsLookupRateStore(
  hint: DeployHint = {},
  getStoreFn?: GetSiteStore,
): LookupRateStore | null {
  const store = blobsStore(getStoreFn);
  if (!store) return null;
  return {
    async get(key) {
      const value = await store.get(lookupRateScopedKey(key, hint), { type: 'json' });
      const bucket = asBucket(value);
      if (!bucket) return null;
      if (bucket.resetAt <= Date.now()) {
        await store.delete(lookupRateScopedKey(key, hint));
        return null;
      }
      return bucket;
    },
    async set(key, bucket) {
      await store.setJSON(lookupRateScopedKey(key, hint), bucket);
    },
    async setIfNew(key, bucket) {
      const result = await store.setJSON(lookupRateScopedKey(key, hint), bucket, { onlyIfNew: true });
      return Boolean(result.modified);
    },
  };
}

export async function findLookupCandidates(query: LookupQuery): Promise<GuestReservationRow[]> {
  if (!hasSupabaseAdmin()) return [];
  try {
    const sb = serverClient();
    let request = sb
      .from('guest_reservations')
      .select(
        'reservation_id, first_name, last_name, first_name_normalized, last_name_normalized, email_normalized, phone_normalized, site_name, arrival_date, departure_date, status',
      )
      .eq('last_name_normalized', query.lastNameNormalized)
      .gte('departure_date', parkTodayIso())
      .order('arrival_date', { ascending: true })
      .limit(25);
    if (query.arrivalDate) request = request.eq('arrival_date', query.arrivalDate);
    if (query.emailNormalized) request = request.eq('email_normalized', query.emailNormalized);
    if (query.phoneNormalized) request = request.eq('phone_normalized', query.phoneNormalized);
    const { data, error } = await request;
    if (error) {
      if (isMissingRelationError(error)) return [];
      console.error('[guest-reservation-lookup] query failed');
      return [];
    }
    return (data ?? [])
      .map((row) => dbRowToReservation(row as Record<string, unknown>))
      .filter((row): row is GuestReservationRow => Boolean(row));
  } catch (err) {
    if (isMissingRelationError(err)) return [];
    console.error('[guest-reservation-lookup] query failed');
    return [];
  }
}

export async function upsertGuestReservations(rows: GuestReservationRow[]): Promise<number> {
  if (!hasSupabaseAdmin()) {
    throw new Error('Supabase is not configured.');
  }
  if (rows.length === 0) return 0;
  const sb = serverClient();
  const importedAt = new Date().toISOString();
  const payload = rows.map((row) => reservationToDb(row, importedAt));
  const { error } = await sb.from('guest_reservations').upsert(payload, { onConflict: 'reservation_id' });
  if (error) throw error;
  return payload.length;
}

export async function deleteGuestReservations(ids: string[]): Promise<number> {
  if (!hasSupabaseAdmin() || ids.length === 0) return 0;
  const sb = serverClient();
  const { error, count } = await sb
    .from('guest_reservations')
    .delete({ count: 'exact' })
    .in('reservation_id', ids);
  if (error) throw error;
  return count ?? ids.length;
}

export async function deleteReservationsNotIn(keepIds: string[]): Promise<number> {
  if (!hasSupabaseAdmin()) return 0;
  const sb = serverClient();
  const { data, error } = await sb.from('guest_reservations').select('reservation_id');
  if (error) throw error;
  const keep = new Set(keepIds);
  const stale = (data ?? [])
    .map((row) => String((row as { reservation_id?: string }).reservation_id ?? ''))
    .filter((id) => id && !keep.has(id));
  return deleteGuestReservations(stale);
}

export async function purgeExpiredGuestReservations(): Promise<number> {
  if (!hasSupabaseAdmin()) {
    throw new Error('Supabase is not configured.');
  }
  const sb = serverClient();
  const { data, error } = await sb.rpc('purge_guest_reservations');
  if (!error && typeof data === 'number') return data;

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const fallback = await sb
    .from('guest_reservations')
    .delete({ count: 'exact' })
    .lt('departure_date', cutoffIso);
  if (fallback.error) throw fallback.error;
  return fallback.count ?? 0;
}
