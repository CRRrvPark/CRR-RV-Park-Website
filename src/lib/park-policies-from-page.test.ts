import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  PARK_POLICIES_PAGE_SOURCE,
  parseParkPoliciesPage,
} from './park-policies-from-page.ts';
import { signatureFlowTitle, toGuestPolicy } from './park-policies.ts';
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

  it('builds signature-flow titles from the section label and drops trailing periods', () => {
    assert.deepEqual(
      parsed.policies.map((policy) => signatureFlowTitle(policy.title, policy.label)),
      [
        'Check-In & Check-Out: Arrival and departure times',
        'Safety & Liability: Use at your own risk',
        'Fire Safety: No wood or charcoal fires',
        'Dump Station: Waste disposal rules',
        'Reservations: Deposits and cancellations',
        'Quiet Hours: 10 PM to 7 AM',
        'Parking & Vehicles: Registered guests only',
        'Pet Policy: Pets are welcome with conditions',
        'Rented RVs: Rental units require notice',
        'Management Rights: Park management authority',
      ],
    );
    const guest = toGuestPolicy({
      id: '11111111-1111-4111-8111-111111111111',
      slug: '10-pm-to-7-am',
      title: '10 PM to 7 AM.',
      body: parsed.policies[5].body,
      version: 1,
      active: true,
      sort_order: 60,
    });
    assert.equal(guest.title, 'Quiet Hours: 10 PM to 7 AM');
    assert.equal(guest.body, parsed.policies[5].body);
  });

  it('makes /park-policies read park_policies instead of hardcoded section copy', () => {
    const page = readFileSync('src/pages/park-policies.astro', 'utf8');
    assert.match(page, /export const prerender = false/);
    assert.match(page, /loadParkPolicies/);
    assert.equal(page.includes('Check-in: 2:00 PM. Check-out: 12:00 Noon.'), false);
    assert.match(page, /Call the office for <em>clarification/);
  });
});
