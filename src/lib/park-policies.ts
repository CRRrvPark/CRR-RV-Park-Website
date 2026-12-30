/**
 * Park policy signature flow — validation, version capture, PNG checks,
 * and email formatting. Kept free of Astro/React so unit tests can cover
 * every branch without a server.
 */

import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { OFFICE_EMAIL, PARK_NAME, PHONE_DISPLAY } from './park-facts';
import { PUBLISHED_POLICY_LABELS } from './park-policies-published';
import {
  HONEYPOT_FIELD,
  isHoneypotFilled,
  looksLikeEmail,
  trimStr,
} from './guest-portal';

export { HONEYPOT_FIELD };

export const MAX_SIGN_BODY_BYTES = 350_000;
export const MAX_SIGNATURE_PNG_BYTES = 220_000;
export const MIN_SIGNATURE_PNG_BYTES = 80;
export const POLICY_SIGN_RATE_WINDOW_MS = 10 * 60 * 1000;
export const POLICY_SIGN_RATE_MAX = 4;
export const POLICY_GET_RATE_WINDOW_MS = 60 * 1000;
export const POLICY_GET_RATE_MAX = 40;

export interface ParkPolicy {
  id: string;
  slug: string;
  title: string;
  body: string;
  version: number;
  active: boolean;
  sort_order: number;
}

export interface GuestParkPolicy {
  id: string;
  title: string;
  body: string;
  version: number;
  sortOrder: number;
}

export interface PolicyAck {
  id: string;
  version: number;
}

export interface AgreedPolicy {
  id: string;
  version: number;
  title: string;
}

export interface ValidPolicySignature {
  guestName: string;
  siteNumber: string;
  arrivalDate: string;
  guestEmail: string;
  acknowledgements: PolicyAck[];
  signaturePng: Uint8Array;
}

export type PolicyParseError = { ok: false; error: string; status: number };
export type PolicyParseOk<T> = { ok: true; value: T; honeypot: boolean };
export type PolicyParseResult<T> = PolicyParseOk<T> | PolicyParseError;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function stripTrailingTitlePeriods(title: string): string {
  return title.replace(/\.+$/g, '').trim();
}

/** Signature-flow title: topic label + heading, without a trailing period. */
export function signatureFlowTitle(title: string, label?: string): string {
  const heading = stripTrailingTitlePeriods(title);
  const topic = stripTrailingTitlePeriods(label || '');
  if (!topic) return heading;
  if (heading.toLowerCase().startsWith(topic.toLowerCase())) return heading;
  return `${topic}: ${heading}`;
}

export function toGuestPolicy(row: ParkPolicy): GuestParkPolicy {
  return {
    id: row.id,
    title: signatureFlowTitle(row.title, PUBLISHED_POLICY_LABELS[row.slug]),
    body: row.body,
    version: row.version,
    sortOrder: row.sort_order,
  };
}

export function sortActivePolicies(rows: ParkPolicy[]): ParkPolicy[] {
  return rows
    .filter((row) => row.active)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
}

export function makePolicyReferenceId(): string {
  return `CRR-P-${randomBytes(3).toString('hex').toUpperCase()}`;
}

export function isPolicyReferenceId(value: string): boolean {
  return /^CRR-P-[0-9A-F]{6}$/.test(value);
}

