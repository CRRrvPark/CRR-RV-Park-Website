/**
 * Browser Supabase client for Guest Portal sign-in.
 *
 * Uses a separate storage key from the admin console so a guest session
 * cannot overwrite a staff session on the same device. Session persistence
 * follows the admin client: localStorage + auto refresh.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { GUEST_AUTH_STORAGE_KEY } from './guest-auth-public';

const PROC_ENV: Record<string, string | undefined> =
  typeof process !== 'undefined' && process.env ? process.env : {};

const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL ?? PROC_ENV.PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? PROC_ENV.PUBLIC_SUPABASE_ANON_KEY ?? '';

let _guestClient: SupabaseClient | null = null;

export function guestBrowserClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error('Supabase not configured. See console for details.');
  }
  if (!_guestClient) {
    _guestClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: GUEST_AUTH_STORAGE_KEY,
      },
    });
  }
  return _guestClient;
}
