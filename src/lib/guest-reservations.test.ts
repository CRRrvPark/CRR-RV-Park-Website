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
  LOOKUP_MAX_RESULTS,
  matchReservations,
  neutralizeCsvFormula,
  normalizeDate,
  normalizeEmail,
  normalizeName,
  normalizePhone,
  parseFireflyCsv,
  parseLookupInput,
  PUBLIC_RESERVATION_KEYS,
  publicReservationLeaks,
  publicReservationRef,
  toPublicReservation,
  type GuestReservationRow,
} from './guest-reservations.ts';
import { handleReservationLookup } from './guest-reservations-lookup.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TODAY = new Date('2026-12-30T12:00:00Z');
const TODAY_ISO = '2026-12-30';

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
    assert.equal(parsed.rows.length, 9);
    assert.ok(parsed.cancelledIds.includes('FAKE-1005'));
    assert.ok(parsed.cancelledIds.includes('FAKE-1006'));
    assert.ok(parsed.rows.some((row) => row.reservationId === 'FAKE-1101'));
    assert.ok(parsed.rows.some((row) => row.reservationId === 'FAKE-1100'));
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

  it('strips spreadsheet formula prefixes from imported names', () => {
    assert.equal(neutralizeCsvFormula('=Pat'), 'Pat');
    assert.equal(neutralizeCsvFormula('+cmd'), 'cmd');
    const csv = [
      'Reservation Number,First Name,Last Name,Email,Phone,Unit,Arrival Date,Departure Date,Status',
      'FAKE-3002,=Pat,+Lookup,pat.lookup@example.test,5415550101,T1,2027-01-15,2027-01-18,Confirmed',
    ].join('\n');
    const parsed = parseFireflyCsv(csv, { today: TODAY });
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0].firstName, 'Pat');
    assert.equal(parsed.rows[0].lastName, 'Lookup');
  });
});

