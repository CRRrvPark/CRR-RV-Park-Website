import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DISCOUNT_DEADLINE, DISCOUNT_DEADLINE_LINES, DISCOUNT_DEADLINE_SIGNED } from './park-facts.ts';
import { PUBLISHED_PARK_POLICIES } from './park-policies-published.ts';
import {
  formatPolicyParagraph,
  policyBlocks,
  policySectionId,
} from './park-policies-public.ts';

describe('public park-policies rendering', () => {
  it('keeps the approved section anchors', () => {
    assert.equal(policySectionId('use-at-your-own-risk'), 'safety-liability');
    assert.equal(policySectionId('fire-rules-no-wood-or-charcoal-fires'), 'fire-rules');
    assert.equal(policySectionId('pets'), 'pets');
  });

  it('turns published office hours and the discount deadline into the approved blocks', () => {
    const arrival = PUBLISHED_PARK_POLICIES.find((policy) => policy.slug === 'arrival-and-departure');
    const deposits = PUBLISHED_PARK_POLICIES.find((policy) => policy.slug === 'deposits-and-cancellations');
    assert.ok(arrival);
    assert.ok(deposits);
    const arrivalBlocks = policyBlocks(arrival.body);
    assert.equal(arrivalBlocks.some((block) => block.kind === 'hours'), true);
    assert.equal(arrivalBlocks.some((block) => block.kind === 'discount'), true);
    assert.equal(arrival.body.includes(DISCOUNT_DEADLINE_SIGNED), true);
    assert.equal(deposits.body.includes(DISCOUNT_DEADLINE_SIGNED), true);
    assert.equal(policyBlocks(deposits.body).some((block) => block.kind === 'discount'), true);
    assert.equal(
      policyBlocks(`${DISCOUNT_DEADLINE}\n\nProperty owners.`).some((block) => block.kind === 'discount'),
      true,
    );
    assert.deepEqual(DISCOUNT_DEADLINE_LINES, [
      'Discount deadline: Call, text, email, or come by before 11 AM the day after arrival for Good Sam, military/first responder, and Harvest Hosts discounts.',
      'Saturday arrivals: before 11 AM Monday in fall and winter. In busy season, Monday applies only if you arrive after the office closes on Saturday (3 PM).',
      "Discounts can't be applied after payment is processed.",
    ]);
  });

  it('keeps the approved labels and reservation links', () => {
    assert.equal(
      formatPolicyParagraph('Check-in: 2:00 PM · Check-out: 12:00 Noon'),
      '<strong>Check-in:</strong> 2:00 PM · <strong>Check-out:</strong> 12:00 Noon',
    );
    assert.match(
      formatPolicyParagraph(
        'To change your dates or vehicle, use the Firefly guest portal, or email rvpark@crookedriverranch.com or call 541-923-1441.',
      ),
      /Firefly guest portal<\/a>/,
    );
    assert.equal(
      formatPolicyParagraph('Maximum two pets per site.'),
      'Maximum two pets per site.',
    );
  });
});
