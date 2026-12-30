/**
 * Daily retention purge for guest_reservations.
 * Deletes rows 30 days after departure via the SQL function
 * purge_guest_reservations(). Runs on published production deploys.
 *
 * 41 8 * * * UTC = 12:41 AM Pacific (PST) / 1:41 AM Pacific (PDT).
 */

import { createClient } from '@supabase/supabase-js';

function env(name: string): string {
  const netlifyEnv = (globalThis as { Netlify?: { env?: { get?: (key: string) => string | undefined } } }).Netlify?.env;
  const fromNetlify = netlifyEnv?.get?.(name);
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  return (fromNetlify || fromProcess || '').trim();
}

export default async () => {
  const url = env('PUBLIC_SUPABASE_URL');
  const key = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) {
    console.error('[guest-reservations-purge] Supabase is not configured');
    return new Response(JSON.stringify({ ok: false, error: 'not configured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const rpc = await sb.rpc('purge_guest_reservations');
  if (!rpc.error && typeof rpc.data === 'number') {
    console.log('[guest-reservations-purge] deleted', rpc.data);
    return new Response(JSON.stringify({ ok: true, deleted: rpc.data }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const fallback = await sb
    .from('guest_reservations')
    .delete({ count: 'exact' })
    .lt('departure_date', cutoffIso);
  if (fallback.error) {
    console.error('[guest-reservations-purge] delete failed');
    return new Response(JSON.stringify({ ok: false }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  console.log('[guest-reservations-purge] deleted', fallback.count ?? 0);
  return new Response(JSON.stringify({ ok: true, deleted: fallback.count ?? 0 }), {
    headers: { 'Content-Type': 'application/json' },
  });
};

export const config = {
  schedule: '41 8 * * *',
};
