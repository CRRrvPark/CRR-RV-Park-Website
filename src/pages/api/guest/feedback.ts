/**
 * POST /api/guest/feedback — direct office messages from the Guest Portal.
 *
 * Public Google reviews are never collected here. Email is the source of
 * truth; Supabase `guest_feedback` is best-effort.
 */

import type { APIRoute } from 'astro';
import { handleError, json } from '@lib/api';
import {
  clientIp,
  createRateLimiter,
  formRecord,
  formatFeedbackEmail,
  jsonRecord,
  makeReferenceId,
  mailUnavailableMessage,
  parseGuestFeedback,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  replyToFromContact,
} from '@lib/guest-portal';
import { tryInsertGuestFeedback } from '@lib/guest-portal-server';
import {
  MailNotConfiguredError,
  guestOfficeInbox,
  mailFrom,
  sendOfficeEmail,
} from '@lib/send-attachment-email';

export const prerender = false;

const limiter = createRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX);

export const POST: APIRoute = async ({ request }) => {
  try {
    const ip = clientIp(request);
    if (!limiter.allow(`feedback:${ip}`)) {
      return json({ error: 'Please wait a few minutes before sending another message.' }, 429);
    }

    const contentType = request.headers.get('content-type') || '';
    let record: Record<string, unknown> = {};
    if (contentType.includes('multipart/form-data') || contentType.includes('application/x-www-form-urlencoded')) {
      record = formRecord(await request.formData());
    } else {
      try {
        record = jsonRecord(await request.json());
      } catch {
        return json({ error: 'Invalid request body.' }, 400);
      }
    }

    const parsed = parseGuestFeedback(record);
    if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
    if (parsed.honeypot) {
      return json({ ok: true, referenceId: makeReferenceId('feedback') });
    }

    const referenceId = makeReferenceId('feedback');
    const letter = formatFeedbackEmail(parsed.value, referenceId);

    try {
      await sendOfficeEmail({
        to: guestOfficeInbox(),
        from: mailFrom(),
        replyTo: replyToFromContact(parsed.value.contact),
        subject: letter.subject,
        html: letter.html,
        text: letter.text,
      });
    } catch (err) {
      if (err instanceof MailNotConfiguredError) {
        return json({ error: mailUnavailableMessage() }, 503);
      }
      throw err;
    }

    const stored = await tryInsertGuestFeedback(referenceId, parsed.value);
    return json({
      ok: true,
      referenceId,
      stored: stored === 'saved',
    });
  } catch (err) {
    return handleError(err);
  }
};
