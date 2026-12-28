/**
 * POST /api/guest/request — maintenance / issue reports from the Guest Portal.
 *
 * Email to the office is the source of truth. A best-effort insert into
 * `guest_requests` runs when Supabase is configured and the table exists.
 */

import type { APIRoute } from 'astro';
import { handleError, json } from '@lib/api';
import {
  clientIp,
  createRateLimiter,
  formRecord,
  formatRequestEmail,
  jsonRecord,
  makeReferenceId,
  mailUnavailableMessage,
  parseGuestRequest,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
  replyToFromContact,
} from '@lib/guest-portal';
import { readGuestPhoto, tryInsertGuestRequest } from '@lib/guest-portal-server';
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
    if (!limiter.allow(`request:${ip}`)) {
      return json({ error: 'Please wait a few minutes before sending another request.' }, 429);
    }

    const contentType = request.headers.get('content-type') || '';
    let record: Record<string, unknown> = {};
    let photo = null;
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      record = formRecord(form);
      try {
        photo = await readGuestPhoto(form);
      } catch (err) {
        const status = (err as { status?: number }).status || 400;
        const message = err instanceof Error ? err.message : 'Could not read the photo.';
        return json({ error: message }, status);
      }
    } else {
      try {
        record = jsonRecord(await request.json());
      } catch {
        return json({ error: 'Invalid request body.' }, 400);
      }
    }

    const parsed = parseGuestRequest(record);
    if (!parsed.ok) return json({ error: parsed.error }, parsed.status);
    if (parsed.honeypot) {
      return json({ ok: true, referenceId: makeReferenceId('request') });
    }

    const referenceId = makeReferenceId('request');
    const letter = formatRequestEmail(parsed.value, referenceId, Boolean(photo));

    try {
      await sendOfficeEmail({
        to: guestOfficeInbox(),
        from: mailFrom(),
        replyTo: replyToFromContact(parsed.value.contact),
        subject: letter.subject,
        html: letter.html,
        text: letter.text,
        attachments: photo
          ? [{ filename: photo.filename, content: photo.bytes, contentType: photo.mime }]
          : undefined,
      });
    } catch (err) {
      if (err instanceof MailNotConfiguredError) {
        return json({ error: mailUnavailableMessage() }, 503);
      }
      throw err;
    }

    const stored = await tryInsertGuestRequest(referenceId, parsed.value, Boolean(photo));
    return json({
      ok: true,
      referenceId,
      stored: stored === 'saved',
    });
  } catch (err) {
    return handleError(err);
  }
};
