/**
 * TEMPORARY one-shot preview seed for PR #22.
 * Upserts the second fake multi-stay guest only. No DDL.
 * Refuses production. Delete this route before merge.
 *
 * POST { action: "status" | "seed" }
 */

import type { APIRoute } from 'astro';
import { handleError, json, UnauthenticatedError } from '@lib/api';
import { tokensMatch } from '@lib/guest-reservations';
import {
  listFakeReservationIds,
  seedFakeMultiStayGuest,
} from '@lib/guest-reservations-staging-seed';
import { productionHost } from '@lib/netlify-blobs-store';

export const prerender = false;

/** Preview-only token. Removed with this route. */
const PREVIEW_ONESHOT_TOKEN = 'a52d9380c96cbc8a12efab943c84d48577750a27620fa704';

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

function requireStagingAuth(request: Request): void {
  if (isProductionRequest(request)) {
    throw new UnauthenticatedError('Staging seed is disabled on production.');
  }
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
    requireStagingAuth(request);
    const action = request.method === 'GET' ? 'status' : await readAction(request);
    if (action === 'status') {
      return json({ ok: true, fakeIds: await listFakeReservationIds() });
    }
    if (action === 'seed') {
      const result = await seedFakeMultiStayGuest();
      return json({ ok: true, ...result });
    }
    return json({ error: 'Unknown action.' }, 400);
  } catch (err) {
    return handleError(err);
  }
}

export const GET: APIRoute = ({ request }) => handle(request);
export const POST: APIRoute = ({ request }) => handle(request);