export function isIsoDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function arrivalDateInRange(value: string, now = new Date()): boolean {
  if (!isIsoDate(value)) return false;
  const arrival = Date.parse(`${value}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const min = today - 60 * 24 * 60 * 60 * 1000;
  const max = today + 400 * 24 * 60 * 60 * 1000;
  return arrival >= min && arrival <= max;
}

export function decodeSignaturePng(raw: unknown): PolicyParseError | { ok: true; bytes: Uint8Array } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { ok: false, error: 'Please sign in the box before submitting.', status: 400 };
  }
  const trimmed = raw.trim();
  const comma = trimmed.indexOf(',');
  const payload =
    trimmed.startsWith('data:') && comma !== -1 ? trimmed.slice(comma + 1) : trimmed;
  if (trimmed.startsWith('data:') && !/^data:image\/png;base64,/i.test(trimmed)) {
    return { ok: false, error: 'The signature must be a PNG image.', status: 415 };
  }
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(Buffer.from(payload, 'base64'));
  } catch {
    return { ok: false, error: 'The signature image could not be read.', status: 400 };
  }
  if (bytes.byteLength < MIN_SIGNATURE_PNG_BYTES) {
    return { ok: false, error: 'Please sign in the box before submitting.', status: 400 };
  }
  if (bytes.byteLength > MAX_SIGNATURE_PNG_BYTES) {
    return { ok: false, error: 'The signature image is too large. Please clear and sign again.', status: 413 };
  }
  if (!isPng(bytes)) {
    return { ok: false, error: 'The signature must be a PNG image.', status: 415 };
  }
  return { ok: true, bytes };
}

export function isPng(bytes: Uint8Array): boolean {
  if (bytes.byteLength < PNG_MAGIC.length) return false;
  return PNG_MAGIC.every((value, index) => bytes[index] === value);
}

export async function signatureHasInk(bytes: Uint8Array): Promise<boolean> {
  try {
    const { data, info } = await sharp(Buffer.from(bytes))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    if (!info.width || !info.height || info.width > 2400 || info.height > 1600) return false;
    let ink = 0;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3] ?? 0;
      if (alpha < 20) continue;
      if ((data[i] ?? 255) < 245 || (data[i + 1] ?? 255) < 245 || (data[i + 2] ?? 255) < 245) {
        ink += 1;
        if (ink >= 12) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function parseAcknowledgements(raw: unknown): PolicyAck[] | null {
  let list: unknown = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || list.length === 0) return null;
  const out: PolicyAck[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    const id = trimStr(rec.id, 40);
    const version = Number(rec.version);
    if (!isUuid(id) || !Number.isInteger(version) || version < 1) return null;
    if (seen.has(id)) return null;
    seen.add(id);
    out.push({ id, version });
  }
  return out;
}

export function captureAgreedPolicies(
  acknowledgements: PolicyAck[],
  activePolicies: ParkPolicy[],
): PolicyParseError | { ok: true; agreed: AgreedPolicy[] } {
  const active = sortActivePolicies(activePolicies);
  if (active.length === 0) {
    return { ok: false, error: 'Park policies are not available right now. Please call the office.', status: 503 };
  }
  if (acknowledgements.length !== active.length) {
    return {
      ok: false,
      error: 'Please read and check every park policy before signing.',
      status: 400,
    };
  }
  const byId = new Map(acknowledgements.map((ack) => [ack.id, ack]));
  const agreed: AgreedPolicy[] = [];
  for (const policy of active) {
    const ack = byId.get(policy.id);
    if (!ack) {
      return {
        ok: false,
        error: 'Please read and check every park policy before signing.',
        status: 400,
      };
    }
    if (ack.version !== policy.version) {
      return {
        ok: false,
        error: 'A park policy was updated. Please reload this page, read the new wording, and sign again.',
        status: 409,
      };
    }
    agreed.push({
      id: policy.id,
      version: policy.version,
      title: signatureFlowTitle(policy.title, PUBLISHED_POLICY_LABELS[policy.slug]),
    });
  }
  return { ok: true, agreed };
}

export function parsePolicySignature(
  raw: Record<string, unknown>,
  now = new Date(),
): PolicyParseResult<ValidPolicySignature> {
  const honeypot = isHoneypotFilled(raw[HONEYPOT_FIELD] ?? raw.honeypot);
  const guestName = trimStr(raw.guestName ?? raw.guest_name, 80);
  const siteNumber = trimStr(raw.siteNumber ?? raw.site_number, 40);
  const arrivalDate = trimStr(raw.arrivalDate ?? raw.arrival_date, 10);
  const guestEmail = trimStr(raw.guestEmail ?? raw.guest_email ?? raw.email, 160);
  const acknowledgements = parseAcknowledgements(raw.acknowledgements ?? raw.policies);
  const signature = decodeSignaturePng(raw.signaturePng ?? raw.signature_png ?? raw.signature);

  if (guestName.length < 2) {
    return { ok: false, error: 'Please enter your name.', status: 400 };
  }
  if (!siteNumber) {
    return { ok: false, error: 'Please enter your site number.', status: 400 };
  }
  if (!arrivalDateInRange(arrivalDate, now)) {
    return { ok: false, error: 'Please enter a valid arrival date.', status: 400 };
  }
  if (guestEmail && !looksLikeEmail(guestEmail)) {
    return { ok: false, error: 'Please enter a valid email, or leave that box empty.', status: 400 };
  }
  if (!acknowledgements) {
    return { ok: false, error: 'Please read and check every park policy before signing.', status: 400 };
  }
  if (!signature.ok) return signature;

  return {
    ok: true,
    honeypot,
    value: {
      guestName,
      siteNumber,
      arrivalDate,
      guestEmail,
      acknowledgements,
      signaturePng: signature.bytes,
    },
  };
}

export function formatPacificTimestamp(when: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).format(when);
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

export function formatPolicySignatureEmail(options: {
  guestName: string;
  siteNumber: string;
  arrivalDate: string;
  guestEmail: string;
  agreed: AgreedPolicy[];
  policies: ParkPolicy[];
  referenceId: string;
  signedAt: Date;
  forGuest: boolean;
}): { subject: string; html: string; text: string } {
  const pacific = formatPacificTimestamp(options.signedAt);
  const utc = options.signedAt.toISOString();
  const subject = options.forGuest
    ? `Your signed park policies · ${options.referenceId}`
    : `Signed park policies · Site ${options.siteNumber} · ${options.referenceId}`;

  const policyBlocks = options.agreed
    .map((item) => {
      const full = options.policies.find((policy) => policy.id === item.id);
      const body = full?.body || '';
      return { ...item, body };
    });

  const htmlPolicies = policyBlocks
    .map(
      (item) => `
      <div style="margin:0 0 14px;padding:12px 14px;border:1px solid #E4DDD0;border-radius:10px;">
        <p style="margin:0 0 6px;font-weight:600;">${escapeHtml(item.title)} <span style="color:#5C6B64;font-weight:400;">(version ${item.version})</span></p>
        <p style="margin:0;white-space:pre-wrap;">${escapeHtml(item.body).replace(/\n/g, '<br>')}</p>
      </div>`,
    )
    .join('');

  const intro = options.forGuest
    ? `Here is a copy of the park policies you signed at ${escapeHtml(PARK_NAME)}.`
    : `A guest signed the park policies in the ${escapeHtml(PARK_NAME)} Guest Portal.`;

  const html = `
    <div style="font-family:Georgia,serif;color:#1A2420;line-height:1.5;">
      <p style="margin:0 0 12px;">${intro}</p>
      <table style="border-collapse:collapse;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;">
        ${row('Reference', options.referenceId)}
        ${row('Name', options.guestName)}
        ${row('Site', options.siteNumber)}
        ${row('Arrival date', options.arrivalDate)}
        ${options.guestEmail ? row('Guest email', options.guestEmail) : ''}
        ${row('Signed (Pacific)', pacific)}
        ${row('Signed (UTC)', utc)}
      </table>
      <p style="margin:16px 0 8px;font-weight:600;">Policies agreed to</p>
      ${htmlPolicies}
      <p style="margin:16px 0 8px;font-weight:600;">Signature</p>
      <p style="margin:0 0 8px;"><img src="cid:guest-signature" alt="Guest signature" width="320" style="max-width:100%;border:1px solid #E4DDD0;background:#fff;"></p>
      <p style="margin:0;color:#5C6B64;font-size:13px;">The signature PNG is also attached.</p>
    </div>
  `.trim();

  const text = [
    options.forGuest
      ? `Here is a copy of the park policies you signed at ${PARK_NAME}.`
      : `A guest signed the park policies in the ${PARK_NAME} Guest Portal.`,
    '',
    `Reference: ${options.referenceId}`,
    `Name: ${options.guestName}`,
    `Site: ${options.siteNumber}`,
    `Arrival date: ${options.arrivalDate}`,
    options.guestEmail ? `Guest email: ${options.guestEmail}` : null,
    `Signed (Pacific): ${pacific}`,
    `Signed (UTC): ${utc}`,
    '',
    'Policies agreed to:',
    ...policyBlocks.flatMap((item) => [
      '',
      `${item.title} (version ${item.version})`,
      item.body,
    ]),
    '',
    'The signature PNG is attached.',
    `Questions? Call ${PHONE_DISPLAY} or email ${OFFICE_EMAIL}.`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  return { subject, html, text };
}

export function policiesUnavailableMessage(): string {
  return `Park policies could not be loaded. Please call ${PHONE_DISPLAY}.`;
}

export function signatureStoreFailedMessage(): string {
  return `We could not save your signature. Please call ${PHONE_DISPLAY}.`;
}

export function byteaLiteral(bytes: Uint8Array): string {
  return `\\x${Buffer.from(bytes).toString('hex')}`;
}
