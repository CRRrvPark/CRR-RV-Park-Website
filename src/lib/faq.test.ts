import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { PARK_FAQ, faqPageSchema } from './faq.ts';

describe('guest FAQ', () => {
  it('includes a gazebo rental question with the published rates and office phone', () => {
    const item = PARK_FAQ.find((entry) => entry.question === 'Can I rent the gazebo?');
    assert.ok(item, 'Can I rent the gazebo?');
    assert.match(item.answer, /4 hours \(\$25\)/);
    assert.match(item.answer, /8 hours \(\$50\)/);
    assert.match(item.answer, /541-923-1441/);
    assert.match(item.answer, /Monday–Friday, 9:00 AM – 3:00 PM/);
    assert.match(item.answer, /don't need to be staying/);
    assert.equal(item.href, '/amenities#gazebo');
    assert.equal(/capacity|tables|grill|fire pit|power/i.test(item.answer), false);
  });

  it('emits the gazebo question in FAQPage JSON-LD', () => {
    const schema = faqPageSchema('https://crookedriverranchrv.com/');
    const names = (schema.mainEntity as { name: string }[]).map((entry) => entry.name);
    assert.ok(names.includes('Can I rent the gazebo?'));
  });
});
