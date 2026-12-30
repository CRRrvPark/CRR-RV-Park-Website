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
import { PARK_POLICY_SCHEMA_STATEMENTS } from './park-policies-schema';

export { signatureHasInk };
export { PARK_POLICY_SCHEMA_STATEMENTS };

function hasSupabaseAdmin(): boolean {
  const url =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).PUBLIC_SUPABASE_URL : undefined) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_URL : undefined);
  const key =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).SUPABASE_SERVICE_ROLE_KEY : undefined) ||
    (typeof process !== 'undefined' ? process.env.SUPABASE_SERVICE_ROLE_KEY : undefined);
  return Boolean(url && key);
}

let schemaReady: Promise<boolean> | null = null;

export async function ensureParkPolicySchema(): Promise<boolean> {
  if (!hasSupabaseAdmin()) return false;
  if (!schemaReady) {
    schemaReady = applyParkPolicySchema()
      .then((ok) => {
        if (!ok) schemaReady = null;
        return ok;
      })
      .catch((err) => {
        schemaReady = null;
        console.error('[park-policies] schema ensure failed:', err);
        return false;
      });
  }
  return schemaReady;
}

async function applyParkPolicySchema(): Promise<boolean> {
  const sb = serverClient();
  for (const sql of PARK_POLICY_SCHEMA_STATEMENTS) {
    const { error } = await sb.rpc('exec_sql', { sql });
    if (error) {
      console.error('[park-policies] exec_sql failed:', error, sql.slice(0, 80));
      return false;
    }
  }
  return true;
}

async function queryParkPolicies(activeOnly?: boolean): Promise<
  | { ok: true; policies: ParkPolicy[] }
  | { ok: false; missing: boolean; error: string }
> {
  const sb = serverClient();
  let query = sb
    .from('park_policies')
    .select('id, slug, title, body, version, active, sort_order')
    .order('sort_order', { ascending: true });
  if (activeOnly) query = query.eq('active', true);
  const { data, error } = await query;
  if (error) {
    if (isMissingRelationError(error)) {
      return { ok: false, missing: true, error: 'Policy tables are not installed yet.' };
    }
    console.error('[park-policies] load:', error);
    return { ok: false, missing: false, error: 'Could not load park policies.' };
  }
  return { ok: true, policies: (data ?? []) as ParkPolicy[] };
}

async function reloadParkPolicies(activeOnly?: boolean): Promise<
  | { ok: true; policies: ParkPolicy[] }
  | { ok: false; missing: boolean; error: string }
> {
  let last = await queryParkPolicies(activeOnly);
  for (let i = 0; i < 4 && (!last.ok || last.policies.length === 0); i++) {
    await new Promise((resolve) => setTimeout(resolve, 250));
    last = await queryParkPolicies(activeOnly);
  }
  return last;
}

export async function loadParkPolicies(options?: { activeOnly?: boolean }): Promise<
  | { ok: true; policies: ParkPolicy[] }
  | { ok: false; missing: boolean; error: string }
> {
  if (!hasSupabaseAdmin()) {
    return { ok: false, missing: true, error: 'Policy storage is not configured.' };
  }
  try {
    const first = await queryParkPolicies(options?.activeOnly);
    if (first.ok) {
      if (first.policies.length === 0) {
        await ensureParkPolicySchema();
        return reloadParkPolicies(options?.activeOnly);
      }
      return first;
    }
    if (first.missing && (await ensureParkPolicySchema())) {
      return reloadParkPolicies(options?.activeOnly);
    }
    return first;
  } catch (err) {
    if (isMissingRelationError(err) && (await ensureParkPolicySchema())) {
      try {
        return await reloadParkPolicies(options?.activeOnly);
      } catch (retryErr) {
        console.error('[park-policies] load retry failed:', retryErr);
      }
    }
    if (isMissingRelationError(err)) {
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
      if (isMissingRelationError(error) && (await ensureParkPolicySchema())) {
        const retry = await sb.from('guest_policy_signatures').insert({
          reference_id: options.referenceId,
          guest_name: options.value.guestName,
          site_number: options.value.siteNumber,
          arrival_date: options.value.arrivalDate,
          guest_email: options.value.guestEmail || null,
          policies_agreed: options.agreed,
          signature_png: byteaLiteral(options.value.signaturePng),
          signed_at: options.signedAt.toISOString(),
        });
        if (!retry.error) return 'saved';
        console.error('[park-policies] signature insert retry:', retry.error);
        return 'failed';
      }
      console.error('[park-policies] signature insert:', error);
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
