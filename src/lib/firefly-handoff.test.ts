import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FIREFLY_ARRIVING,
  FIREFLY_DEPARTING,
  FIREFLY_RV_SITE,
  FIREFLY_SEARCH,
  FIREFLY_TENT_SITE,
  FIREFLY_UNIT_TYPE_LABEL,
  fireflyNudge,
} from './firefly-handoff';
import { fireflyNudge as browserNudge } from '../../public/scripts/firefly-handoff.js';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

describe('Firefly handoff nudges', () => {
  it('uses the live portal labels for tent and RV sites', () => {
    assert.equal(FIREFLY_UNIT_TYPE_LABEL, 'UNIT TYPE');
    assert.equal(FIREFLY_TENT_SITE, 'Tent Site');
    assert.equal(FIREFLY_RV_SITE, 'RV Site');
    assert.match(fireflyNudge({ hookup: 'tent-dry' }), /choose Tent Site under UNIT TYPE/);
    assert.match(fireflyNudge({ hookup: 'full-hookup' }), /choose RV Site under UNIT TYPE/);
    assert.match(fireflyNudge({ hookup: 'water-electric' }), /choose RV Site under UNIT TYPE/);
    assert.match(fireflyNudge({ hookup: 'tent-dry' }), new RegExp(`${FIREFLY_ARRIVING} and ${FIREFLY_DEPARTING}`));
    assert.equal(FIREFLY_SEARCH, 'SEARCH AVAILABILITY');
  });

  it('names the map site the guest should look for', () => {
    assert.match(fireflyNudge({ hookup: 'full-hookup', siteCode: 'A12' }), /Look for Site A12/);
    assert.equal(fireflyNudge({ hookup: 'tent-dry', siteCode: 'T4' }), browserNudge({ hookup: 'tent-dry', siteCode: 'T4' }));
  });

  it('keeps homepage and map booking links free of prefill promises', () => {
    const files = [
      'src/pages/index.astro',
      'src/pages/park-map.astro',
      'src/components/CheckAvailability.astro',
      'src/components/MobileActionBar.astro',
      'public/scripts/site.js',
    ];
    for (const file of files) {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      assert.equal(/pre-?fill|ArrivalDate|UnitType|Newbook/i.test(source), false, file);
    }
  });

  it('tracks each homepage booking CTA with a distinct name', () => {
    const home = fs.readFileSync(path.join(root, 'src/pages/index.astro'), 'utf8');
    const bar = fs.readFileSync(path.join(root, 'src/components/MobileActionBar.astro'), 'utf8');
    const tracker = fs.readFileSync(path.join(root, 'src/components/ConversionTracker.astro'), 'utf8');
    assert.match(home, /RV or tent, hookups or dry camp — plan your stay/);
    assert.equal(home.includes('Book this site type'), false);
    assert.equal(home.includes('fireflyNudge'), false);
    assert.equal(/UNIT TYPE|ARRIVING|DEPARTING/.test(home), false);
    assert.match(home, /data-cta="home_rates_book_firefly"/);
    assert.match(home, /data-cta="home_amenities_book_firefly"/);
    assert.match(home, /See winter stays/);
    assert.match(home, /href="\/extended-stays"/);
    const hero = fs.readFileSync(path.join(root, 'src/components/CheckAvailability.astro'), 'utf8');
    assert.match(hero, /Check availability on Firefly/);
    assert.match(hero, /data-cta="home_hero_check_availability"/);
    assert.match(hero, /Pick RV or tent site and your dates on the next page/);
    assert.equal(hero.includes('avail-type'), false);
    assert.equal(/Any site|Site type|UNIT TYPE|ARRIVING|DEPARTING/.test(hero), false);
    assert.match(home, /data-cta="home_reviews_ready_to_book"/);
    assert.match(home, /data-cta="home_reviews_ready_to_policies"/);
    assert.match(home, /Ready to book\?/);
    assert.match(bar, /data-cta="mobile_book"/);
    assert.match(bar, /data-cta="mobile_call"/);
    assert.match(bar, /PHONE_DISPLAY/);
    assert.match(tracker, /data-cta/);
  });
});
