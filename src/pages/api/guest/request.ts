/**
 * POST /api/guest/request — maintenance / issue reports from the Guest Portal.
 *
 * Email to the office is the source of truth. A best-effort insert into
 * `guest_requests` runs when Supabase is configured and the table exists.
 * Duplicate taps reuse the original reference and do not send a second email.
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
import { readGuestPhoto } from '@lib/guest-portal-server';
import { submitGuestRequest } from '@lib/guest-portal-submit';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

const limiter = createRateLimiter(RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX);

export const POST: APIRoute = async ({ request, locals }) => {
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

    const result = await submitGuestRequest(record, photo, {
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
