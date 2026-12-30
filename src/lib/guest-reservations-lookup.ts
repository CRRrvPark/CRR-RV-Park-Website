/**
 * HTTP handler for POST /api/guest/reservation-lookup.
 * Never logs lookup inputs. Misses share one generic body.
 */

import { clientIp, jsonRecord } from './guest-portal';
import { verifiedGuestEmail, type GuestAuthUser } from './guest-auth';
import {
  allowLookupAttempt,
  createMemoryLookupRateStore,
  LOOKUP_MAX_BODY_BYTES,
  LOOKUP_NOT_FOUND,
  matchReservations,
  padLookupTiming,
  parseLookupInput,
  toPublicReservation,
  type GuestReservationRow,
  type LookupQuery,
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

function bearerToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

const memoryLimiter = createMemoryLookupRateStore();

async function readLimitedJson(request: Request): Promise<
  { ok: true; value: Record<string, unknown> } | { ok: false; status: number; error: string }
> {
  const declared = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(declared) && declared > LOOKUP_MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'Request is too large.' };
  }
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength > LOOKUP_MAX_BODY_BYTES) {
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

export async function handleReservationLookup(
  request: Request,
  options: {
    deployHint?: DeployHint;
    memory?: LookupRateStore;
    blobs?: LookupRateStore | null;
    findCandidates?: (query: LookupQuery) => Promise<GuestReservationRow[]>;
    getUser?: (token: string) => Promise<GuestAuthUser | null>;
  } = {},
): Promise<Response> {
  const started = Date.now();
  const finish = async (body: unknown, status: number) => {
    await padLookupTiming(started);
    return json(body, status);
  };

  if (request.method !== 'POST') {
    return finish({ error: LOOKUP_NOT_FOUND }, 405);
  }

  const ip = clientIp(request);
  let blobs = options.blobs;
  if (blobs === undefined) {
    const store = await import('./guest-reservations-store');
    blobs = store.createBlobsLookupRateStore(options.deployHint ?? {});
  }
  const allowed = await allowLookupAttempt({
    ip,
    memory: options.memory ?? memoryLimiter,
    blobs,
  });
  if (!allowed) {
    return finish({ error: 'Please wait a few minutes before trying again.' }, 429);
  }

  const body = await readLimitedJson(request);
  if (!body.ok) return finish({ error: body.error }, body.status);

  const parsed = parseLookupInput(body.value);
  if (!parsed.ok) return finish({ error: parsed.error }, parsed.status);

  const token = bearerToken(request);
  if (!token) {
    return finish({ error: 'Please sign in to look up a reservation.' }, 401);
  }
  const getUser = options.getUser ?? (await import('./guest-auth-store')).getGuestUserFromJwt;
  const email = verifiedGuestEmail(await getUser(token));
  if (!email) {
    return finish({ error: 'Please sign in to look up a reservation.' }, 401);
  }
  if (parsed.value.emailNormalized && parsed.value.emailNormalized !== email) {
    console.info('[guest-reservation-lookup] miss');
    return finish({ error: LOOKUP_NOT_FOUND }, 404);
  }

  const finder = options.findCandidates ?? (await import('./guest-reservations-store')).findLookupCandidates;
  const candidates = await finder(parsed.value);
  const matches = matchReservations(candidates, parsed.value, undefined, email);
  if (matches.length === 0) {
    console.info('[guest-reservation-lookup] miss');
    return finish({ error: LOOKUP_NOT_FOUND }, 404);
  }

  console.info('[guest-reservation-lookup] hit');
  return finish({ ok: true, reservations: matches.map(toPublicReservation) }, 200);
}
