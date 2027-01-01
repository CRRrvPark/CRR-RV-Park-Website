import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXTENDED_STAY_FAQ, extendedStayFaqSchema } from './extended-stays-faq.ts';
import { migratePuckData } from './puck-data-migrate.ts';
import { PAGE_SEO } from './seo-copy.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('brand-defense SEO upgrades', () => {
  it('keeps the owner address and updates Facebook and Instagram sameAs URLs', () => {
    const site = read('src/lib/site.ts');
    const footer = read('src/components/Footer.astro');
    const llms = read('public/llms.txt');
    assert.match(site, /export const STREET_ADDRESS = '14875 Hays Rd'/);
    assert.match(site, /PARK_SAME_AS = \[/);
    assert.match(site, /https:\/\/www\.facebook\.com\/crr\.rvpark/);
    assert.match(site, /https:\/\/www\.instagram\.com\/crookedriverranch\//);
    assert.equal(site.includes('facebook.com/CRRanch'), false);
    assert.match(footer, /INSTAGRAM_URL/);
    assert.match(llms, /https:\/\/www\.facebook\.com\/crr\.rvpark/);
    assert.match(llms, /https:\/\/www\.instagram\.com\/crookedriverranch\//);
    const sameAsBlock = site.slice(site.indexOf('export const PARK_SAME_AS'), site.indexOf('export const CAMPGROUND_DESCRIPTION'));
    const urls = sameAsBlock.match(/https?:\/\/[^'"\s]+|[A-Z_]+_URL/g) ?? [];
    assert.equal(urls.length, 10);
  });

  it('adds homepage Organization alternateName without changing /guest', () => {
    const home = read('src/pages/index.astro');
    const guest = read('src/pages/guest.astro');
    const site = read('src/lib/site.ts');
    assert.match(home, /alternateName: SITE_ALTERNATE_NAMES/);
    assert.equal(guest.includes('alternateName'), false);
    const orgFn = site.slice(site.indexOf('export function organizationSchema'), site.indexOf('export function campgroundSchema'));
    assert.equal(orgFn.includes('alternateName'), false);
  });

  it('updates the golf-course title and rewrites GolfCourse telephone to the pro shop', () => {
    assert.equal(
      PAGE_SEO['golf-course'].title,
      'Crooked River Ranch Golf Course | Next to Crooked River Ranch RV Park',
    );
    const site = read('src/lib/site.ts');
    assert.match(site, /types\.includes\('GolfCourse'\)/);
    assert.match(site, /telephone: '541-923-6343'/);
    assert.match(site, /key === '@id'/);
    assert.match(site, /@id': `\$\{SITE_ORIGIN\}\/#campground`/);
  });

  it('keeps extended-stays FAQ schema aligned with the visible questions', () => {
    const page = read('src/pages/extended-stays.astro');
    const faq = read('src/lib/extended-stays-faq.ts');
    const schema = extendedStayFaqSchema('https://crookedriverranchrv.com/extended-stays');
    assert.equal(schema['@type'], 'FAQPage');
    assert.match(page, /EXTENDED_STAY_FAQ\.map/);
    for (const item of EXTENDED_STAY_FAQ) {
      assert.match(faq, new RegExp(item.question.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    JSON.parse(JSON.stringify(schema));
    assert.match(page, /'@type': \['Campground', 'LodgingBusiness', 'RVPark'\]/);
    assert.match(page, /winter_sunset\.jpg/);
    assert.match(page, /price: '850'/);
    assert.match(page, /price: '800'/);
    assert.match(page, /href="\/park-policies"/);
    assert.match(page, /href="\/amenities"/);
    assert.match(page, /href="\/golf-course"/);
    assert.match(page, /href="\/area-guide"/);
    assert.equal(page.includes('year-round monthly'), false);
  });

  it('adds the homepage extend-section monthly link even when the CMS heading is split', () => {
    const puck = read('src/components/sections/PuckRenderer.astro');
    assert.match(puck, /extend their stay/);
    assert.match(puck, /href="\/extended-stays">monthly stays<\/a>/);
    assert.match(puck, /twoColumnHeadingText/);
    assert.match(puck, /inlineItalic/);
    const migrated = migratePuckData({
      content: [
        {
          type: 'TwoColumnSection',
          props: {
            id: 'home-extend',
            label: 'The Community',
            headline: 'Guests who',
            headlineItalic: 'extend their stay.',
            body: '',
          },
        },
      ],
    }) as { content: Array<{ props: Record<string, unknown> }>; zones: Record<string, Array<{ type: string; props: Record<string, unknown> }>> };
    const chrome = migrated.zones['home-extend:section-chrome'];
    const heading = chrome.find((atom) => atom.type === 'EditableHeading');
    assert.equal(heading?.props.text, 'Guests who');
    assert.equal(heading?.props.inlineItalic, 'extend their stay.');
    assert.equal(migrated.content[0].props.headline, '');
    assert.equal(migrated.content[0].props.headlineItalic, '');
  });

  it('301s trailing-slash public pages without touching / or /api', () => {
    const toml = read('netlify.toml');
    const edge = read('netlify/edge-functions/strip-trailing-slash.ts');
    assert.match(edge, /Response\.redirect\(/);
    assert.match(edge, /pathname\.endsWith\('\/'\)/);
    assert.match(edge, /\/api\/\*/);
    assert.match(edge, /www\.crookedriverranchrv\.com/);
    assert.equal(toml.includes('from = "/*/"'), false);
    assert.equal(toml.includes('from = "/extended-stays/"'), false);
    assert.match(toml, /pretty_urls = false/);
    assert.match(toml, /from = "\/book-now.html"[\s\S]*?to = "\/book-now"/);
    assert.match(toml, /from = "\/extended-stays.html"[\s\S]*?to = "\/extended-stays"/);
    assert.match(toml, /from = "https:\/\/www\.crookedriverranchrv\.com\/\*"/);
    assert.match(toml, /from = "http:\/\/www\.crookedriverranchrv\.com\/\*"/);
    const wwwSplat = toml.indexOf('from = "https://www.crookedriverranchrv.com/*"');
    const wwwSlash = toml.indexOf('from = "https://www.crookedriverranchrv.com/golf-stays/"');
    const wwwHtml = toml.indexOf('from = "https://www.crookedriverranchrv.com/golf-stays.html"');
    assert.ok(wwwHtml >= 0 && wwwHtml < wwwSplat);
    assert.ok(wwwSlash >= 0 && wwwSlash < wwwSplat);
    assert.equal(/from = "https:\/\/[^"]*netlify\.app/.test(toml), false);
  });
});
