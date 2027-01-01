import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixPublicCopy } from './public-copy-fixes.ts';
import { EXTENDED_STAYS } from './availability.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('canonical park facts', () => {
  it('uses Hays Rd and 109 sites in the identity module', () => {
    const site = read('src/lib/site.ts');
    assert.match(site, /export const STREET_ADDRESS = '14875 Hays Rd'/);
    assert.equal(site.includes("STREET_ADDRESS = '14875 SW Hays Rd'"), false);
    assert.equal(site.includes("STREET_ADDRESS = '14875 SW Hays Lane'"), false);
    assert.match(site, /export const SITE_COUNT = 109/);
    assert.match(site, /RV park in Terrebonne, Oregon, open year-round, with 109 RV and tent sites/);
  });

  it('keeps the approved homepage meta description and the area-guide meta length', () => {
    const site = read('src/lib/site.ts');
    const home = site.match(/export const HOME_META_DESCRIPTION =\s*'([^']+)'/)?.[1];
    const area = site.match(/export const AREA_GUIDE_META_DESCRIPTION =\s*'([^']+)'/)?.[1];
    assert.ok(home, 'HOME_META_DESCRIPTION');
    assert.ok(area, 'AREA_GUIDE_META_DESCRIPTION');
    assert.equal(
      home,
      'An old-fashioned RV park where guests feel like family. Full hookups from $62, golf next door, and Smith Rock State Park about 15 minutes away.',
    );
    assert.ok(area.length >= 150 && area.length <= 160, `area-guide meta ${area.length}`);
  });

  it('uses the brand monthly title and keeps the winter rates in the meta description', () => {
    const page = read('src/pages/extended-stays.astro');
    assert.match(page, /Monthly RV Stays at Crooked River Ranch RV Park \| Terrebonne, OR/);
    assert.match(page, /Monthly RV stays at Crooked River Ranch RV Park/);
    assert.match(page, /\$\{ES\.monthlyRate\}\/month full hookups/);
    assert.match(page, /\$\{ES\.ownerMonthlyRate\} for property owners/);
    assert.equal(page.includes('7-site'), false);
    assert.equal(page.includes('A1–A7'), false);
    assert.equal(page.includes('year-round monthly'), false);
  });

  it('rewrites stale CMS address, site-count, and Firefly-deferral cancellation copy', () => {
    const html = [
      '14875 SW Hays Lane, Terrebonne',
      'right onto SW Hays+Lane',
      '113-site RV park with 113 sites',
      '<p><strong>Cancellation Policy:</strong> Review the cancellation policy when booking. Policies vary by season. Firefly Reservations provides clear terms at time of booking.</p>',
    ].join(' ');
    const out = fixPublicCopy(html);
    assert.equal(out.includes('Hays Lane'), false);
    assert.equal(out.includes('Hays+Lane'), false);
    const sw = fixPublicCopy('Turn right onto SW Hays Rd. Entrance at 14875 SW Hays Rd, Terrebonne, OR 97760.');
    assert.equal(sw.includes('SW Hays'), false);
    assert.match(sw, /14875 Hays Rd, Terrebonne, OR 97760/);
    assert.equal(out.includes('113-site'), false);
    assert.equal(out.includes('113 sites'), false);
    assert.match(out, /non-refundable/);
    assert.match(out, /72 hours/);
    assert.match(out, /\/park-policies/);
  });

  it('park-policies FAQ schema matches the 72-hour / holiday-weekend rule', () => {
    const policies = read('src/pages/park-policies.astro');
    assert.match(policies, /What is the cancellation policy\?/);
    assert.match(policies, /non-refundable/);
    assert.match(policies, /72 hours/);
    assert.equal(policies.includes('full refund minus the $6'), false);
    assert.equal(policies.includes('7 or more days'), false);
  });

  it('leaves no Hays Lane, SW Hays, or 113-site strings in guest source besides rewrite needles', () => {
    const skip = new Set([
      'src/lib/public-copy-fixes.ts',
      'src/lib/site.ts',
      'src/lib/park-facts.test.ts',
      'src/lib/guest-portal.test.ts',
    ]);
    const walk = (dir: string): string[] => {
      const out: string[] = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git' || entry.name === '_Archive' || entry.name === '.netlify') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else if (/\.(astro|ts|tsx|mjs|txt|md)$/.test(entry.name)) out.push(full);
      }
      return out;
    };
    const offenders: string[] = [];
    for (const file of walk(root)) {
      const rel = path.relative(root, file).replaceAll('\\', '/');
      if (skip.has(rel)) continue;
      const text = fs.readFileSync(file, 'utf8');
      if (
        text.includes('Hays Lane') ||
        text.includes('Hays+Lane') ||
        text.includes('113-site') ||
        text.includes('SW Hays') ||
        text.includes('SW+Hays')
      ) {
        offenders.push(rel);
      }
    }
    assert.deepEqual(offenders, []);
  });

  it('keeps the guest-portal reviews URL identical to GOOGLE_LISTING_URL', () => {
    const site = read('src/lib/site.ts');
    const facts = read('src/lib/park-facts.ts');
    const listing = site.match(/export const GOOGLE_LISTING_URL =\s*'([^']+)'/)?.[1];
    const reviews = facts.match(/export const GOOGLE_REVIEWS_URL =\s*'([^']+)'/)?.[1];
    assert.ok(listing);
    assert.equal(reviews, listing);
  });

  it('lists the verified sameAs URLs, including Facebook and Instagram, and omits Hipcamp', () => {
    const site = read('src/lib/site.ts');
    const availability = read('src/lib/availability.ts');
    assert.match(availability, /CROOKEDRIVERRANCHRVPARK/);
    assert.match(site, /PARK_SAME_AS = \[\s*FIREFLY_RESERVE_URL,/);
    const required = [
      'https://www.google.com/search?q=crooked+river+ranch+rv+park',
      'https://www.facebook.com/crr.rvpark',
      'https://www.instagram.com/crookedriverranch/',
      'https://www.pinterest.com/crrrvpark/',
      'https://x.com/CRRrvPark',
      'https://campgrounds.rvlife.com/regions/oregon/crooked-river-ranch/crooked-river-ranch-rv-park-7278',
      'https://www.goodsam.com/campgrounds-rv-parks/oregon/crooked-river-ranch/crooked-river-ranch-rv-park/cgid-840000729',
      'https://thedyrt.com/camping/oregon/crooked-river-ranch-rv-park',
      'https://www.harvesthosts.com/hosts/oregon/JDGTCMttZbVdUjFDwtg8',
    ];
    for (const url of required) {
      assert.ok(site.includes(url), url);
    }
    assert.equal(site.includes('facebook.com/CRRanch'), false);
    assert.equal(site.includes('hipcamp.com'), false);
  });
});
