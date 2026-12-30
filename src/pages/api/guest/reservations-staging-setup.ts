/**
 * TEMPORARY one-shot staging setup for PR #22 deploy preview.
 * Admin session, import token, cron secret, or preview one-shot token required.
 * Refuses production. Delete this route before merge.
 *
 * POST { action: "status" | "migrate" | "seed" | "purge" }
 */

import type { APIRoute } from 'astro';
import { handleError, json, requireRole, UnauthenticatedError } from '@lib/api';
import { verifyRequestUser } from '@lib/auth';
import { hashLookupIp, tokensMatch } from '@lib/guest-reservations';
import { clientIp } from '@lib/guest-portal';
import {
  applyGuestReservationsMigrationOnce,
  runStagingPurge,
  seedFakeGuestReservations,
  stagingStatus,
} from '@lib/guest-reservations-staging';

import { netlifyDeployHint, openSiteBlobsStore, productionHost } from '@lib/netlify-blobs-store';
import { lookupRateScopedKey } from '@lib/guest-reservations-store';

export const prerender = false;

/** Preview-only token. Removed with this route. */
const PREVIEW_ONESHOT_TOKEN = '4019024acf9f14fa7eb1d7d385a338673da318d7a94636b7';

function runtimeEnv(name: string): string {
  const fromProcess = typeof process !== 'undefined' ? process.env[name] : undefined;
  const fromMeta = (import.meta.env as Record<string, string | undefined>)[name];
  return (fromProcess || fromMeta || '').trim();
}

function isProductionRequest(request: Request): boolean {
  const host = new URL(request.url).hostname;
  if (productionHost(host)) return true;
  const context = runtimeEnv('CONTEXT') || runtimeEnv('DEPLOY_CONTEXT') || runtimeEnv('NETLIFY_CONTEXT');
  return context === 'production';
}

async function requireStagingAuth(request: Request): Promise<void> {
  if (isProductionRequest(request)) {
    throw new UnauthenticatedError('Staging setup is disabled on production.');
  }

  const user = await verifyRequestUser(request);
  if (user) {
    await requireRole(request, 'import_guest_reservations');
    return;
  }

  const cron = runtimeEnv('SCHEDULED_FN_SECRET');
  const cronHeader = request.headers.get('x-cron-secret') || '';
  if (cron && cronHeader && tokensMatch(cronHeader, cron)) return;

  const importToken = runtimeEnv('GUEST_RESERVATIONS_IMPORT_TOKEN');
  const auth = request.headers.get('authorization') || '';
  const bearer = auth.match(/^Bearer\s+(\S+)$/i);
  if (importToken && bearer && tokensMatch(bearer[1], importToken)) return;

  const oneshot = request.headers.get('x-guest-reservations-oneshot') || '';
  if (oneshot && tokensMatch(oneshot, PREVIEW_ONESHOT_TOKEN)) return;

  throw new UnauthenticatedError();
}

async function readAction(request: Request): Promise<string> {
  const text = await request.text();
  if (!text.trim()) return 'status';
  try {
    const parsed = JSON.parse(text) as { action?: unknown };
    return typeof parsed.action === 'string' ? parsed.action : 'status';
  } catch {
    return '';
  }
}

async function handle(request: Request): Promise<Response> {
  try {
    await requireStagingAuth(request);
    const action = request.method === 'GET' ? 'status' : await readAction(request);

    if (action === 'status') {
      return json({ ok: true, ...(await stagingStatus()) });
    }
    if (action === 'migrate') {
      const result = await applyGuestReservationsMigrationOnce();
      return json({ ok: true, ...result, ...(await stagingStatus()) });
    }
    if (action === 'seed') {
      const status = await stagingStatus();
      if (!status.tableExists) {
        return json({ error: 'guest_reservations is not installed yet.' }, 409);
      }
      const seeded = await seedFakeGuestReservations();
      return json({ ok: true, ...seeded, ...(await stagingStatus()) });
    }
    if (action === 'purge') {
      const purged = await runStagingPurge();
      return json({ ok: true, ...purged });
    }
    if (action === 'ip-check') {
      const ip = clientIp(request);
      return json({
        ok: true,
        ip,
        hash: hashLookupIp(ip),
        nf: request.headers.get('x-nf-client-connection-ip'),
        forwarded: request.headers.get('x-forwarded-for'),
        real: request.headers.get('x-real-ip'),
      });
    }
    if (action === 'list-rate-keys') {
      const store = openSiteBlobsStore('guest-reservation-lookup');
      if (!store) return json({ ok: false, error: 'blobs store unavailable' }, 500);
      const listed = await store.list();
      const keys = (listed.blobs ?? []).map((blob) => blob.key).slice(0, 80);
      return json({
        ok: true,
        count: listed.blobs?.length ?? 0,
        keys,
        hint: netlifyDeployHint(undefined, request),
      });
    }
    if (action === 'blobs-check') {
      const store = openSiteBlobsStore('guest-reservation-lookup');
      if (!store) return json({ ok: false, error: 'blobs store unavailable' }, 500);
      const hint = netlifyDeployHint(undefined, request);
      const key = lookupRateScopedKey(`staging-check-${Date.now()}`, hint);
      const first = await store.setJSON(key, { n: 1 }, { onlyIfNew: true });
      const second = await store.setJSON(key, { n: 2 }, { onlyIfNew: true });
      const stored = await store.get(key, { type: 'json' });
      await store.delete(key);
      return json({
        ok: true,
        hint,
        first,
        second,
        stored,
        envDeployId: runtimeEnv('DEPLOY_ID') || null,
        context: runtimeEnv('CONTEXT') || runtimeEnv('DEPLOY_CONTEXT') || null,
      });
    }
    return json({ error: 'Unknown action.' }, 400);
  } catch (err) {
    return handleError(err);
  }
}

export const GET: APIRoute = async ({ request }) => handle(request);
export const POST: APIRoute = async ({ request }) => handle(request);
