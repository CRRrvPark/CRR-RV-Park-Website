/**
 * Server-only park-policy helpers (Supabase load/save, PNG ink check).
 * Do not import from React islands.
 */

import { serverClient } from './supabase';
import { isMissingRelationError } from './guest-portal';
import {
  byteaLiteral,
  signatureHasInk,
  type AgreedPolicy,
  type ParkPolicy,
  type ValidPolicySignature,
} from './park-policies';

export { signatureHasInk };

function hasSupabaseAdmin(): boolean {
  const url =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).PUBLIC_SUPABASE_URL : undefined) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_URL : undefined);
  const key =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).SUPABASE_SERVICE_ROLE_KEY : undefined) ||
    (typeof process !== 'undefined' ? process.env.SUPABASE_SERVICE_ROLE_KEY : undefined);
  return Boolean(url && key);
}

export async function loadParkPolicies(options?: { activeOnly?: boolean }): Promise<
  | { ok: true; policies: ParkPolicy[] }
  | { ok: false; missing: boolean; error: string }
> {
  if (!hasSupabaseAdmin()) {
    console.error('[park-policies] Policy storage is not configured.');
    return { ok: false, missing: true, error: 'Policy storage is not configured.' };
  }
  try {
    const sb = serverClient();
    let query = sb
      .from('park_policies')
      .select('id, slug, title, body, version, active, sort_order')
      .order('sort_order', { ascending: true });
    if (options?.activeOnly) query = query.eq('active', true);
    const { data, error } = await query;
    if (error) {
      if (isMissingRelationError(error)) {
        console.error('[park-policies] park_policies is missing. Apply supabase/migrations/20261230_park_policy_signatures.sql.');
        return { ok: false, missing: true, error: 'Policy tables are not installed yet.' };
      }
      console.error('[park-policies] load:', error);
      return { ok: false, missing: false, error: 'Could not load park policies.' };
    }
    return { ok: true, policies: (data ?? []) as ParkPolicy[] };
  } catch (err) {
    if (isMissingRelationError(err)) {
      console.error('[park-policies] park_policies is missing. Apply supabase/migrations/20261230_park_policy_signatures.sql.');
      return { ok: false, missing: true, error: 'Policy tables are not installed yet.' };
    }
    console.error('[park-policies] load failed:', err);
    return { ok: false, missing: false, error: 'Could not load park policies.' };
  }
}

export async function insertPolicySignature(options: {
  referenceId: string;
  value: ValidPolicySignature;
  agreed: AgreedPolicy[];
  signedAt: Date;
}): Promise<'saved' | 'failed'> {
  if (!hasSupabaseAdmin()) return 'failed';
  try {
    const sb = serverClient();
    const { error } = await sb.from('guest_policy_signatures').insert({
      reference_id: options.referenceId,
      guest_name: options.value.guestName,
      site_number: options.value.siteNumber,
      arrival_date: options.value.arrivalDate,
      guest_email: options.value.guestEmail || null,
      policies_agreed: options.agreed,
      signature_png: byteaLiteral(options.value.signaturePng),
      signed_at: options.signedAt.toISOString(),
    });
    if (error) {
      if (isMissingRelationError(error)) {
        console.error('[park-policies] guest_policy_signatures is missing. Apply supabase/migrations/20261230_park_policy_signatures.sql.');
      } else {
        console.error('[park-policies] signature insert:', error);
      }
      return 'failed';
    }
    return 'saved';
  } catch (err) {
    console.error('[park-policies] signature insert failed:', err);
    return 'failed';
  }
}

export async function markPolicySignatureEmail(options: {
  referenceId: string;
  emailedOffice: boolean;
  emailedGuest: boolean;
}): Promise<void> {
  if (!hasSupabaseAdmin()) return;
  try {
    const sb = serverClient();
    const { error } = await sb
      .from('guest_policy_signatures')
      .update({
        emailed_office: options.emailedOffice,
        emailed_guest: options.emailedGuest,
      })
      .eq('reference_id', options.referenceId);
    if (error) console.error('[park-policies] email flags:', error);
  } catch (err) {
    console.error('[park-policies] email flags failed:', err);
  }
}

export async function findPolicySignature(referenceId: string): Promise<{
  reference_id: string;
  guest_name: string;
  site_number: string;
  signed_at: string;
} | null> {
  if (!hasSupabaseAdmin()) return null;
  const sb = serverClient();
  const { data, error } = await sb
    .from('guest_policy_signatures')
    .select('reference_id, guest_name, site_number, signed_at')
    .eq('reference_id', referenceId)
    .maybeSingle();
  if (error || !data) return null;
  return data as {
    reference_id: string;
    guest_name: string;
    site_number: string;
    signed_at: string;
  };
}
