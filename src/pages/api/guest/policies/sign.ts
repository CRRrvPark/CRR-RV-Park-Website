/**
 * POST /api/guest/policies/sign — record a guest's signed park policies.
 *
 * The signature PNG, agreed policy ids + versions, and UTC timestamp are
 * stored server-side. IP is used only for rate limiting and is not saved.
 */

import type { APIRoute } from 'astro';
import { handleError, json } from '@lib/api';
import {
  clientIp,
  createRateLimiter,
  formRecord,
} from '@lib/guest-portal';
import {
  MAX_SIGN_BODY_BYTES,
  POLICY_SIGN_RATE_MAX,
  POLICY_SIGN_RATE_WINDOW_MS,
} from '@lib/park-policies';
import { handlePolicySignPayload } from '@lib/park-policies-submit';

export const prerender = false;

const limiter = createRateLimiter(POLICY_SIGN_RATE_WINDOW_MS, POLICY_SIGN_RATE_MAX);

export const POST: APIRoute = async ({ request }) => {
  try {
    const ip = clientIp(request);
    if (!limiter.allow(`policy-sign:${ip}`)) {
      return json({ error: 'Please wait a few minutes before signing again.' }, 429);
    }

    const declared = Number(request.headers.get('content-length') || '0');
    if (Number.isFinite(declared) && declared > MAX_SIGN_BODY_BYTES) {
      return json({ error: 'That submission is too large.' }, 413);
    }

    // Measure the real body. A missing or zero Content-Length must not skip
    // the size check, or a large signature payload can still be parsed.
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength > MAX_SIGN_BODY_BYTES) {
      return json({ error: 'That submission is too large.' }, 413);
    }

    const contentType = request.headers.get('content-type') || '';
    const result = await handlePolicySignPayload({
      contentType,
      contentLength: bytes.byteLength,
      readJson: async () => JSON.parse(new TextDecoder().decode(bytes)),
      readForm: async () => {
        const replay = new Request('https://local.invalid/api/guest/policies/sign', {
          method: 'POST',
          headers: { 'content-type': contentType },
          body: bytes,
        });
        return formRecord(await replay.formData());
      },
    });
    if (!result.ok) return json({ error: result.error }, result.status);
    return json({
      ok: true,
      referenceId: result.referenceId,
      stored: result.stored,
      emailedOffice: result.emailedOffice,
      emailedGuest: result.emailedGuest,
    });
  } catch (err) {
    return handleError(err);
  }
};
