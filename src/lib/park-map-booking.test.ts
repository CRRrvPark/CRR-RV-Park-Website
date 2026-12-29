import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  countAvailable,
  hookupClass,
  isBookedForStay,
  matchesLength,
  nightlyRate,
  nightsBetween,
  siteFitsFilters,
  siteState,
  stayIncludesWeekend,
} from '../../public/scripts/park-map-booking.js';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'src/data/park-map-sites.json'), 'utf8'));

describe('park map booking preview', () => {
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

  it('keeps simulated availability deterministic and tighter on weekends', () => {
    const sites = snapshot.sites;
    const midweek = { checkin: '2027-01-05', checkout: '2027-01-07' };
    const weekend = { checkin: '2027-01-08', checkout: '2027-01-10' };
    assert.equal(stayIncludesWeekend(midweek.checkin, midweek.checkout), false);
    assert.equal(stayIncludesWeekend(weekend.checkin, weekend.checkout), true);
    assert.equal(nightsBetween(midweek.checkin, midweek.checkout), 2);

    const open = { lengthFt: 0, hookup: 'all', pullOnly: false };
    const midCount = countAvailable(sites, midweek, open);
    const weekendCount = countAvailable(sites, weekend, open);
    const again = countAvailable(sites, midweek, open);
    assert.equal(midCount, again);
    assert.ok(midCount / 107 > 0.65 && midCount / 107 < 0.82, `midweek ${midCount}`);
    assert.ok(weekendCount < midCount, `weekend ${weekendCount} midweek ${midCount}`);

    const staff = sites.find((site: { status: string }) => site.status === 'staff_only');
    assert.equal(isBookedForStay(staff, midweek.checkin, midweek.checkout), true);
    assert.equal(siteState(staff, midweek, open, staff.code), 'booked');
  });

  it('sends homepage dates and site type to the live map preview', () => {
    const home = fs.readFileSync(path.join(root, 'src/components/CheckAvailability.astro'), 'utf8');
    const script = fs.readFileSync(path.join(root, 'public/scripts/site.js'), 'utf8');
    assert.match(home, /Pick Your Site on the Live Map/);
    assert.match(home, /id="avail-map-link"/);
    assert.match(script, /searchParams\.set\('checkin'/);
    assert.match(script, /searchParams\.set\('checkout'/);
    assert.match(script, /searchParams\.set\('site'/);
  });
});
