/**
 * Generate the published-policy snapshot and SQL seed from the /park-policies
 * page source. Wording is parsed from the markup, not retyped.
 *
 *   npx tsx scripts/generate-park-policies-published.ts
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PARK_POLICIES_PAGE_SOURCE,
  parseParkPoliciesPage,
  renderParkPoliciesSeedSql,
} from '../src/lib/park-policies-from-page.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const parsed = parseParkPoliciesPage(readFileSync(resolve(root, PARK_POLICIES_PAGE_SOURCE), 'utf8'));

const publishedTs = `/**
 * Generated from ${PARK_POLICIES_PAGE_SOURCE} by scripts/generate-park-policies-published.ts.
 * Do not edit by hand. Re-run the generator if the published page source changes.
 */

import type { ParkPolicyClarification, PublishedParkPolicy } from './park-policies-from-page';

export const PUBLISHED_PARK_POLICIES: PublishedParkPolicy[] = ${JSON.stringify(parsed.policies, null, 2)};

export const PARK_POLICY_CLARIFICATION: ParkPolicyClarification = ${JSON.stringify(parsed.clarification, null, 2)};

export const PUBLISHED_POLICY_LABELS: Record<string, string> = Object.fromEntries(
  PUBLISHED_PARK_POLICIES.map((policy) => [policy.slug, policy.label]),
);
`;

writeFileSync(resolve(root, 'src/lib/park-policies-published.ts'), publishedTs);

const seedSql = renderParkPoliciesSeedSql(parsed.policies);
const originalPath = resolve(root, 'supabase/migrations/20261230_park_policy_signatures.sql');
const original = readFileSync(originalPath, 'utf8');
const seedStart = original.indexOf('insert into park_policies');
if (seedStart === -1) {
  throw new Error('Could not find the park_policies seed in 20261230_park_policy_signatures.sql');
}
writeFileSync(originalPath, `${original.slice(0, seedStart)}${seedSql}`);

const replacement = `-- ============================================================================
-- 20261231_park_policies_from_published_page.sql
-- ============================================================================
-- Replaces the four PLACEHOLDER park_policies rows with the ten substantive
-- sections published on /park-policies. Wording is generated from
-- ${PARK_POLICIES_PAGE_SOURCE}; do not retype it here.
--
-- Additive data change only. Does not alter or drop tables.
-- "Call the office for clarification" stays a footer note, not a signable row.
-- ============================================================================

delete from park_policies
where slug in ('quiet-hours', 'pets', 'speed-limit', 'check-in-out')
  and (title ilike '%placeholder%' or body ilike '%placeholder%');

${seedSql}`;

writeFileSync(resolve(root, 'supabase/migrations/20261231_park_policies_from_published_page.sql'), replacement);

console.log(`Wrote ${parsed.policies.length} published policies and clarification footer.`);
