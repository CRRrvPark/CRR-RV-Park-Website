import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FAQ_GROUPS, PARK_FAQ, faqPageSchema } from './faq.ts';

describe('guest FAQ', () => {
  it('publishes the 28 approved questions, including after-hours arrival', () => {
    assert.equal(PARK_FAQ.length, 28);
    assert.equal(FAQ_GROUPS.length, 5);
    const afterHours = PARK_FAQ.find((entry) => entry.question === 'What if I arrive after the office closes?');
    assert.ok(afterHours);
    assert.equal(afterHours.id, 'after-hours-arrival');
    assert.match(afterHours.answer, /Glad you made it/);
    assert.equal(PARK_FAQ.some((entry) => /200 feet/.test(entry.answer)), false);
    assert.equal(PARK_FAQ.some((entry) => /Monday–Friday, 9:00 AM – 3:00 PM/.test(entry.answer)), false);
    assert.match(PARK_FAQ[0].answer, /May 1 – Oct 1/);
  });

  it('emits FAQPage JSON-LD for every visible question', () => {
    const schema = faqPageSchema('https://crookedriverranchrv.com/faq');
    assert.equal(schema['@type'], 'FAQPage');
    const names = (schema.mainEntity as { name: string }[]).map((entry) => entry.name);
    assert.equal(names.length, 28);
    assert.deepEqual(
      names,
      PARK_FAQ.map((entry) => entry.question),
    );
    JSON.parse(JSON.stringify(schema));
  });
});
