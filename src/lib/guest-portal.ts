/**
 * Guest Portal — validation, email formatting, and rate-limit helpers.
 *
 * Used by POST /api/guest/request and POST /api/guest/feedback. Kept free of
 * Astro/React so unit tests can exercise every branch without a server.
 */

import { randomBytes } from 'node:crypto';
import { OFFICE_EMAIL, PARK_NAME, PHONE_DISPLAY, PHONE_TEL } from './park-facts';
import {
  FEEDBACK_TOPICS,
  HONEYPOT_FIELD,
  MAX_PHOTO_BYTES,
  REQUEST_CATEGORIES,
  URGENCIES,
  type FeedbackTopicId,
  type RequestCategoryId,
  type UrgencyId,
} from './guest-portal-options';

export {
  FEEDBACK_TOPICS,
  HONEYPOT_FIELD,
  MAX_PHOTO_BYTES,
  REQUEST_CATEGORIES,
  URGENCIES,
};
export type { FeedbackTopicId, RequestCategoryId, UrgencyId };

export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const RATE_LIMIT_MAX = 6;

export const ALLOWED_PHOTO_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
]);

export interface GuestRequestInput {
  category: RequestCategoryId;
  urgency: UrgencyId;
  siteNumber: string;
  guestName: string;
  contact: string;
  description: string;
  honeypot: string;
}

export interface GuestFeedbackInput {
  topic: FeedbackTopicId;
  siteNumber: string;
  guestName: string;
  contact: string;
  message: string;
  honeypot: string;
}

export interface ValidGuestRequest {
  kind: 'request';
  category: RequestCategoryId;
  categoryLabel: string;
  urgency: UrgencyId;
  urgencyLabel: string;
  siteNumber: string;
  guestName: string;
  contact: string;
  description: string;
}

export interface ValidGuestFeedback {
  kind: 'feedback';
  topic: FeedbackTopicId;
  topicLabel: string;
  siteNumber: string;
  guestName: string;
  contact: string;
  message: string;
}

export type GuestParseError = { ok: false; error: string; status: number };
export type GuestParseOk<T> = { ok: true; value: T; honeypot: boolean };
export type GuestParseResult<T> = GuestParseOk<T> | GuestParseError;

export interface GuestPhoto {
  filename: string;
  mime: string;
  bytes: Uint8Array;
}

export class GuestValidationError extends Error {
  status = 400;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'GuestValidationError';
    this.status = status;
  }
}

const MAX_TEXT = 4000;
const MAX_SHORT = 120;

export function trimStr(value: unknown, max = MAX_SHORT): string {
  if (value == null) return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, max);
}

export function trimMultiline(value: unknown, max = MAX_TEXT): string {
  if (value == null) return '';
  return String(value).replace(/\r\n/g, '\n').trim().slice(0, max);
}

export function isHoneypotFilled(value: unknown): boolean {
  return trimStr(value, 500).length > 0;
}

