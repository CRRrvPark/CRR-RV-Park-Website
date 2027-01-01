/**
 * Sync park_policies from the published /park-policies page source.
 *
 *   npm run policies:import-from-page
 *   npm run policies:import-from-page -- --bootstrap
 *   npm run policies:import-from-page -- --if-configured --bootstrap
 *
 * Full sync (default): upsert each substantive section, bump version when
 * title or body changes, and remove leftover PLACEHOLDER rows.
 *
 * --bootstrap: replace PLACEHOLDER rows and insert missing published slugs
 * only when the table has no published policies yet. Existing non-placeholder
 * wording is left alone so CMS edits survive deploys. Deploy previews skip
 * the import so a preview build cannot write the production policy table.
 *
 * Requires PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
 */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PARK_POLICIES_PAGE_SOURCE,
  PLACEHOLDER_POLICY_SLUGS,
  parseParkPoliciesPage,
} from '../src/lib/park-policies-from-page.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const bootstrap = args.has('--bootstrap');
const ifConfigured = args.has('--if-configured');
const deployContext = process.env.CONTEXT || process.env.NETLIFY_CONTEXT || '';

if (ifConfigured && deployContext && deployContext !== 'production') {
  console.warn(`[park-policies] Skipping import on ${deployContext} deploys.`);
  process.exit(0);
}

loadDotenv(resolve(root, '.env'));

const SUPABASE_URL = process.env.PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_KEY) {
  const message = 'PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set to import park policies.';
  if (ifConfigured) {
    console.warn(`[park-policies] ${message} Skipping import.`);
    process.exit(0);
  }
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

interface PolicyRow {
  id: string;
  slug: string;
  title: string;
  body: string;
  version: number;
  active: boolean;
  sort_order: number;
}

function headers(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SERVICE_KEY!,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function rest(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...headers(), ...(init?.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`${init?.method || 'GET'} ${path} failed (${res.status}): ${text}`);
  }
  return res;
}

function isPlaceholder(row: PolicyRow): boolean {
  return (
    (PLACEHOLDER_POLICY_SLUGS as readonly string[]).includes(row.slug) &&
    (/placeholder/i.test(row.title) || /placeholder/i.test(row.body))
  );
}

async function main(): Promise<void> {
  const parsed = parseParkPoliciesPage(readFileSync(resolve(root, PARK_POLICIES_PAGE_SOURCE), 'utf8'));
  const existingRes = await rest('park_policies?select=id,slug,title,body,version,active,sort_order');
  const existing = (await existingRes.json()) as PolicyRow[];
  const bySlug = new Map(existing.map((row) => [row.slug, row]));

  let removed = 0;
  for (const row of existing) {
    if (!isPlaceholder(row)) continue;
    await rest(`park_policies?id=eq.${row.id}`, { method: 'DELETE' });
    bySlug.delete(row.slug);
    removed += 1;
    console.log(`Removed placeholder ${row.slug}`);
  }

  let inserted = 0;
  let updated = 0;
  let unchanged = 0;

  for (const policy of parsed.policies) {
    const current = bySlug.get(policy.slug);
    if (!current) {
      const hasPublishedRows = existing.some((row) => !isPlaceholder(row));
      if (bootstrap && hasPublishedRows) {
        unchanged += 1;
        console.log(`Skipped new slug ${policy.slug}; existing published policies stay in place.`);
        continue;
      }
      await rest('park_policies', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          slug: policy.slug,
          title: policy.title,
          body: policy.body,
          version: 1,
          active: true,
          sort_order: policy.sortOrder,
        }),
      });
      inserted += 1;
      console.log(`Inserted ${policy.slug}`);
      continue;
    }

    const wordingChanged = current.title !== policy.title || current.body !== policy.body;
    if (bootstrap || !wordingChanged) {
      unchanged += 1;
      continue;
    }

    await rest(`park_policies?id=eq.${current.id}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        title: policy.title,
        body: policy.body,
        version: Number(current.version || 1) + 1,
        active: true,
        sort_order: policy.sortOrder,
        updated_at: new Date().toISOString(),
      }),
    });
    updated += 1;
    console.log(`Updated ${policy.slug} to version ${Number(current.version || 1) + 1}`);
  }

  console.log(
    `Imported ${parsed.policies.length} published sections. inserted=${inserted} updated=${updated} unchanged=${unchanged} placeholdersRemoved=${removed}`,
  );
  console.log(`Clarification footer left unsigned: ${parsed.clarification.title}`);
}

function loadDotenv(path: string): void {
  try {
    const content = readFileSync(path, 'utf8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      val = val.replace(/\s+#.*$/, '').trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch {
    // .env is optional
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(ifConfigured ? 0 : 1);
});
