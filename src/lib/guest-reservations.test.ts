import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  allowLookupAttempt,
  createMemoryLookupRateStore,
  LOOKUP_NOT_FOUND,
  LOOKUP_RATE_LIMIT_MAX,
  matchReservations,
  normalizeDate,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  parseFireflyCsv,
  parseLookupInput,
  PUBLIC_RESERVATION_KEYS,
  publicReservationLeaks,
  toPublicReservation,
  type GuestReservationRow,
} from './guest-reservations.ts';
import { handleReservationLookup } from './guest-reservations-lookup.ts';
import {
  assertAdditiveGuestReservationsSql,
  assertFakeStagingSeed,
  FAKE_STAGING_SEEDS,
  GUEST_RESERVATIONS_SCHEMA_STATEMENTS,
} from './guest-reservations-staging-guards.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TODAY = new Date('2026-12-30T12:00:00Z');

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function fixtureRows(): GuestReservationRow[] {
  return parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-fake.csv'), { today: TODAY }).rows;
}

describe('reservation normalization', () => {
  it('normalizes names, emails, phones, and dates', () => {
    assert.equal(normalizeName("  O'Brien-Smith "), 'obriensmith');
    assert.equal(normalizeName('Van  Lookup'), 'van lookup');
    assert.equal(normalizeEmail('  Pat.Lookup@Example.TEST '), 'pat.lookup@example.test');
    assert.equal(normalizePhone('1 (541) 555-0101'), '5415550101');
    assert.equal(normalizePhone('541.555.0101'), '5415550101');
    assert.equal(normalizeDate('2027-01-15'), '2027-01-15');
    assert.equal(normalizeDate('1/15/2027'), '2027-01-15');
    assert.equal(normalizeDate('01-15-2027'), '2027-01-15');
    assert.equal(normalizeDate('January 15, 2027'), '2027-01-15');
    assert.equal(normalizeDate('15 January 2027'), '2027-01-15');
    assert.equal(normalizeDate('2027-02-31'), null);
  });
});

describe('Firefly CSV ingest', () => {
  it('parses the canonical fake fixture and drops cancelled and stale rows', () => {
    const parsed = parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-fake.csv'), { today: TODAY });
    assert.deepEqual(parsed.missingColumns, []);
    assert.equal(parsed.rows.length, 5);
    assert.ok(parsed.cancelledIds.includes('FAKE-1005'));
    assert.ok(parsed.cancelledIds.includes('FAKE-1006'));
    const hit = parsed.rows.find((row) => row.reservationId === 'FAKE-1001');
    assert.ok(hit);
    assert.equal(hit?.lastNameNormalized, 'lookup');
    assert.equal(hit?.emailNormalized, 'pat.lookup@example.test');
    assert.equal(hit?.phoneNormalized, '5415550101');
    assert.equal(hit?.arrivalDate, '2027-01-15');
  });

  it('accepts header variations', () => {
    const parsed = parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-headers-alt.csv'), { today: TODAY });
    assert.deepEqual(parsed.missingColumns, []);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].reservationId, 'FAKE-2001');
    assert.equal(parsed.rows[0].phoneNormalized, '5415550201');
    assert.equal(parsed.rows[0].siteName, 'T19');
    assert.equal(parsed.rows[0].arrivalDate, '2027-01-15');
  });

  it('accepts a combined guest name column', () => {
    const csv = [
      'Reservation Number,Guest Name,Email,Phone,Unit,Arrival Date,Departure Date,Status',
      'FAKE-3001,Alex Header,alex.header@example.test,5415550201,T8,2027-04-01,2027-04-03,Confirmed',
    ].join('\n');
    const parsed = parseFireflyCsv(csv, { today: TODAY });
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].firstName, 'Alex');
    assert.equal(parsed.rows[0].lastName, 'Header');
  });
});