export function looksLikeEmail(value: string): boolean {
  const v = value.trim();
  if (v.length < 5 || v.length > 160) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function replyToFromContact(contact: string): string | undefined {
  return looksLikeEmail(contact) ? contact.trim() : undefined;
}

export function labelFor<T extends { id: string; label: string }>(
  options: readonly T[],
  id: string,
): string | undefined {
  return options.find((o) => o.id === id)?.label;
}

function isCategory(id: string): id is RequestCategoryId {
  return REQUEST_CATEGORIES.some((c) => c.id === id);
}

function isUrgency(id: string): id is UrgencyId {
  return URGENCIES.some((u) => u.id === id);
}

function isTopic(id: string): id is FeedbackTopicId {
  return FEEDBACK_TOPICS.some((t) => t.id === id);
}

export function parseGuestRequest(raw: Record<string, unknown>): GuestParseResult<ValidGuestRequest> {
  const honeypot = isHoneypotFilled(raw[HONEYPOT_FIELD] ?? raw.honeypot);
  const category = trimStr(raw.category, 40);
  const urgency = trimStr(raw.urgency, 40);
  const description = trimMultiline(raw.description);
  const siteNumber = trimStr(raw.siteNumber ?? raw.site_number, 40);
  const guestName = trimStr(raw.guestName ?? raw.guest_name, 80);
  const contact = trimStr(raw.contact, 160);

  if (!isCategory(category)) {
    return { ok: false, error: 'Please choose a request category.', status: 400 };
  }
  if (!isUrgency(urgency)) {
    return { ok: false, error: 'Please choose how soon you need help.', status: 400 };
  }
  if (description.length < 8) {
    return { ok: false, error: 'Please describe the issue (at least a short sentence).', status: 400 };
  }

  return {
    ok: true,
    honeypot,
    value: {
      kind: 'request',
      category,
      categoryLabel: labelFor(REQUEST_CATEGORIES, category)!,
      urgency,
      urgencyLabel: labelFor(URGENCIES, urgency)!,
      siteNumber,
      guestName,
      contact,
      description,
    },
  };
}

export function parseGuestFeedback(raw: Record<string, unknown>): GuestParseResult<ValidGuestFeedback> {
  const honeypot = isHoneypotFilled(raw[HONEYPOT_FIELD] ?? raw.honeypot);
  const topic = trimStr(raw.topic, 40);
  const message = trimMultiline(raw.message);
  const siteNumber = trimStr(raw.siteNumber ?? raw.site_number, 40);
  const guestName = trimStr(raw.guestName ?? raw.guest_name, 80);
  const contact = trimStr(raw.contact, 160);

  if (!isTopic(topic)) {
    return { ok: false, error: 'Please choose a topic.', status: 400 };
  }
  if (message.length < 8) {
    return { ok: false, error: 'Please write a short message for the office.', status: 400 };
  }

  return {
    ok: true,
    honeypot,
    value: {
      kind: 'feedback',
      topic,
      topicLabel: labelFor(FEEDBACK_TOPICS, topic)!,
      siteNumber,
      guestName,
      contact,
      message,
    },
  };
}

export function validateGuestPhoto(
  file: { name?: string; type?: string; size: number } | null | undefined,
): GuestParseError | null {
  if (!file) return null;
  if (file.size === 0) return { ok: false, error: 'The photo file is empty.', status: 400 };
  if (file.size > MAX_PHOTO_BYTES) {
    return { ok: false, error: 'Photos must be 5 MB or smaller.', status: 413 };
  }
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  const extOk = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(name);
  if (mime && !ALLOWED_PHOTO_TYPES.has(mime) && !extOk) {
    return { ok: false, error: 'Please attach a photo (JPEG, PNG, WebP, or HEIC).', status: 415 };
  }
  if (!mime && !extOk) {
    return { ok: false, error: 'Please attach a photo (JPEG, PNG, WebP, or HEIC).', status: 415 };
  }
  return null;
}

export function safePhotoFilename(name: string | undefined, mime: string): string {
  const base = (name || 'guest-photo').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80);
  if (/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(base)) return base;
  const ext =
    mime.includes('png') ? 'png'
    : mime.includes('webp') ? 'webp'
    : mime.includes('gif') ? 'gif'
    : mime.includes('heic') || mime.includes('heif') ? 'heic'
    : 'jpg';
  return `${base || 'guest-photo'}.${ext}`;
}

export function makeReferenceId(kind: 'request' | 'feedback'): string {
  const prefix = kind === 'request' ? 'CRR-R' : 'CRR-F';
  return `${prefix}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export function isReferenceId(value: string, kind?: 'request' | 'feedback'): boolean {
  if (kind === 'request') return /^CRR-R-[0-9A-F]{6}$/.test(value);
  if (kind === 'feedback') return /^CRR-F-[0-9A-F]{6}$/.test(value);
  return /^CRR-[RF]-[0-9A-F]{6}$/.test(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function row(label: string, value: string): string {
  const v = value.trim() || '—';
  return `<tr><td style="padding:6px 12px 6px 0;color:#5C6B64;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td><td style="padding:6px 0;color:#1A2420;">${escapeHtml(v).replace(/\n/g, '<br>')}</td></tr>`;
}

function textRow(label: string, value: string): string {
  return `${label}: ${value.trim() || '—'}`;
}

