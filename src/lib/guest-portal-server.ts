/**
 * Server-only guest-portal helpers (Supabase insert, multipart photo).
 * Do not import from React islands.
 */

import { serverClient } from './supabase';
import {
  isMissingRelationError,
  safePhotoFilename,
  validateGuestPhoto,
  type GuestPhoto,
  type ValidGuestFeedback,
  type ValidGuestRequest,
} from './guest-portal';

export async function readGuestPhoto(form: FormData): Promise<GuestPhoto | null> {
  const file = form.get('photo');
  if (!(file instanceof File) || file.size === 0) return null;
  const err = validateGuestPhoto(file);
  if (err) {
    const error = new Error(err.error) as Error & { status?: number };
    error.status = err.status;
    throw error;
  }
  const mime = (file.type || 'image/jpeg').toLowerCase();
  return {
    filename: safePhotoFilename(file.name, mime),
    mime,
    bytes: new Uint8Array(await file.arrayBuffer()),
  };
}

function hasSupabaseAdmin(): boolean {
  const url =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).PUBLIC_SUPABASE_URL : undefined) ||
    (typeof process !== 'undefined' ? process.env.PUBLIC_SUPABASE_URL : undefined);
  const key =
    (typeof import.meta !== 'undefined' ? (import.meta.env as Record<string, string | undefined>).SUPABASE_SERVICE_ROLE_KEY : undefined) ||
    (typeof process !== 'undefined' ? process.env.SUPABASE_SERVICE_ROLE_KEY : undefined);
  return Boolean(url && key);
}

export async function tryInsertGuestRequest(
  referenceId: string,
  req: ValidGuestRequest,
  hasPhoto: boolean,
): Promise<'saved' | 'skipped'> {
  if (!hasSupabaseAdmin()) return 'skipped';
  try {
    const sb = serverClient();
    const { error } = await sb.from('guest_requests').insert({
      reference_id: referenceId,
      category: req.category,
      urgency: req.urgency,
      site_number: req.siteNumber || null,
      guest_name: req.guestName || null,
      contact: req.contact || null,
      description: req.description,
      has_photo: hasPhoto,
    });
    if (error) {
      if (isMissingRelationError(error)) return 'skipped';
      console.error('[guest-request] supabase insert:', error);
      return 'skipped';
    }
    return 'saved';
  } catch (err) {
    if (isMissingRelationError(err)) return 'skipped';
    console.error('[guest-request] supabase insert failed:', err);
    return 'skipped';
  }
}

export async function tryInsertGuestFeedback(
  referenceId: string,
  fb: ValidGuestFeedback,
): Promise<'saved' | 'skipped'> {
  if (!hasSupabaseAdmin()) return 'skipped';
  try {
    const sb = serverClient();
    const { error } = await sb.from('guest_feedback').insert({
      reference_id: referenceId,
      topic: fb.topic,
      site_number: fb.siteNumber || null,
      guest_name: fb.guestName || null,
      contact: fb.contact || null,
      message: fb.message,
    });
    if (error) {
      if (isMissingRelationError(error)) return 'skipped';
      console.error('[guest-feedback] supabase insert:', error);
      return 'skipped';
    }
    return 'saved';
  } catch (err) {
    if (isMissingRelationError(err)) return 'skipped';
    console.error('[guest-feedback] supabase insert failed:', err);
    return 'skipped';
  }
}
