import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('shared header offset', () => {
  it('defines --header-offset in guest CSS and applies it to #page heroes', () => {
    const css = read('public/styles/global.css');
    assert.match(css, /--nav-h:\s*72px/);
    assert.match(css, /--header-offset:\s*var\(--nav-h\)/);
    assert.match(css, /body\.has-announce\{--header-offset:calc\(var\(--nav-h\) \+ var\(--announce-h\)\)/);
    assert.match(css, /#page \.page-hero\{padding-top:calc\(var\(--header-offset\) \+ var\(--header-gap\)\)/);
    assert.match(css, /#page:not\(:has\(> \.page-hero:first-child, > \.bc-page:first-child\)\)\{padding-top:var\(--header-offset\)/);
    assert.match(css, /\.page-hero\.compact\{min-height:40vh;min-height:max\(40vh,min-content\)/);
  });

  it('keeps cookie-banner hero padding on full-bleed heroes only', () => {
    const css = read('public/styles/global.css');
    const hits = [...css.matchAll(/has-cookie-banner[^{]+\{[^}]+\}/g)].map((m) => m[0]);
    assert.ok(hits.length >= 3, hits.join('\n'));
    for (const rule of hits) {
      if (rule.includes('.mobile-action-bar') || rule.includes('.nav-links') || rule.includes('.home-hero')) continue;
      assert.match(rule, /\.page-hero\.full \.hero-content/);
    }
  });

  it('wraps guest content in main#page so the offset can target first paint', () => {
    const base = read('src/layouts/Base.astro');
    assert.match(base, /<main id="page">\s*<slot \/>\s*<\/main>/);
  });

  it('uses the compact hero class instead of inline min-height on short list pages', () => {
    const files = [
      'src/pages/trails/index.astro',
      'src/pages/trails/[slug].astro',
      'src/pages/things-to-do/index.astro',
      'src/pages/things-to-do/[slug].astro',
      'src/pages/park-map.astro',
      'src/pages/dining.astro',
    ];
    for (const rel of files) {
      const src = read(rel);
      assert.match(src, /class="page-hero compact"/, rel);
      assert.doesNotMatch(src, /min-height:\s*\d+vh/, rel);
    }
  });

  it('lets the booking-confirmed band bleed under the header and pads copy with --header-offset', () => {
    const src = read('src/pages/booking-confirmed.astro');
    assert.match(src, /class="bc-page"/);
    assert.match(src, /\.bc-page\s*\{[^}]*padding:\s*0/);
    assert.match(src, /padding: calc\(var\(--header-offset\) \+ var\(--header-gap\)\)/);
    assert.doesNotMatch(src, /\.bc-page\s*\{[^}]*padding-top/);
    const redirect = read('src/pages/booking-confirmed.astro');
    assert.match(redirect, /shouldStripQuery/);
    assert.match(redirect, /status: 303/);
  });

  it('does not ship admin or editor CSS from the guest layout', () => {
    const head = read('src/components/HeadMeta.astro');
    assert.match(head, /\/styles\/global\.css\?v=\$\{CSS_VERSION\}/);
    assert.doesNotMatch(head, /admin\.css|puck-overrides|vendor-puck|monaco/);
    const base = read('src/layouts/Base.astro');
    assert.doesNotMatch(base, /admin\.css|puck-overrides/);
  });
});