export function formatRequestEmail(
  req: ValidGuestRequest,
  referenceId: string,
  hasPhoto: boolean,
  submittedAt = new Date(),
): { subject: string; html: string; text: string } {
  const subject = [
    'Guest request',
    req.urgency === 'urgent' ? 'URGENT' : req.urgencyLabel,
    req.categoryLabel,
    req.siteNumber ? `Site ${req.siteNumber}` : null,
    referenceId,
  ]
    .filter(Boolean)
    .join(' · ');

  const when = submittedAt.toISOString();
  const html = `
    <div style="font-family:Georgia,serif;color:#1A2420;line-height:1.5;">
      <p style="margin:0 0 12px;">A guest submitted a maintenance request from the ${escapeHtml(PARK_NAME)} Guest Portal.</p>
      <table style="border-collapse:collapse;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;">
        ${row('Reference', referenceId)}
        ${row('Category', req.categoryLabel)}
        ${row('Urgency', req.urgencyLabel)}
        ${row('Site', req.siteNumber)}
        ${row('Name', req.guestName)}
        ${row('Email or phone', req.contact)}
        ${row('Photo', hasPhoto ? 'Attached' : 'None')}
        ${row('Submitted', when)}
      </table>
      <p style="margin:16px 0 6px;font-weight:600;">Description</p>
      <p style="margin:0;white-space:pre-wrap;">${escapeHtml(req.description).replace(/\n/g, '<br>')}</p>
    </div>
  `.trim();

  const text = [
    `A guest submitted a maintenance request from the ${PARK_NAME} Guest Portal.`,
    '',
    textRow('Reference', referenceId),
    textRow('Category', req.categoryLabel),
    textRow('Urgency', req.urgencyLabel),
    textRow('Site', req.siteNumber),
    textRow('Name', req.guestName),
    textRow('Email or phone', req.contact),
    textRow('Photo', hasPhoto ? 'Attached' : 'None'),
    textRow('Submitted', when),
    '',
    'Description:',
    req.description,
  ].join('\n');

  return { subject, html, text };
}

export function formatFeedbackEmail(
  fb: ValidGuestFeedback,
  referenceId: string,
  submittedAt = new Date(),
): { subject: string; html: string; text: string } {
  const subject = [
    'Guest message',
    fb.topicLabel,
    fb.siteNumber ? `Site ${fb.siteNumber}` : null,
    referenceId,
  ]
    .filter(Boolean)
    .join(' · ');

  const when = submittedAt.toISOString();
  const html = `
    <div style="font-family:Georgia,serif;color:#1A2420;line-height:1.5;">
      <p style="margin:0 0 12px;">A guest sent a message from the ${escapeHtml(PARK_NAME)} Guest Portal.</p>
      <table style="border-collapse:collapse;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;">
        ${row('Reference', referenceId)}
        ${row('Topic', fb.topicLabel)}
        ${row('Site', fb.siteNumber)}
        ${row('Name', fb.guestName)}
        ${row('Email or phone', fb.contact)}
        ${row('Submitted', when)}
      </table>
      <p style="margin:16px 0 6px;font-weight:600;">Message</p>
      <p style="margin:0;white-space:pre-wrap;">${escapeHtml(fb.message).replace(/\n/g, '<br>')}</p>
    </div>
  `.trim();

  const text = [
    `A guest sent a message from the ${PARK_NAME} Guest Portal.`,
    '',
    textRow('Reference', referenceId),
    textRow('Topic', fb.topicLabel),
    textRow('Site', fb.siteNumber),
    textRow('Name', fb.guestName),
    textRow('Email or phone', fb.contact),
    textRow('Submitted', when),
    '',
    'Message:',
    fb.message,
  ].join('\n');

  return { subject, html, text };
}

export function guestInboxFallback(): string {
  return OFFICE_EMAIL;
}

export function mailUnavailableMessage(): string {
  return `The office inbox is temporarily unavailable. Please call ${PHONE_DISPLAY}.`;
}

export function urgentCallNote(): string {
  return `For an active water or power emergency, calling ${PHONE_DISPLAY} is fastest.`;
}

export { PHONE_TEL };

export interface RateBucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter(windowMs = RATE_LIMIT_WINDOW_MS, max = RATE_LIMIT_MAX) {
  const buckets = new Map<string, RateBucket>();
  return {
    allow(key: string, now = Date.now()): boolean {
      if (!key) return true;
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
      }
      if (bucket.count >= max) return false;
      bucket.count += 1;
      return true;
    },
    peek(key: string): RateBucket | undefined {
      return buckets.get(key);
    },
  };
}

export function clientIp(request: Request): string {
  // Netlify overwrites this header and strips client-supplied x-nf-* values.
  // Never fall back to X-Forwarded-For or X-Real-IP: those are spoofable and
  // would let an attacker mint a fresh rate-limit bucket on every request.
  const nf = request.headers.get('x-nf-client-connection-ip');
  if (nf?.trim()) return nf.trim();
  return 'unknown';
}

export function formRecord(form: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

export function jsonRecord(body: unknown): Record<string, unknown> {
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return {};
}

export function isMissingRelationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const blob = `${e.code || ''} ${e.message || ''} ${e.details || ''}`.toLowerCase();
  return (
    e.code === '42P01' ||
    e.code === 'PGRST205' ||
    e.code === 'PGRST204' ||
    blob.includes('does not exist') ||
    blob.includes('could not find the table') ||
    blob.includes('schema cache')
  );
}
