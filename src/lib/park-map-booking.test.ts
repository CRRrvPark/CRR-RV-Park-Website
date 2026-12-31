import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  countMatching,
  hookupClass,
  matchesLength,
  nightlyRate,
  siteFitsFilters,
  siteState,
} from '../../public/scripts/park-map-booking.js';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'src/data/park-map-sites.json'), 'utf8'));

describe('park map explore tool', () => {
  it('keeps every published polygon point string from the live map snapshot', () => {
    assert.equal(snapshot.sites.length, 111);
    assert.equal(snapshot.mapImage, '/images/park-map-live.jpg');
    for (const site of snapshot.sites) {
      assert.match(site.points, /^\d+\.\d+,\d+\.\d+(?: \d+\.\d+,\d+\.\d+){3}$/);
      assert.equal(site.points.split(' ').length, 4);
    }
    const a1 = snapshot.sites.find((site: { code: string }) => site.code === 'A1');
    assert.equal(a1.points, '600.3,725.3 620.2,724.2 621.8,782.9 600.3,780.8');
  });

  it('prices sites from stored rates or the published hookup class', () => {
    assert.equal(nightlyRate({ type: 'full-hookup', rate: 62 }), 62);
    assert.equal(nightlyRate({ type: 'pull-through-full', rate: null }), 62);
    assert.equal(nightlyRate({ type: 'water-electric', rate: null }), 57);
    assert.equal(nightlyRate({ type: 'tent', rate: null }), 36);
    assert.equal(hookupClass('dry-camp'), 'tent-dry');
  });

  it('filters by real max length, hookup class, and pull-through', () => {
    const short = { type: 'full-hookup', length: 32, pullThrough: false, status: 'available' };
    const tent = { type: 'tent', length: null, pullThrough: false, status: 'available' };
    assert.equal(matchesLength(short, 35), false);
    assert.equal(matchesLength(short, 30), true);
    assert.equal(matchesLength(tent, 25), false);
    assert.equal(siteFitsFilters(short, { lengthFt: 30, hookup: 'full-hookup', pullOnly: true }), false);
    assert.equal(siteFitsFilters(tent, { lengthFt: 0, hookup: 'tent-dry', pullOnly: false }), true);
  });

  it('does not simulate booked or available inventory', () => {
    const open = { lengthFt: 0, hookup: 'all', pullOnly: false };
    assert.equal(countMatching(snapshot.sites, open), snapshot.sites.length);
    const staff = snapshot.sites.find((site: { status: string }) => site.status === 'staff_only');
    assert.equal(siteState(staff, open, null), 'office');
    const mapPage = fs.readFileSync(path.join(root, 'src/pages/park-map.astro'), 'utf8');
    const mapScript = fs.readFileSync(path.join(root, 'public/scripts/live-park-map.js'), 'utf8');
    const booking = fs.readFileSync(path.join(root, 'public/scripts/park-map-booking.js'), 'utf8');
    for (const source of [mapPage, mapScript, booking]) {
      assert.equal(/Newbook|simulated|demo checkout|Complete Demo Booking/i.test(source), false);
    }
    assert.match(mapPage, /Book on Firefly|book it on Firefly/);
    assert.match(mapScript, /Book on Firefly/);
    assert.match(mapScript, /Look for Site|fireflyNudge/);
  });

  it('keeps the homepage map link free of a site-type search', () => {
    const home = fs.readFileSync(path.join(root, 'src/components/CheckAvailability.astro'), 'utf8');
    const mapPage = fs.readFileSync(path.join(root, 'src/pages/park-map.astro'), 'utf8');
    const script = fs.readFileSync(path.join(root, 'public/scripts/site.js'), 'utf8');
    assert.match(home, /See the RV park map/);
    assert.match(home, /id="avail-map-link"/);
    assert.equal(home.includes('avail-type'), false);
    assert.match(mapPage, /Show: hookup/);
    assert.match(mapPage, /Tent sites/);
    assert.match(mapPage, /does not check which sites are open/);
    assert.equal(script.includes('ArrivalDate'), false);
    assert.equal(script.includes('DepartureDate'), false);
    assert.equal(script.includes('UnitType'), false);
  });
});
