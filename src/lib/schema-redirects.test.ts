import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('one-hop redirects and lodging JSON-LD', () => {
  it('maps www slash and .html variants to the clean apex URL before the splat', () => {
    const toml = read('netlify.toml');
    const splat = toml.indexOf('from = "https://www.crookedriverranchrv.com/*"');
    assert.ok(splat > 0);
    for (const pathName of ['/extended-stays/', '/park-policies/', '/golf-stays/', '/golf-stays.html']) {
      const idx = toml.indexOf(`from = "https://www.crookedriverranchrv.com${pathName}"`);
      assert.ok(idx >= 0 && idx < splat, pathName);
    }
    assert.match(
      toml,
      /from = "https:\/\/www\.crookedriverranchrv\.com\/golf-stays\/"[\s\S]*?to = "https:\/\/crookedriverranchrv\.com\/golf-stays"/,
    );
    assert.match(
      toml,
      /from = "https:\/\/www\.crookedriverranchrv\.com\/golf-stays\.html"[\s\S]*?to = "https:\/\/crookedriverranchrv\.com\/golf-stays"/,
    );
    assert.match(toml, /force-SSL still upgrades http/);
  });

  it('keeps preview hosts off the production canonical redirects', () => {
    const toml = read('netlify.toml');
    const edge = read('netlify/edge-functions/strip-trailing-slash.ts');
    assert.equal(/from = "https:\/\/[^"]*netlify\.app/.test(toml), false);
    assert.match(edge, /isWww \|\| isApex \? APEX_ORIGIN : url\.origin/);
    assert.match(edge, /Deploy-preview/);
  });

  it('replaces Product markup with Campground lodging offers and a real park image', () => {
    const site = read('src/lib/site.ts');
    const slug = read('src/pages/[slug].astro');
    const legacy = read('scripts/legacy-pages-data.mjs');
    const home = read('src/lib/site.ts');
    assert.match(site, /schemaHasType\(rewritten, 'Product'\)/);
    assert.match(site, /productToCampgroundSchema/);
    assert.match(site, /LodgingBusiness/);
    assert.match(site, /absoluteImageUrl/);
    assert.match(site, /if \(!enhanced\.makesOffer\) enhanced\.makesOffer = nightlyRateOffers\(\)/);
    assert.equal(site.includes('aggregateRating:'), false);
    assert.equal(legacy.includes("'@type': 'Product'"), false);
    assert.match(slug, /schemaTypes\(schema\['@type'\]\)\.includes\('Product'\)/);
    assert.match(slug, /golf_aerial_canyon\.jpg/);
    assert.match(slug, /lodgingCampgroundSchema/);
    assert.match(home, /image: absUrl\(PARK_IMAGE_PATH\)/);
    assert.match(site, /telephone: '541-923-6343'/);
  });

  it('does not emit Product JSON-LD from public page sources', () => {
    const pages = [
      'src/pages/index.astro',
      'src/pages/extended-stays.astro',
      'src/pages/[slug].astro',
      'src/pages/park-policies.astro',
      'src/lib/site.ts',
    ];
    for (const file of pages) {
      assert.equal(read(file).includes("'@type': 'Product'"), false, file);
      assert.equal(read(file).includes('"@type": "Product"'), false, file);
    }
  });
});
