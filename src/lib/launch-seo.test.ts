import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('launch sitemap, robots, and guest indexing', () => {
  it('lists only apex public URLs and omits guest, admin, and API pages', () => {
    const sitemap = read('public/sitemap.xml');
    const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    assert.ok(locs.length >= 16);
    for (const loc of locs) {
      assert.match(loc, /^https:\/\/crookedriverranchrv\.com(\/|$)/);
      assert.equal(loc.includes('www.'), false, loc);
      assert.equal(/\/(guest|admin|api)(\/|$)/.test(loc), false, loc);
    }
    assert.equal(sitemap.includes('/guest'), false);
  });

  it('keeps robots.txt standard and points at the apex sitemap and llms.txt file', () => {
    const robots = read('public/robots.txt');
    assert.equal(robots.includes('LLM-Content:'), false);
    assert.match(robots, /Sitemap: https:\/\/crookedriverranchrv\.com\/sitemap\.xml/);
    assert.match(robots, /Disallow: \/admin/);
    assert.match(robots, /Disallow: \/api/);
    assert.match(robots, /Disallow: \/guest/);
    assert.match(read('public/llms.txt'), /14875 Hays Rd, Terrebonne, OR 97760/);
    assert.match(read('public/llms.txt'), /\$62\/night/);
    assert.match(read('public/llms.txt'), /\$57\/night/);
    assert.match(read('public/llms.txt'), /\$36\/night/);
    assert.match(read('public/llms.txt'), /\$6 reservation fee/);
  });

  it('marks the guest portal noindex and keeps admin noindex', () => {
    assert.match(read('src/layouts/GuestBase.astro'), /noindex, nofollow/);
    assert.match(read('src/layouts/AdminBase.astro'), /noindex, nofollow/);
    const toml = read('netlify.toml');
    assert.match(toml, /for = "\/guest"[\s\S]*?X-Robots-Tag = "noindex, nofollow"/);
  });

  it('301s leftover /rates and /sites URLs to the current pages', () => {
    const toml = read('netlify.toml');
    assert.match(toml, /from = "\/rates"[\s\S]*?to = "\/#rates"[\s\S]*?status = 301/);
    assert.match(toml, /from = "\/sites"[\s\S]*?to = "\/park-map"[\s\S]*?status = 301/);
  });

  it('reserves cookie-banner space before first paint', () => {
    const banner = read('src/components/ConsentBanner.astro');
    assert.match(banner, /has-cookie-banner/);
    assert.match(banner, /Reserve banner space before first paint/);
    assert.match(read('src/components/HeadMeta.astro'), /fraunces-500-italic\.woff2/);
    assert.match(read('src/components/HeadMeta.astro'), /CRITICAL_CSS/);
    assert.match(read('src/components/HeadMeta.astro'), /media="print" onload="this\.media='all'"/);
  });

  it('publishes the nightly rates and reservation fee on the campground schema', () => {
    const site = read('src/lib/site.ts');
    assert.match(site, /price: '62\.00'/);
    assert.match(site, /price: '57\.00'/);
    assert.match(site, /price: '36\.00'/);
    assert.match(site, /\$6 reservation fee per booking/);
    assert.match(site, /streetAddress: STREET_ADDRESS/);
    assert.match(site, /\+1-541-923-1441/);
  });
});
