/**
 * Admin CRUD for park_policies.
 *   GET  /api/policies
 *   POST /api/policies
 */

import type { APIRoute } from 'astro';
import { json, requireRole, handleError } from '@lib/api';
import { serverClient } from '@lib/supabase';
import { logAudit, requestContext } from '@lib/audit';

export const prerender = false;

const MAX_BODY_BYTES = 64_000;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export const GET: APIRoute = async ({ request }) => {
  try {
    await requireRole(request, 'view_policies');
    const sb = serverClient();
    const { data, error } = await sb
      .from('park_policies')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) return json({ error: error.message }, 500);
    return json({ policies: data ?? [] });
  } catch (err) {
    return handleError(err);
  }
};

export const POST: APIRoute = async ({ request }) => {
  try {
    const user = await requireRole(request, 'manage_policies');
    const len = Number(request.headers.get('content-length') ?? 0);
    if (len > MAX_BODY_BYTES) return json({ error: 'Payload too large' }, 413);

    const body = (await request.json()) as Record<string, unknown>;
    const title = String(body.title || '').trim();
    const text = String(body.body || '').trim();
    const slug = slugify(String(body.slug || title));
    if (!title || !text || !slug) {
      return json({ error: 'title and body are required' }, 400);
    }

    const sb = serverClient();
    const { data, error } = await sb
      .from('park_policies')
      .insert({
        slug,
        title,
        body: text,
        version: 1,
        active: body.active !== false,
        sort_order: Number.isFinite(Number(body.sort_order)) ? Number(body.sort_order) : 100,
      })
      .select('*')
      .single();
    if (error) return json({ error: error.message }, 400);

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'content_edit',
      targetTable: 'park_policies',
      targetId: data.id,
      targetLabel: data.title,
      afterValue: { title: data.title, version: data.version, active: data.active },
      ...requestContext(request),
    });

    return json({ policy: data }, 201);
  } catch (err) {
    return handleError(err);
  }
};
