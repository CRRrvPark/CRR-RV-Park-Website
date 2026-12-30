/**
 * Server-only Guest Portal auth storage, OTP send, and rate-limit blobs.
 * Do not import from React islands.
 */

import { createClient } from '@supabase/supabase-js';
import type { Store } from '@netlify/blobs';
import { serverClient } from './supabase';
import { isMissingRelationError } from './guest-portal';
import {
  dbRowToReservation,
  parkTodayIso,
  type GuestReservationRow,
  type LookupRateStore,
  type RateBucket,
} from './guest-reservations';
import type { GuestAuthUser } from './guest-auth';
import {
  openSiteBlobsStore,
  resolveDeployMode,
  type DeployHint,
  type GetSiteStore,
} from './netlify-blobs-store';

const RATE_STORE = 'guest-auth-codes';

const PROC_ENV: Record<string, string | undefined> =
  typeof process !== 'undefined' && process.env ? process.env : {};

function env(name: string): string {
  return (
    (typeof import.meta !== 'undefined'
      ? (import.meta.env as Record<string, string | undefined>)[name]
      : undefined) ||
    PROC_ENV[name] ||
    ''
  );
}

function hasSupabaseAdmin(): boolean {
  return Boolean(env('PUBLIC_SUPABASE_URL') && env('SUPABASE_SERVICE_ROLE_KEY'));
}

function blobsStore(getStoreFn?: GetSiteStore): Store | null {
  return getStoreFn ? openSiteBlobsStore(RATE_STORE, getStoreFn) : openSiteBlobsStore(RATE_STORE);
}

export function guestAuthRateScopedKey(key: string, hint: DeployHint = {}): string {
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

export function createBlobsGuestAuthRateStore(
  hint: DeployHint = {},
  getStoreFn?: GetSiteStore,
): LookupRateStore | null {
  const store = blobsStore(getStoreFn);
  if (!store) return null;
  return {
    async get(key) {
      const value = await store.get(guestAuthRateScopedKey(key, hint), { type: 'json' });
      const bucket = asBucket(value);
      if (!bucket) return null;
      if (bucket.resetAt <= Date.now()) {
        await store.delete(guestAuthRateScopedKey(key, hint));
        return null;
      }
      return bucket;
    },
    async set(key, bucket) {
      await store.setJSON(guestAuthRateScopedKey(key, hint), bucket);
    },
    async setIfNew(key, bucket) {
      const result = await store.setJSON(guestAuthRateScopedKey(key, hint), bucket, { onlyIfNew: true });
      return Boolean(result.modified);
    },
  };
}

export async function sendGuestSignInCode(email: string, emailRedirectTo: string): Promise<void> {
  const url = env('PUBLIC_SUPABASE_URL');
  const anon = env('PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !anon) {
    throw new Error('Supabase is not configured.');
  }
  const sb = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo,
    },
  });
  if (error) {
    console.info('[guest-auth] sign-in send failed');
  }
}

export async function getGuestUserFromJwt(token: string): Promise<GuestAuthUser | null> {
  if (!hasSupabaseAdmin() || !token) return null;
  const sb = serverClient();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return null;
  return {
    id: data.user.id,
    email: data.user.email,
    email_confirmed_at: data.user.email_confirmed_at,
    confirmed_at: data.user.confirmed_at,
    user_metadata: data.user.user_metadata,
    app_metadata: data.user.app_metadata,
  };
}

export async function findStaysByEmail(emailNormalized: string): Promise<GuestReservationRow[]> {
  if (!hasSupabaseAdmin()) return [];
  try {
    const sb = serverClient();
    const { data, error } = await sb
      .from('guest_reservations')
      .select(
        'reservation_id, first_name, last_name, first_name_normalized, last_name_normalized, email_normalized, phone_normalized, site_name, arrival_date, departure_date, status',
      )
      .eq('email_normalized', emailNormalized)
      .gte('departure_date', parkTodayIso())
      .order('arrival_date', { ascending: true })
      .limit(25);
    if (error) {
      if (isMissingRelationError(error)) return [];
      console.error('[guest-auth] stays query failed');
      return [];
    }
    return (data ?? [])
      .map((row) => dbRowToReservation(row as Record<string, unknown>))
      .filter((row): row is GuestReservationRow => Boolean(row));
  } catch (err) {
    if (isMissingRelationError(err)) return [];
    console.error('[guest-auth] stays query failed');
    return [];
  }
}
