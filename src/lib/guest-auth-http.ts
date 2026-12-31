/**
 * HTTP handlers for guest passwordless sign-in and My stays.
 * Never logs emails, codes, or tokens.
 */

import { clientIp, jsonRecord } from './guest-portal';
import {
  allowGuestCodeRequest,
  GUEST_AUTH_MAX_BODY_BYTES,
  GUEST_CODE_SENT_MESSAGE,
  guestMagicLinkRedirect,
  parseGuestEmail,
  publicStaysForVerifiedEmail,
  verifiedGuestEmail,
  type GuestAuthUser,
} from './guest-auth';
import { guestSigninEnabled } from './guest-auth-public';
import {
  createMemoryLookupRateStore,
  type GuestReservationRow,
  type LookupRateStore,
} from './guest-reservations';
import type { DeployHint } from './netlify-blobs-store';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

const memoryLimiter = createMemoryLookupRateStore();

async function readLimitedJson(request: Request): Promise<
  { ok: true; value: Record<string, unknown> } | { ok: false; status: number; error: string }
> {
  const declared = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(declared) && declared > GUEST_AUTH_MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Request is too large.' };
  }
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength > GUEST_AUTH_MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Request is too large.' };
  }
  if (buf.byteLength === 0) {
    return { ok: false, status: 400, error: 'Invalid request body.' };
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(buf));
    return { ok: true, value: jsonRecord(parsed) };
  } catch {
    return { ok: false, status: 400, error: 'Invalid request body.' };
  }
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export async function handleGuestCodeRequest(
  request: Request,
  options: {
    deployHint?: DeployHint;
    memory?: LookupRateStore;
    blobs?: LookupRateStore | null;
    sendCode?: (email: string, emailRedirectTo: string) => Promise<void>;
    signinEnabled?: boolean;
  } = {},
): Promise<Response> {
  if (!(options.signinEnabled ?? guestSigninEnabled())) {
    return json({ error: 'Not found.' }, 404);
  }
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const body = await readLimitedJson(request);
  if (!body.ok) return json({ error: body.error }, body.status);

  const parsed = parseGuestEmail(body.value.email);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const ip = clientIp(request);
  let blobs = options.blobs;
  if (blobs === undefined) {
    const store = await import('./guest-auth-store');
    blobs = store.createBlobsGuestAuthRateStore(options.deployHint ?? {});
  }
  const allowed = await allowGuestCodeRequest({
    ip,
    email: parsed.email,
    memory: options.memory ?? memoryLimiter,
    blobs,
  });
  if (!allowed) {
    return json({ error: 'Please wait a few minutes before requesting another code.' }, 429);
  }

  const send = options.sendCode ?? (await import('./guest-auth-store')).sendGuestSignInCode;
  try {
    await send(parsed.email, guestMagicLinkRedirect(request));
  } catch {
    console.info('[guest-auth] sign-in send failed');
  }

  console.info('[guest-auth] sign-in requested');
  return json({ ok: true, message: GUEST_CODE_SENT_MESSAGE }, 200);
}

export async function handleGuestStays(
  request: Request,
  options: {
    getUser?: (token: string) => Promise<GuestAuthUser | null>;
    findStays?: (emailNormalized: string) => Promise<GuestReservationRow[]>;
  } = {},
): Promise<Response> {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405);
  }

  const token = bearerToken(request);
  if (!token) return json({ error: 'Please sign in to see your stays.' }, 401);

  const getUser = options.getUser ?? (await import('./guest-auth-store')).getGuestUserFromJwt;
  const user = await getUser(token);
  const email = verifiedGuestEmail(user);
  if (!email) return json({ error: 'Please sign in to see your stays.' }, 401);

  const finder = options.findStays ?? (await import('./guest-auth-store')).findStaysByEmail;
  const rows = await finder(email);
  const reservations = publicStaysForVerifiedEmail(rows, email);
  console.info('[guest-auth] stays lookup');
  return json({ ok: true, reservations }, 200);
}
