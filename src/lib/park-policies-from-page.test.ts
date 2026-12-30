import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  PARK_POLICIES_PAGE_SOURCE,
  parseParkPoliciesPage,
} from './park-policies-from-page.ts';
import {
  PARK_POLICY_CLARIFICATION,
  PUBLISHED_PARK_POLICIES,
} from './park-policies-published.ts';

const source = readFileSync(PARK_POLICIES_PAGE_SOURCE, 'utf8');
const parsed = parseParkPoliciesPage(source);

describe('published park-policies page source', () => {
  it('extracts the ten substantive sections and skips the clarification footer', () => {
    assert.equal(parsed.policies.length, 10);
    assert.deepEqual(
      parsed.policies.map((policy) => policy.title),
      [
        'Arrival and departure times.',
        'Use at your own risk.',
        'No wood or charcoal fires.',
        'Waste disposal rules.',
        'Deposits and cancellations.',
        '10 PM to 7 AM.',
        'Registered guests only.',
        'Pets are welcome with conditions.',
        'Rental units require notice.',
        'Park management authority.',
      ],
    );
    assert.equal(parsed.clarification.title, 'Call the office for clarification.');
    assert.equal(
      parsed.policies.some((policy) => /clarification/i.test(policy.title)),
      false,
    );
  });

  it('copies wording from the page markup, including entities and paragraph breaks', () => {
    const arrival = parsed.policies[0];
    assert.match(arrival.body, /Check-in: 2:00 PM\. Check-out: 12:00 Noon\./);
    assert.match(arrival.body, /\n\nProperty owners in good standing/);
    assert.match(parsed.policies[1].body, /Crooked River Ranch C&MA harmless/);
    assert.match(parsed.policies[3].body, /household garbage — violators/);
    assert.match(parsed.policies[4].body, /72 hours' notice/);
    assert.equal(parsed.policies.some((policy) => /placeholder/i.test(policy.title + policy.body)), false);
  });

  it('keeps the generated snapshot identical to a fresh parse of the page source', () => {
    assert.deepEqual(PUBLISHED_PARK_POLICIES, parsed.policies);
    assert.deepEqual(PARK_POLICY_CLARIFICATION, parsed.clarification);
  });

  it('makes /park-policies read park_policies instead of hardcoded section copy', () => {
    const page = readFileSync('src/pages/park-policies.astro', 'utf8');
    assert.match(page, /export const prerender = false/);
    assert.match(page, /loadParkPolicies/);
    assert.equal(page.includes('Check-in: 2:00 PM. Check-out: 12:00 Noon.'), false);
    assert.match(page, /Call the office for <em>clarification/);
  });
});
