/**
 * Extract published park-policy sections from the /park-policies page source.
 * Wording is copied from the markup; tags and entities are decoded, not rewritten.
 */

export const PARK_POLICIES_PAGE_SOURCE = 'src/content/park-policies-page-source.astro';

export interface PublishedParkPolicy {
  slug: string;
  label: string;
  title: string;
  body: string;
  sortOrder: number;
}

export interface ParkPolicyClarification {
  label: string;
  title: string;
  body: string;
}

export interface ParsedParkPoliciesPage {
  policies: PublishedParkPolicy[];
  clarification: ParkPolicyClarification;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (full, code: string) => {
    if (code[0] === '#') {
      const hex = code[1] === 'x' || code[1] === 'X';
      const n = Number.parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : full;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? full;
  });
}

export function htmlFragmentToPlainText(html: string): string {
  const withoutTags = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(withoutTags)
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function slugFromPolicyTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function firstMatch(source: string, pattern: RegExp): string {
  return source.match(pattern)?.[1] ?? '';
}

function isClarificationHeading(title: string): boolean {
  return /^call the office for clarification\.?$/i.test(title) || /^questions\.?$/i.test(title);
}

export function parseParkPoliciesPage(source: string): ParsedParkPoliciesPage {
  const template = source.includes('---')
    ? source.slice(source.indexOf('---', source.indexOf('---') + 3) + 3)
    : source;
  const sections = template.split(/<section\b/i).slice(1);
  const policies: PublishedParkPolicy[] = [];
  let clarification: ParkPolicyClarification | null = null;

  for (const raw of sections) {
    const block = raw.slice(raw.indexOf('>') + 1);
    if (!/class="section-body"/.test(block) || !/<h2\b/i.test(block)) continue;
    const label = htmlFragmentToPlainText(firstMatch(block, /<span class="section-label">([\s\S]*?)<\/span>/i));
    const title = htmlFragmentToPlainText(firstMatch(block, /<h2\b[^>]*>([\s\S]*?)<\/h2>/i));
    const paragraphs = [...block.matchAll(/<p class="section-body">([\s\S]*?)<\/p>/gi)].map((match) =>
      htmlFragmentToPlainText(match[1] ?? ''),
    );
    const body = paragraphs.filter(Boolean).join('\n\n');
    if (!title || !body) continue;
    if (isClarificationHeading(title)) {
      clarification = { label, title, body };
      continue;
    }
    policies.push({
      slug: slugFromPolicyTitle(title),
      label,
      title,
      body,
      sortOrder: (policies.length + 1) * 10,
    });
  }

  if (policies.length === 0) {
    throw new Error('No park-policy sections were found in the page source.');
  }
  if (!clarification) {
    throw new Error('The clarification footer section was not found in the page source.');
  }
  return { policies, clarification };
}

export function sqlDollarQuote(value: string, tag = 'policy'): string {
  let next = tag;
  let i = 0;
  while (value.includes(`$${next}$`)) {
    i += 1;
    next = `${tag}${i}`;
  }
  return `$${next}$${value}$${next}$`;
}

export function renderParkPoliciesSeedSql(policies: PublishedParkPolicy[]): string {
  const rows = policies
    .map(
      (policy) => `  (
    ${sqlDollarQuote(policy.slug, 'slug')},
    ${sqlDollarQuote(policy.title)},
    ${sqlDollarQuote(policy.body)},
    1, true, ${policy.sortOrder}
  )`,
    )
    .join(',\n');
  return `insert into park_policies (slug, title, body, version, active, sort_order)
values
${rows}
on conflict (slug) do nothing;
`;
}

export const PLACEHOLDER_POLICY_SLUGS = ['quiet-hours', 'pets', 'speed-limit', 'check-in-out'] as const;
