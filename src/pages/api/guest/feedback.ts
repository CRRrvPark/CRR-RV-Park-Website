/**
 * POST /api/guest/feedback — direct office messages from the Guest Portal.
 *
 * Public Google reviews are never collected here. Email is the source of
 * truth; Supabase `guest_feedback` is best-effort. Duplicate taps reuse the
 * original reference and do not send a second office email.
 */

import type { APIRoute } from 'astro';
import { handleError, json } from '@lib/api';
import {
  clientIp,
  createRateLimiter,
  formRecord,
  jsonRecord,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_MS,
} from '@lib/guest-portal';
import { submitGuestFeedback } from '@lib/guest-portal-submit';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

const limiter = createRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX);

export const POST: APIRoute = async ({ request, locals }) => {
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

    const result = await submitGuestFeedback(record, {
      deployHint: netlifyDeployHint(locals, request),
    });
    if (!result.ok) return json({ error: result.error }, result.status);
    return json({
      ok: true,
      referenceId: result.referenceId,
      stored: result.stored,
    });
  } catch (err) {
    return handleError(err);
  }
};
