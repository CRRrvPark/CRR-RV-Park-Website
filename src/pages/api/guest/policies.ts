/**
 * GET /api/guest/policies — active park policies for the Guest Portal.
 * Loaded from Supabase at request time so CMS edits appear without a deploy.
 */

import type { APIRoute } from 'astro';
import { handleError, json } from '@lib/api';
import { clientIp, createRateLimiter } from '@lib/guest-portal';
import {
  POLICY_GET_RATE_MAX,
  POLICY_GET_RATE_WINDOW_MS,
  policiesUnavailableMessage,
  sortActivePolicies,
  toGuestPolicy,
} from '@lib/park-policies';
import { loadParkPolicies } from '@lib/park-policies-server';

export const prerender = false;

const limiter = createRateLimiter(POLICY_GET_RATE_WINDOW_MS, POLICY_GET_RATE_MAX);

export const GET: APIRoute = async ({ request }) => {
  try {
    const ip = clientIp(request);
    if (!limiter.allow(`policies:${ip}`)) {
      return json({ error: 'Please wait a moment before reloading park policies.' }, 429);
    }
    const loaded = await loadParkPolicies({ activeOnly: true });
    if (!loaded.ok) {
      console.error('[park-policies] GET /api/guest/policies unavailable:', loaded.error);
      return json({ error: policiesUnavailableMessage() }, 503);
    }
    return json({
      policies: sortActivePolicies(loaded.policies).map(toGuestPolicy),
    });
  } catch (err) {
    return handleError(err);
  }
};
