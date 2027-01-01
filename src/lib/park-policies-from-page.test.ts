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
  it('extracts the thirteen substantive sections and skips the questions footer', () => {
    assert.equal(parsed.policies.length, 13);
    assert.deepEqual(
      parsed.policies.map((policy) => policy.title),
      [
        'Arrival and departure',
        'Use at your own risk.',
        'Fire rules: no wood or charcoal fires',
        'Dump station and trash',
        'Deposits and cancellations',
        'Reservation changes',
        'Quiet hours',
        'Parking',
        'Tent sites',
        'Bathhouse',
        'Pets',
        'Rented RVs',
        'Enforcing the rules',
      ],
    );
    assert.equal(parsed.clarification.title, 'Questions');
    assert.equal(
      parsed.policies.some((policy) => /^questions$/i.test(policy.title)),
      false,
    );
  });

  it('copies wording from the page markup, including entities and paragraph breaks', () => {
    const arrival = parsed.policies[0];
    assert.match(arrival.body, /Check-in: 2:00 PM/);
    assert.match(arrival.body, /May 1 – Oct 1/);
    assert.match(parsed.policies[1].body, /Crooked River Ranch C&MA harmless/);
    assert.match(parsed.policies[1].body, /The RV park is located adjacent to a golf course/);
    assert.match(parsed.policies[3].body, /household garbage — violators/);
    assert.match(parsed.policies[4].body, /72 hours' notice/);
    assert.match(parsed.policies[5].body, /Firefly guest portal/);
    assert.equal(parsed.policies.some((policy) => /placeholder/i.test(policy.title + policy.body)), false);
    assert.equal(source.includes('[Matt to'), false);
  });

  it('keeps the generated snapshot identical to a fresh parse of the page source', () => {
    assert.deepEqual(PUBLISHED_PARK_POLICIES, parsed.policies);
    assert.deepEqual(PARK_POLICY_CLARIFICATION, parsed.clarification);
  });

  it('builds signature-flow titles from the section label and drops trailing periods', () => {
    assert.deepEqual(
      parsed.policies.map((policy) => signatureFlowTitle(policy.title, policy.label)),
      [
        'Check-In & Check-Out: Arrival and departure',
        'Safety & Liability: Use at your own risk',
        'Fire Safety: Fire rules: no wood or charcoal fires',
        'Dump station and trash',
        'Reservations: Deposits and cancellations',
        'Reservations: Reservation changes',
        'Quiet hours',
        'Parking & Vehicles: Parking',
        'Tent sites',
        'Bathhouse',
        'Pet Policy: Pets',
        'Rented RVs',
        'Management Rights: Enforcing the rules',
      ],
    );
    const guest = toGuestPolicy({
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'quiet-hours',
      title: 'Quiet hours',
      body: parsed.policies[6].body,
      version: 1,
      active: true,
      sort_order: 70,
    });
    assert.equal(guest.title, 'Quiet hours');
    assert.equal(guest.body, parsed.policies[6].body);
  });

  it('renders the approved public rules from park_policies', () => {
    const page = readFileSync('src/pages/park-policies.astro', 'utf8');
    assert.match(page, /export const prerender = false/);
    assert.match(page, /loadParkPolicies/);
    assert.match(page, /Crooked River Ranch RV Park rules/);
    assert.match(page, /Arrival and departure/);
    assert.match(readFileSync('src/lib/park-policies-published.ts', 'utf8'), /Maximum two pets per site/);
    assert.match(page, /href="\/faq"/);
    assert.equal(page.includes('Call the office for <em>clarification'), false);
  });
});
