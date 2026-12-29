/**
 * Shared Guest Portal submit path: parse → dedupe → email → best-effort store.
 * Mailer and dedupe store are injectable so unit tests can prove a double-tap
 * sends only one office email.
 */

import {
  formatFeedbackEmail,
  formatRequestEmail,
  makeReferenceId,
  mailUnavailableMessage,
  parseGuestFeedback,
  parseGuestRequest,
  replyToFromContact,
  type GuestPhoto,
  type ValidGuestFeedback,
  type ValidGuestRequest,
} from './guest-portal';
import {
  claimGuestSubmission,
  completeGuestSubmission,
  feedbackDedupeFingerprint,
  guestDedupeKeys,
  hashGuestContent,
  parseIdempotencyKey,
  releaseGuestSubmission,
  requestDedupeFingerprint,
  type GuestDedupeStore,
} from './guest-portal-dedupe';
import { createBlobsDedupeStore } from './guest-portal-dedupe-store';
import type { DeployHint } from './netlify-blobs-store';
import {
  MailNotConfiguredError,
  guestOfficeInbox,
  mailFrom,
  sendOfficeEmail,
  type OfficeEmail,
} from './send-attachment-email';

type InsertFeedback = typeof import('./guest-portal-server').tryInsertGuestFeedback;
type InsertRequest = typeof import('./guest-portal-server').tryInsertGuestRequest;

export interface GuestSubmitSuccess {
  ok: true;
  referenceId: string;
  stored: boolean;
  duplicate?: boolean;
}

export interface GuestSubmitFailure {
  ok: false;
  error: string;
  status: number;
}

export type GuestSubmitResult = GuestSubmitSuccess | GuestSubmitFailure;

export interface GuestSubmitDeps {
  sendEmail?: (msg: OfficeEmail) => Promise<unknown>;
  insertFeedback?: InsertFeedback;
  insertRequest?: InsertRequest;
  store?: GuestDedupeStore | null;
  deployHint?: DeployHint;
  now?: () => number;
}

function resolveStore(deps: GuestSubmitDeps): GuestDedupeStore | null {
  if (deps.store !== undefined) return deps.store;
  return createBlobsDedupeStore(deps.deployHint);
}

async function withDedupe(options: {
  kind: 'feedback' | 'request';
  record: Record<string, unknown>;
  fingerprint: string;
  store: GuestDedupeStore | null;
  now: () => number;
  send: (referenceId: string) => Promise<GuestSubmitSuccess | GuestSubmitFailure>;
}): Promise<GuestSubmitResult> {
  const idempotencyKey = parseIdempotencyKey(options.record.idempotencyKey ?? options.record.idempotency_key);
  const keys = guestDedupeKeys(options.kind, idempotencyKey, hashGuestContent(options.fingerprint));
  const referenceId = makeReferenceId(options.kind);

  if (!options.store) {
    return options.send(referenceId);
  }

  let claimedKeys = keys;
  try {
    const claim = await claimGuestSubmission({
      store: options.store,
      keys,
      referenceId,
      now: options.now,
    });
    claimedKeys = claim.keys;
    if (claim.duplicate && claim.record) {
      return {
        ok: true,
        referenceId: claim.record.referenceId,
        stored: claim.record.stored,
        duplicate: true,
      };
    }
  } catch (err) {
    console.error('[guest-dedupe] claim failed; sending anyway', err);
    return options.send(referenceId);
  }

  try {
    const result = await options.send(referenceId);
    if (!result.ok) {
      try {
        await releaseGuestSubmission(options.store, claimedKeys);
      } catch (err) {
        console.error('[guest-dedupe] could not release failed claim', err);
      }
      return result;
    }
    try {
      await completeGuestSubmission(
        options.store,
        claimedKeys,
        {
          referenceId: result.referenceId,
          stored: result.stored,
          createdAt: options.now(),
        },
        options.now(),
      );
    } catch (err) {
      console.error('[guest-dedupe] could not record successful send', err);
    }
    return result;
  } catch (err) {
    try {
      await releaseGuestSubmission(options.store, claimedKeys);
    } catch (releaseErr) {
      console.error('[guest-dedupe] could not release failed claim', releaseErr);
    }
    throw err;
  }
}

