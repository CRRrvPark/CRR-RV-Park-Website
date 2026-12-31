import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fixPublicCopy } from './public-copy-fixes.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('gazebo rental public copy', () => {
  it('adds Gazebo Rental to the park amenityFeature list', () => {
    const site = read('src/lib/site.ts');
    assert.match(site, /name: 'Gazebo Rental'/);
    assert.match(site, /LocationFeatureSpecification', name: 'Gazebo Rental'/);
    assert.match(site, /ensureGazeboAmenityFeature/);
  });

  it('rewrites the group-sites gazebo reservation line with rates and the amenities anchor', () => {
    const html = '<li>Arrange gazebo or amenity reservations</li>';
    const out = fixPublicCopy(html);
    assert.match(out, /href="\/amenities#gazebo"/);
    assert.match(out, /4 hours \$25/);
    assert.match(out, /8 hours \$50/);
    assert.equal(out.includes('Arrange gazebo or amenity reservations'), false);
  });

  it('keeps gazebo and camp store sections on the amenities renderer', () => {
    const renderer = read('src/components/sections/PuckRenderer.astro');
    const gazebo = read('src/components/GazeboRental.astro');
    const store = read('src/components/CampStore.astro');
    const llms = read('public/llms.txt');
    assert.match(renderer, /pageSlug === 'amenities'/);
    assert.match(renderer, /<GazeboRental \/>/);
    assert.match(renderer, /<CampStore \/>/);
    assert.match(renderer, /\/amenities#gazebo/);
    assert.match(gazebo, /id="gazebo"/);
    assert.match(gazebo, /Call to reserve/);
    assert.match(gazebo, /\/images\/gazebo_fall\.jpg/);
    assert.match(store, /id="camp-store"/);
    assert.match(llms, /gazebo/i);
    assert.match(llms, /\$25/);
    assert.match(llms, /\$50/);
    assert.match(llms, /Camp store is in the RV park office lobby/);
    assert.match(llms, /half a mile up the road/);
    assert.match(llms, /does not sell propane/);
  });
});
