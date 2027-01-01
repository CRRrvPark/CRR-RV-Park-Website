import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const RETIRED = [
  'rv-park-near-smith-rock',
  'camping-near-redmond-oregon',
  'rv-park-near-bend-sisters',
];

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'dist' ||
      entry.name === '.git' ||
      entry.name === '_Archive' ||
      entry.name === '.netlify'
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

describe('retired local landing pages', () => {
  it('keeps 301 redirects from the three retired URLs to /area-guide', () => {
    const toml = read('netlify.toml');
    for (const slug of RETIRED) {
      assert.match(toml, new RegExp(`from = "/${slug}"[\\s\\S]*?to = "/area-guide"[\\s\\S]*?status = 301`));
    }
  });

  it('does not list the retired URLs in the sitemap', () => {
    const sitemap = read('public/sitemap.xml');
    for (const slug of RETIRED) {
      assert.equal(sitemap.includes(slug), false, slug);
    }
    assert.match(sitemap, /https:\/\/crookedriverranchrv.com\/area-guide/);
  });

  it('leaves no internal hrefs to the retired slugs outside redirects', () => {
    const allow = new Set([
      'netlify.toml',
      'FILE_LOG.md',
      'src/lib/site.ts',
      'src/lib/retired-landing-pages.test.ts',
      // Skip list so those slash URLs keep their existing one-hop 301s.
      'netlify/edge-functions/strip-trailing-slash.ts',
    ]);
    const offenders: string[] = [];
    for (const file of walk(root)) {
      const rel = path.relative(root, file).replaceAll('\\', '/');
      if (allow.has(rel)) continue;
      const text = fs.readFileSync(file, 'utf8');
      for (const slug of RETIRED) {
        if (text.includes(slug)) offenders.push(`${rel}: ${slug}`);
      }
    }
    assert.deepEqual(offenders, []);
  });

  it('keeps the PR #16 brand title, address, and homepage schema helpers', () => {
    const site = read('src/lib/site.ts');
    const home = read('src/pages/index.astro');
    assert.match(site, /HOME_TITLE =\s*'Crooked River Ranch RV Park \| Terrebonne, Oregon — A Great Place to Hang Your Hat'/);
    assert.match(site, /STREET_ADDRESS = '14875 Hays Rd'/);
    assert.match(site, /alternateName: SITE_ALTERNATE_NAMES/);
    assert.match(site, /sameAs: PARK_SAME_AS/);
    assert.match(home, /campgroundSchema\(\)/);
    assert.match(home, /organizationSchema\(\)/);
    assert.match(home, /websiteSchema\(\)/);
    assert.match(home, /A Great Place to Hang Your <span class="hat-word">Ha<span class="hat-t">t/);
  });
});
