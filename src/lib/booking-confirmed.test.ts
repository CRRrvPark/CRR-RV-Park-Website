import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  deserializeSafeBooking,
  extractSafeBooking,
  hasAnyQuery,
  hasFireableConversion,
  parseLookupCode,
  parseMoney,
  serializeSafeBooking,
  shouldStripQuery,
  strippedLocation,
} from './booking-confirmed.ts';

describe('booking-confirmed sanitizer', () => {
  it('keeps a valid Firefly lookup code and money, and drops names', () => {
    const params = new URLSearchParams(
      'subtotal=10.00&tax=1.00&total=1.00&deposits=5.00&firstname=TestFirst&lastname=TestLast&lookupcode=TEST123'
    );
    const safe = extractSafeBooking(params);
    assert.equal(safe.lookupcode, 'TEST123');
    assert.equal(safe.total, '1.00');
    assert.equal(safe.subtotal, '10.00');
    const blob = JSON.stringify(safe);
    assert.equal(blob.includes('TestFirst'), false);
    assert.equal(blob.includes('TestLast'), false);
    assert.equal(blob.includes('firstname'), false);
    assert.equal(blob.includes('lastname'), false);
    assert.equal(blob.includes('deposits'), false);
  });

  it('rejects overlong or non-token lookup codes', () => {
    assert.equal(parseLookupCode('TEST 123'), null);
    assert.equal(parseLookupCode('a'.repeat(65)), null);
    assert.equal(parseLookupCode('TEST<script>'), null);
    assert.equal(parseLookupCode('TEST123'), 'TEST123');
  });

  it('rejects non-money totals', () => {
    assert.equal(parseMoney('1.00'), '1.00');
    assert.equal(parseMoney('1'), '1.00');
    assert.equal(parseMoney('-1.00'), null);
    assert.equal(parseMoney('1.001'), null);
    assert.equal(parseMoney('not-a-number'), null);
    assert.equal(parseMoney('1'.repeat(13)), null);
  });

  it('round-trips only safe fields through the cookie payload', () => {
    const encoded = serializeSafeBooking({
      lookupcode: 'TEST123',
      total: '1.00',
      subtotal: '10.00',
    });
    assert.ok(encoded);
    assert.equal(encoded.includes('TestFirst'), false);
    const decoded = deserializeSafeBooking(encoded);
    assert.deepEqual(decoded, {
      lookupcode: 'TEST123',
      total: '1.00',
      subtotal: '10.00',
    });
    const uriEncoded = encodeURIComponent(encoded);
    assert.deepEqual(deserializeSafeBooking(uriEncoded), decoded);
  });

  it('requires lookupcode and total before a conversion may fire', () => {
    assert.equal(
      hasFireableConversion({ lookupcode: 'TEST123', total: '1.00', subtotal: null }),
      true
    );
    assert.equal(
      hasFireableConversion({ lookupcode: 'TEST123', total: null, subtotal: '1.00' }),
      false
    );
    assert.equal(
      hasFireableConversion({ lookupcode: null, total: '1.00', subtotal: null }),
      false
    );
  });

  it('treats any query string as present so names cannot ride in unused params', () => {
    assert.equal(hasAnyQuery(new URL('https://example.com/booking-confirmed')), false);
    assert.equal(
      hasAnyQuery(new URL('https://example.com/booking-confirmed?firstname=TestFirst')),
      true
    );
    assert.equal(hasAnyQuery(new URL('https://example.com/booking-confirmed?utm_source=x')), true);
  });

  it('does not 303-loop on the Netlify strip sentinel, and Location already has a query', () => {
    assert.equal(shouldStripQuery(new URL('https://example.com/booking-confirmed')), false);
    assert.equal(shouldStripQuery(new URL('https://example.com/booking-confirmed?_crr=1')), false);
    assert.equal(
      shouldStripQuery(new URL('https://example.com/booking-confirmed?firstname=TestFirst&_crr=1')),
      true
    );
    const loc = strippedLocation('https://example.com');
    assert.equal(loc.includes('?'), true);
    assert.equal(loc.includes('firstname'), false);
    assert.equal(loc, 'https://example.com/booking-confirmed?_crr=1');
  });
});