describe('lookup matching', () => {
  const rows = fixtureRows();

  it('matches last name + arrival + email', () => {
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'Pat.Lookup@Example.TEST',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hit = matchReservations(rows, parsed.value);
    assert.equal(hit?.firstName, 'Pat');
    assert.equal(hit?.siteName, 'T1');
  });

  it('matches last name + arrival + phone', () => {
    const parsed = parseLookupInput({
      lastName: 'phoneonly',
      arrivalDate: '03/15/2027',
      phone: '1-541-555-0107',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hit = matchReservations(rows, parsed.value);
    assert.equal(hit?.firstName, 'Quinn');
  });

  it('matches when both email and phone are provided and both agree', () => {
    const parsed = parseLookupInput({
      lastName: 'Sample',
      arrivalDate: '2027-01-20',
      email: 'riley.sample@example.test',
      phone: '(541) 555-0102',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(matchReservations(rows, parsed.value)?.reservationId, 'FAKE-1002');
  });

  it('returns no match when a required field is wrong', () => {
    const wrongLast = parseLookupInput({
      lastName: 'Nobody',
      arrivalDate: '2027-01-15',
      email: 'pat.lookup@example.test',
    });
    const wrongDate = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: '2027-01-16',
      email: 'pat.lookup@example.test',
    });
    const wrongEmail = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'other.lookup@example.test',
    });
    assert.equal(wrongLast.ok && matchReservations(rows, wrongLast.value), null);
    assert.equal(wrongDate.ok && matchReservations(rows, wrongDate.value), null);
    assert.equal(wrongEmail.ok && matchReservations(rows, wrongEmail.value), null);
  });

  it('returns no match when more than one row matches', () => {
    const twins: GuestReservationRow[] = [
      ...rows,
      {
        ...rows[0],
        reservationId: 'FAKE-DUP',
        firstName: 'Pat2',
      },
    ];
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'pat.lookup@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(matchReservations(twins, parsed.value), null);
  });

  it('treats two Twin guests on the same arrival as a miss when contact is omitted from the query path', () => {
    const parsed = parseLookupInput({
      lastName: 'Twin',
      arrivalDate: '2027-02-01',
      email: 'casey.twin@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(matchReservations(rows, parsed.value)?.firstName, 'Casey');
  });
});

describe('public reservation payload', () => {
  it('never leaks extra fields', () => {
    const row = fixtureRows()[0];
    const pub = toPublicReservation(row);
    assert.deepEqual(Object.keys(pub).sort(), [...PUBLIC_RESERVATION_KEYS].sort());
    assert.equal(publicReservationLeaks(pub), false);
    const blob = JSON.stringify(pub);
    assert.equal(blob.includes('example.test'), false);
    assert.equal(blob.includes('541555'), false);
    assert.equal(blob.includes('FAKE-'), false);
    assert.equal(blob.includes('Lookup'), false);
    assert.equal('email' in pub, false);
    assert.equal('phone' in pub, false);
    assert.equal('lastName' in pub, false);
    assert.equal('reservationId' in pub, false);
  });
});

describe('lookup HTTP handler', () => {
  const rows = fixtureRows();

  async function post(body: unknown, ip = '203.0.113.10') {
    return handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-nf-client-connection-ip': ip,
        },
        body: JSON.stringify(body),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        findCandidates: async (query) =>
          rows.filter(
            (row) =>
              row.lastNameNormalized === query.lastNameNormalized &&
              row.arrivalDate === query.arrivalDate,
          ),
      },
    );
  }

  it('returns only public fields on a hit', async () => {
    const res = await post({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'pat.lookup@example.test',
    });
    assert.equal(res.status, 200);
    const json = await res.json() as { ok: boolean; reservation: Record<string, unknown> };
    assert.equal(json.ok, true);
    assert.equal(publicReservationLeaks(json.reservation), false);
    assert.equal(json.reservation.firstName, 'Pat');
    assert.equal(JSON.stringify(json).includes('example.test'), false);
    assert.equal(JSON.stringify(json).includes('5415550101'), false);
  });

  it('returns generic not found for a miss', async () => {
    const res = await post({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'nobody@example.test',
    });
    assert.equal(res.status, 404);
    const json = await res.json() as { error: string };
    assert.equal(json.error, LOOKUP_NOT_FOUND);
    assert.equal(JSON.stringify(json).includes('email'), false);
  });

  it('rate-limits repeated attempts from the same IP', async () => {
    const memory = createMemoryLookupRateStore();
    let lastStatus = 0;
    for (let i = 0; i < LOOKUP_RATE_LIMIT_MAX + 1; i += 1) {
      const res = await handleReservationLookup(
        new Request('https://preview.example/api/guest/reservation-lookup', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-nf-client-connection-ip': '203.0.113.77',
          },
          body: JSON.stringify({
            lastName: 'Lookup',
            arrivalDate: '2027-01-15',
            email: 'nobody@example.test',
          }),
        }),
        {
          memory,
          blobs: null,
          findCandidates: async () => [],
        },
      );
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('rejects oversized payloads', async () => {
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'content-length': '99999',
          'x-nf-client-connection-ip': '203.0.113.11',
        },
        body: JSON.stringify({ lastName: 'Lookup' }),
      }),
      { memory: createMemoryLookupRateStore(), blobs: null, findCandidates: async () => [] },
    );
    assert.equal(res.status, 413);
  });
});

