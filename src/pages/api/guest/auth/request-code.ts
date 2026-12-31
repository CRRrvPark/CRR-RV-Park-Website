/**
 * POST /api/guest/auth/request-code — send a passwordless sign-in code.
 * The response is the same for every valid email. Inputs are not logged.
 */

import type { APIRoute } from 'astro';
import { handleError } from '@lib/api';
import { handleGuestCodeRequest } from '@lib/guest-auth-http';
import { netlifyDeployHint } from '@lib/netlify-blobs-store';

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    return await handleGuestCodeRequest(request, {
      deployHint: netlifyDeployHint(locals, request),
    });
  } catch (err) {
    return handleError(err);
  }
};

export const ALL: APIRoute = async ({ request, locals }) => {
  try {
    return await handleGuestCodeRequest(request, {
      deployHint: netlifyDeployHint(locals, request),
    });
  } catch (err) {
    return handleError(err);
  }
};