describe('lookup matching', () => {
  const rows = fixtureRows();

  it('allows a missing arrival date', () => {
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      email: 'Pat.Lookup@Example.TEST',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.value.arrivalDate, null);
  });

  it('rejects an invalid supplied arrival date', () => {
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: 'not-a-date',
      email: 'pat.lookup@example.test',
    });
    assert.equal(parsed.ok, false);
  });

  it('matches last name + email without an arrival date', () => {
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      email: 'Pat.Lookup@Example.TEST',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].firstName, 'Pat');
    assert.equal(hits[0].siteName, 'T1');
  });

  it('matches last name + arrival + email', () => {
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      arrivalDate: '2027-01-15',
      email: 'Pat.Lookup@Example.TEST',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].firstName, 'Pat');
    assert.equal(hits[0].siteName, 'T1');
  });

  it('matches last name + phone without an arrival date', () => {
    const parsed = parseLookupInput({
      lastName: 'phoneonly',
      phone: '1-541-555-0107',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].firstName, 'Quinn');
  });

  it('matches last name + arrival + phone', () => {
    const parsed = parseLookupInput({
      lastName: 'phoneonly',
      arrivalDate: '03/15/2027',
      phone: '1-541-555-0107',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].firstName, 'Quinn');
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
    assert.equal(matchReservations(rows, parsed.value, TODAY_ISO)[0]?.reservationId, 'FAKE-1002');
  });

  it('returns every current and upcoming stay for a guest with several reservations', () => {
    const parsed = parseLookupInput({
      lastName: 'Repeat',
      email: 'jamie.repeat@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.deepEqual(
      hits.map((row) => row.reservationId),
      ['FAKE-1101', 'FAKE-1102', 'FAKE-1103'],
    );
    assert.equal(hits.some((row) => row.reservationId === 'FAKE-1100'), false);
  });

  it('narrows a multi-stay guest when an arrival date is given', () => {
    const parsed = parseLookupInput({
      lastName: 'Repeat',
      arrivalDate: '2027-05-01',
      phone: '5415550111',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].reservationId, 'FAKE-1102');
  });

  it('excludes past reservations whose departure is before today', () => {
    const parsed = parseLookupInput({
      lastName: 'Repeat',
      arrivalDate: '2026-12-18',
      email: 'jamie.repeat@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(matchReservations(rows, parsed.value, TODAY_ISO).length, 0);
  });

  it('caps results at the lookup maximum', () => {
    const extras: GuestReservationRow[] = Array.from({ length: 12 }, (_, i) => ({
      ...rows[0],
      reservationId: `FAKE-CAP-${i}`,
      arrivalDate: `2027-07-${String(i + 1).padStart(2, '0')}`,
      departureDate: `2027-07-${String(i + 2).padStart(2, '0')}`,
    }));
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      email: 'pat.lookup@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations([...rows, ...extras], parsed.value, TODAY_ISO);
    assert.equal(hits.length, LOOKUP_MAX_RESULTS);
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
      email: 'other.lookup@example.test',
    });
    assert.equal(wrongLast.ok && matchReservations(rows, wrongLast.value, TODAY_ISO).length, 0);
    assert.equal(wrongDate.ok && matchReservations(rows, wrongDate.value, TODAY_ISO).length, 0);
    assert.equal(wrongEmail.ok && matchReservations(rows, wrongEmail.value, TODAY_ISO).length, 0);
  });

  it('returns every matching stay when more than one row matches the same contact', () => {
    const twins: GuestReservationRow[] = [
      ...rows,
      {
        ...rows[0],
        reservationId: 'FAKE-DUP',
        firstName: 'Pat2',
        arrivalDate: '2027-08-01',
        departureDate: '2027-08-03',
      },
    ];
    const parsed = parseLookupInput({
      lastName: 'Lookup',
      email: 'pat.lookup@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(twins, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 2);
    assert.equal(hits[0].reservationId, 'FAKE-1001');
    assert.equal(hits[1].reservationId, 'FAKE-DUP');
  });

  it('keeps Twin guests separate by email even on the same arrival', () => {
    const parsed = parseLookupInput({
      lastName: 'Twin',
      arrivalDate: '2027-02-01',
      email: 'casey.twin@example.test',
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const hits = matchReservations(rows, parsed.value, TODAY_ISO);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].firstName, 'Casey');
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
    assert.equal(pub.id, publicReservationRef(row.reservationId));
    assert.notEqual(pub.id, row.reservationId);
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
          authorization: 'Bearer guest-token',
          'x-nf-client-connection-ip': ip,
        },
        body: JSON.stringify(body),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => ({
          id: 'guest-pat',
          email: 'pat.lookup@example.test',
          email_confirmed_at: '2026-12-30T00:00:00Z',
        }),
        findCandidates: async (query) =>
          rows.filter((row) => {
            if (row.lastNameNormalized !== query.lastNameNormalized) return false;
            if (query.arrivalDate && row.arrivalDate !== query.arrivalDate) return false;
            if (query.emailNormalized && row.emailNormalized !== query.emailNormalized) return false;
            if (query.phoneNormalized && row.phoneNormalized !== query.phoneNormalized) return false;
            return true;
          }),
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
    const json = await res.json() as { ok: boolean; reservations: Record<string, unknown>[] };
    assert.equal(json.ok, true);
    assert.equal(json.reservations.length, 1);
    assert.equal(publicReservationLeaks(json.reservations[0]), false);
    assert.equal(json.reservations[0].firstName, 'Pat');
    assert.equal(JSON.stringify(json).includes('example.test'), false);
    assert.equal(JSON.stringify(json).includes('5415550101'), false);
    assert.equal(JSON.stringify(json).includes('FAKE-'), false);
  });

  it('returns every upcoming stay when no arrival date is given', async () => {
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer guest-token',
          'x-nf-client-connection-ip': '203.0.113.10',
        },
        body: JSON.stringify({
          lastName: 'Repeat',
          email: 'jamie.repeat@example.test',
        }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => ({
          id: 'guest-jamie',
          email: 'jamie.repeat@example.test',
          email_confirmed_at: '2026-12-30T00:00:00Z',
        }),
        findCandidates: async (query) =>
          rows.filter((row) => {
            if (row.lastNameNormalized !== query.lastNameNormalized) return false;
            if (query.emailNormalized && row.emailNormalized !== query.emailNormalized) return false;
            return true;
          }),
      },
    );
    assert.equal(res.status, 200);
    const json = await res.json() as { ok: boolean; reservations: Array<{ site: string; id: string }> };
    assert.equal(json.ok, true);
    assert.deepEqual(
      json.reservations.map((stay) => stay.site),
      ['T2', 'A9', 'B7'],
    );
    for (const stay of json.reservations) {
      assert.equal(publicReservationLeaks(stay), false);
      assert.equal(stay.id.includes('FAKE-'), false);
    }
    assert.equal(JSON.stringify(json).includes('example.test'), false);
    assert.equal(JSON.stringify(json).includes('5415550111'), false);
    assert.equal(JSON.stringify(json).includes('FAKE-'), false);
  });

  it('excludes a past stay from the HTTP response', async () => {
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer guest-token',
          'x-nf-client-connection-ip': '203.0.113.10',
        },
        body: JSON.stringify({
          lastName: 'Repeat',
          arrivalDate: '2026-12-18',
          email: 'jamie.repeat@example.test',
        }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => ({
          id: 'guest-jamie',
          email: 'jamie.repeat@example.test',
          email_confirmed_at: '2026-12-30T00:00:00Z',
        }),
        findCandidates: async () => rows,
      },
    );
    assert.equal(res.status, 404);
    const json = await res.json() as { error: string };
    assert.equal(json.error, LOOKUP_NOT_FOUND);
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

  it('rejects unauthenticated lookup before any reservation read', async () => {
    let searched = false;
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-nf-client-connection-ip': '203.0.113.12',
        },
        body: JSON.stringify({
          lastName: 'Lookup',
          email: 'pat.lookup@example.test',
        }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => {
          throw new Error('unauthenticated lookup must not verify a missing token');
        },
        findCandidates: async () => {
          searched = true;
          return rows;
        },
      },
    );
    assert.equal(res.status, 401);
    assert.equal(searched, false);
  });

  it('does not return another guest stay to a signed-in caller', async () => {
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer guest-token',
          'x-nf-client-connection-ip': '203.0.113.13',
        },
        body: JSON.stringify({
          lastName: 'Lookup',
          email: 'pat.lookup@example.test',
        }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => ({
          id: 'guest-riley',
          email: 'riley.sample@example.test',
          email_confirmed_at: '2026-12-30T00:00:00Z',
        }),
        findCandidates: async () => rows,
      },
    );
    assert.equal(res.status, 404);
    const json = await res.json() as { error: string };
    assert.equal(json.error, LOOKUP_NOT_FOUND);
    assert.equal(JSON.stringify(json).includes('Pat'), false);
  });

  it('does not look up a different email than the signed-in address', async () => {
    let searched = false;
    const res = await handleReservationLookup(
      new Request('https://preview.example/api/guest/reservation-lookup', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer guest-token',
          'x-nf-client-connection-ip': '203.0.113.14',
        },
        body: JSON.stringify({
          lastName: 'Lookup',
          email: 'pat.lookup@example.test',
        }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        getUser: async () => ({
          id: 'guest-riley',
          email: 'riley.sample@example.test',
          email_confirmed_at: '2026-12-30T00:00:00Z',
        }),
        findCandidates: async () => {
          searched = true;
          return rows;
        },
      },
    );
    assert.equal(res.status, 404);
    assert.equal(searched, false);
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
    assert.equal(lookupRoute.includes('reservations-staging-seed'), false);
    assert.equal(lookupHandler.includes('guest-reservations-staging-seed'), false);
  });
});