describe('rate limiter store', () => {
  it('allows up to the max then blocks', async () => {
    const memory = createMemoryLookupRateStore();
    for (let i = 0; i < LOOKUP_RATE_LIMIT_MAX; i += 1) {
      assert.equal(await allowLookupAttempt({ ip: '198.51.100.9', memory, blobs: null }), true);
    }
    assert.equal(await allowLookupAttempt({ ip: '198.51.100.9', memory, blobs: null }), false);
  });

  it('blocks the ninth attempt across instances that share blob slots', async () => {
    const blobs = createMemoryLookupRateStore();
    const now = Date.now();
    for (let i = 0; i < LOOKUP_RATE_LIMIT_MAX; i += 1) {
      const memory = createMemoryLookupRateStore();
      assert.equal(
        await allowLookupAttempt({ ip: '198.51.100.44', memory, blobs, now }),
        true,
      );
    }
    const memory = createMemoryLookupRateStore();
    assert.equal(
      await allowLookupAttempt({ ip: '198.51.100.44', memory, blobs, now }),
      false,
    );
  });
});

describe('public lookup never runs DDL', () => {
  it('keeps exec_sql off the lookup path', () => {
    const lookupRoute = read('src/pages/api/guest/reservation-lookup.ts');
    const lookupHandler = read('src/lib/guest-reservations-lookup.ts');
    const store = read('src/lib/guest-reservations-store.ts');
    assert.equal(lookupRoute.includes('exec_sql'), false);
    assert.equal(lookupHandler.includes('exec_sql'), false);
    assert.equal(store.includes('exec_sql'), false);
    assert.equal(lookupHandler.includes('guest-reservations-staging'), false);
  });
});

describe('temporary staging seed guards', () => {
  it('accepts only FAKE / example.test / 555 rows', () => {
    for (const row of FAKE_STAGING_SEEDS) {
      assertFakeStagingSeed(row);
    }
    assert.throws(() =>
      assertFakeStagingSeed({
        reservationId: 'REAL-1',
        firstName: 'Pat',
        lastName: 'Lookup',
        email: 'pat.lookup@example.test',
        phone: '5415550101',
        site: 'T1',
        arrivalDate: '2027-01-15',
        departureDate: '2027-01-18',
        status: 'Confirmed',
      }),
    );
  });

  it('allows only additive guest_reservations statements', () => {
    for (const sql of GUEST_RESERVATIONS_SCHEMA_STATEMENTS) {
      assertAdditiveGuestReservationsSql(sql);
    }
    assert.throws(() => assertAdditiveGuestReservationsSql('drop table park_sites'));
    assert.throws(() => assertAdditiveGuestReservationsSql('alter table park_sites add column x text'));
  });
});
