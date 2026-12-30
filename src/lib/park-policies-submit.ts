/**
 * Guest policy signature submit path: parse → version capture → save → email.
 * Storage is required. Email is best-effort: a mail failure still leaves the
 * signed record in place.
 */

import {
  captureAgreedPolicies,
  formatPolicySignatureEmail,
  makePolicyReferenceId,
  parsePolicySignature,
  policiesUnavailableMessage,
  signatureStoreFailedMessage,
  type AgreedPolicy,
  type ParkPolicy,
  type ValidPolicySignature,
} from './park-policies';
import {
  guestOfficeInbox,
  mailFrom,
  sendOfficeEmail,
  type OfficeEmail,
} from './send-attachment-email';

export interface PolicySignSuccess {
  ok: true;
  referenceId: string;
  stored: boolean;
  emailedOffice: boolean;
  emailedGuest: boolean;
}

export interface PolicySignFailure {
  ok: false;
  error: string;
  status: number;
}

export type PolicySignResult = PolicySignSuccess | PolicySignFailure;

export interface PolicySignDeps {
  loadPolicies?: () => Promise<ParkPolicy[] | null>;
  insertSignature?: (options: {
    referenceId: string;
    value: ValidPolicySignature;
    agreed: AgreedPolicy[];
    signedAt: Date;
  }) => Promise<'saved' | 'failed'>;
  markEmail?: (options: {
    referenceId: string;
    emailedOffice: boolean;
    emailedGuest: boolean;
  }) => Promise<void>;
  signatureHasInk?: (bytes: Uint8Array) => Promise<boolean>;
  sendEmail?: (msg: OfficeEmail) => Promise<unknown>;
  now?: () => Date;
}

export async function submitPolicySignature(
  record: Record<string, unknown>,
  deps: PolicySignDeps = {},
): Promise<PolicySignResult> {
  const now = deps.now ?? (() => new Date());
  const parsed = parsePolicySignature(record, now());
  if (!parsed.ok) return { ok: false, error: parsed.error, status: parsed.status };
  if (parsed.honeypot) {
    return {
      ok: true,
      referenceId: makePolicyReferenceId(),
      stored: false,
      emailedOffice: false,
      emailedGuest: false,
    };
  }

  const inkCheck = deps.signatureHasInk ?? (async (bytes) => {
    const { signatureHasInk } = await import('./park-policies');
    return signatureHasInk(bytes);
  });
  if (!(await inkCheck(parsed.value.signaturePng))) {
    return { ok: false, error: 'Please sign in the box before submitting.', status: 400 };
  }

  const loadPolicies =
    deps.loadPolicies ??
    (async () => {
      const { loadParkPolicies } = await import('./park-policies-server');
      const loaded = await loadParkPolicies({ activeOnly: true });
      return loaded.ok ? loaded.policies : null;
    });
  const policies = await loadPolicies();
  if (!policies) {
    return { ok: false, error: policiesUnavailableMessage(), status: 503 };
  }

  const captured = captureAgreedPolicies(parsed.value.acknowledgements, policies);
  if (!captured.ok) return captured;

  const insertSignature =
    deps.insertSignature ??
    (async (options) => {
      const { insertPolicySignature } = await import('./park-policies-server');
      return insertPolicySignature(options);
    });

  const signedAt = now();
  const referenceId = makePolicyReferenceId();
  const stored = await insertSignature({
    referenceId,
    value: parsed.value,
    agreed: captured.agreed,
    signedAt,
  });
  if (stored !== 'saved') {
    return { ok: false, error: signatureStoreFailedMessage(), status: 503 };
  }

  const sendEmail = deps.sendEmail ?? sendOfficeEmail;
  const officeLetter = formatPolicySignatureEmail({
    guestName: parsed.value.guestName,
    siteNumber: parsed.value.siteNumber,
    arrivalDate: parsed.value.arrivalDate,
    guestEmail: parsed.value.guestEmail,
    agreed: captured.agreed,
    policies,
    referenceId,
    signedAt,
    forGuest: false,
  });
  const attachment = {
    filename: `${referenceId}-signature.png`,
    content: parsed.value.signaturePng,
    contentType: 'image/png',
    contentId: 'guest-signature',
  };

  let emailedOffice = false;
  let emailedGuest = false;
  try {
    await sendEmail({
      to: guestOfficeInbox(),
      from: mailFrom(),
      replyTo: parsed.value.guestEmail || undefined,
      subject: officeLetter.subject,
      html: officeLetter.html,
      text: officeLetter.text,
      attachments: [attachment],
    });
    emailedOffice = true;
  } catch (err) {
    console.error('[park-policies] office email failed; signature already saved', err);
  }

  if (parsed.value.guestEmail) {
    const guestLetter = formatPolicySignatureEmail({
      guestName: parsed.value.guestName,
      siteNumber: parsed.value.siteNumber,
      arrivalDate: parsed.value.arrivalDate,
      guestEmail: parsed.value.guestEmail,
      agreed: captured.agreed,
      policies,
      referenceId,
      signedAt,
      forGuest: true,
    });
    try {
      await sendEmail({
        to: parsed.value.guestEmail,
        from: mailFrom(),
        subject: guestLetter.subject,
        html: guestLetter.html,
        text: guestLetter.text,
        attachments: [attachment],
      });
      emailedGuest = true;
    } catch (err) {
      console.error('[park-policies] guest email failed; signature already saved', err);
    }
  }

  const markEmail =
    deps.markEmail ??
    (async (options) => {
      const { markPolicySignatureEmail } = await import('./park-policies-server');
      return markPolicySignatureEmail(options);
    });
  try {
    await markEmail({ referenceId, emailedOffice, emailedGuest });
  } catch (err) {
    console.error('[park-policies] could not record email flags', err);
  }

  return { ok: true, referenceId, stored: true, emailedOffice, emailedGuest };
}

export async function handlePolicySignPayload(options: {
  contentType: string;
  contentLength: number;
  readJson: () => Promise<unknown>;
  readForm: () => Promise<Record<string, unknown>>;
  deps?: PolicySignDeps;
}): Promise<PolicySignResult> {
  if (options.contentLength > 350_000) {
    return { ok: false, error: 'That submission is too large.', status: 413 };
  }
  let record: Record<string, unknown> = {};
  try {
    if (
      options.contentType.includes('multipart/form-data') ||
      options.contentType.includes('application/x-www-form-urlencoded')
    ) {
      record = await options.readForm();
    } else {
      const body = await options.readJson();
      record = body && typeof body === 'object' && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : {};
    }
  } catch {
    return { ok: false, error: 'Invalid request body.', status: 400 };
  }
  return submitPolicySignature(record, options.deps);
}
