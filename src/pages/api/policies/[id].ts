/**
 * PATCH /api/policies/[id] — update a park policy.
 * Title or body changes bump `version` so later signatures capture the new wording.
 */

import type { APIRoute } from 'astro';
import { json, requireRole, handleError } from '@lib/api';
import { serverClient } from '@lib/supabase';
import { logAudit, requestContext } from '@lib/audit';

export const prerender = false;

const MAX_BODY_BYTES = 64_000;

export const PATCH: APIRoute = async ({ request, params }) => {
  try {
    const user = await requireRole(request, 'manage_policies');
    const len = Number(request.headers.get('content-length') ?? 0);
    if (len > MAX_BODY_BYTES) return json({ error: 'Payload too large' }, 413);

    const id = String(params.id || '');
    const body = (await request.json()) as Record<string, unknown>;
    const sb = serverClient();
    const { data: before, error: loadError } = await sb
      .from('park_policies')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (loadError) return json({ error: loadError.message }, 500);
    if (!before) return json({ error: 'not found' }, 404);

    const nextTitle = body.title != null ? String(body.title).trim() : before.title;
    const nextBody = body.body != null ? String(body.body).trim() : before.body;
    if (!nextTitle || !nextBody) {
      return json({ error: 'title and body cannot be empty' }, 400);
    }

    const wordingChanged = nextTitle !== before.title || nextBody !== before.body;
    const patch: Record<string, unknown> = {
      title: nextTitle,
      body: nextBody,
      updated_at: new Date().toISOString(),
    };
    if (typeof body.active === 'boolean') patch.active = body.active;
    if (body.sort_order != null && Number.isFinite(Number(body.sort_order))) {
      patch.sort_order = Number(body.sort_order);
    }
    if (wordingChanged) patch.version = Number(before.version || 1) + 1;

    const { data, error } = await sb
      .from('park_policies')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    if (error) return json({ error: error.message }, 400);

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: 'content_edit',
      targetTable: 'park_policies',
      targetId: id,
      targetLabel: data.title,
      beforeValue: { title: before.title, version: before.version, active: before.active },
      afterValue: { title: data.title, version: data.version, active: data.active },
      ...requestContext(request),
    });

    return json({ policy: data });
  } catch (err) {
    return handleError(err);
  }
};