export async function submitGuestFeedback(
  record: Record<string, unknown>,
  deps: GuestSubmitDeps = {},
): Promise<GuestSubmitResult> {
  const parsed = parseGuestFeedback(record);
  if (!parsed.ok) return { ok: false, error: parsed.error, status: parsed.status };
  if (parsed.honeypot) {
    return { ok: true, referenceId: makeReferenceId('feedback'), stored: false };
  }

  const sendEmail = deps.sendEmail ?? sendOfficeEmail;
  const insertFeedback =
    deps.insertFeedback ??
    (async (referenceId, value) => {
      const { tryInsertGuestFeedback } = await import('./guest-portal-server');
      return tryInsertGuestFeedback(referenceId, value);
    });
  const now = deps.now ?? Date.now;

  return withDedupe({
    kind: 'feedback',
    record,
    fingerprint: feedbackDedupeFingerprint(parsed.value),
    store: resolveStore(deps),
    now,
    send: (referenceId) => sendFeedback(parsed.value, referenceId, sendEmail, insertFeedback),
  });
}

export async function submitGuestRequest(
  record: Record<string, unknown>,
  photo: GuestPhoto | null,
  deps: GuestSubmitDeps = {},
): Promise<GuestSubmitResult> {
  const parsed = parseGuestRequest(record);
  if (!parsed.ok) return { ok: false, error: parsed.error, status: parsed.status };
  if (parsed.honeypot) {
    return { ok: true, referenceId: makeReferenceId('request'), stored: false };
  }

  const sendEmail = deps.sendEmail ?? sendOfficeEmail;
  const insertRequest =
    deps.insertRequest ??
    (async (referenceId, value, hasPhoto) => {
      const { tryInsertGuestRequest } = await import('./guest-portal-server');
      return tryInsertGuestRequest(referenceId, value, hasPhoto);
    });
  const now = deps.now ?? Date.now;

  return withDedupe({
    kind: 'request',
    record,
    fingerprint: requestDedupeFingerprint(parsed.value),
    store: resolveStore(deps),
    now,
    send: (referenceId) => sendRequest(parsed.value, referenceId, photo, sendEmail, insertRequest),
  });
}

async function sendFeedback(
  value: ValidGuestFeedback,
  referenceId: string,
  sendEmail: (msg: OfficeEmail) => Promise<unknown>,
  insertFeedback: InsertFeedback,
): Promise<GuestSubmitSuccess | GuestSubmitFailure> {
  const letter = formatFeedbackEmail(value, referenceId);
  try {
    await sendEmail({
      to: guestOfficeInbox(),
      from: mailFrom(),
      replyTo: replyToFromContact(value.contact),
      subject: letter.subject,
      html: letter.html,
      text: letter.text,
    });
  } catch (err) {
    if (err instanceof MailNotConfiguredError) {
      return { ok: false, error: mailUnavailableMessage(), status: 503 };
    }
    throw err;
  }
  const stored = await insertFeedback(referenceId, value);
  return { ok: true, referenceId, stored: stored === 'saved' };
}

async function sendRequest(
  value: ValidGuestRequest,
  referenceId: string,
  photo: GuestPhoto | null,
  sendEmail: (msg: OfficeEmail) => Promise<unknown>,
  insertRequest: InsertRequest,
): Promise<GuestSubmitSuccess | GuestSubmitFailure> {
  const letter = formatRequestEmail(value, referenceId, Boolean(photo));
  try {
    await sendEmail({
      to: guestOfficeInbox(),
      from: mailFrom(),
      replyTo: replyToFromContact(value.contact),
      subject: letter.subject,
      html: letter.html,
      text: letter.text,
      attachments: photo
        ? [{ filename: photo.filename, content: photo.bytes, contentType: photo.mime }]
        : undefined,
    });
  } catch (err) {
    if (err instanceof MailNotConfiguredError) {
      return { ok: false, error: mailUnavailableMessage(), status: 503 };
    }
    throw err;
  }
  const stored = await insertRequest(referenceId, value, Boolean(photo));
  return { ok: true, referenceId, stored: stored === 'saved' };
}
