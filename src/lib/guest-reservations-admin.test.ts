import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFireflyCsv, type GuestReservationRow } from './guest-reservations.ts';
import {
  fillEmailsFromGuests,
  handleAdminReservationsSearch,
  parseReservationGuestsCsv,
  searchStaffRows,
  staffReservationMatches,
} from './guest-reservations-admin.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TODAY = new Date('2026-12-30T12:00:00Z');

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function fixtureRows(): GuestReservationRow[] {
  return parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-fake.csv'), { today: TODAY }).rows;
}

function row(partial: Partial<GuestReservationRow> & Pick<GuestReservationRow, 'reservationId' | 'firstName' | 'lastName'>): GuestReservationRow {
  return {
    firstNameNormalized: partial.firstName.toLowerCase(),
    lastNameNormalized: partial.lastName.toLowerCase(),
    emailNormalized: null,
    phoneNormalized: null,
    siteName: 'T1',
    arrivalDate: '2027-01-15',
    departureDate: '2027-01-18',
    status: 'Confirmed',
    ...partial,
  };
}

describe('staff reservation search auth', () => {
  it('returns 401 when the request is unauthenticated', async () => {
    const res = await handleAdminReservationsSearch(
      new Request('https://preview.example/api/admin/reservations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: 'Lookup' }),
      }),
      {
        verifyUser: async () => null,
        search: async () => {
          throw new Error('search should not run');
        },
      },
    );
    assert.equal(res.status, 401);
    const json = await res.json() as { error: string };
    assert.equal(json.error, 'Authentication required');
  });

  it('returns 403 for a signed-in viewer', async () => {
    const res = await handleAdminReservationsSearch(
      new Request('https://preview.example/api/admin/reservations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: 'Lookup' }),
      }),
      {
        verifyUser: async () => ({ role: 'viewer' }),
        search: async () => {
          throw new Error('search should not run');
        },
      },
    );
    assert.equal(res.status, 403);
  });

  it('lets an editor search without logging the query text', async () => {
    const logs: string[] = [];
    const original = console.info;
    console.info = (...args: unknown[]) => {
      logs.push(args.map(String).join(' '));
    };
    try {
      const res = await handleAdminReservationsSearch(
        new Request('https://preview.example/api/admin/reservations', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ q: 'pat.lookup@example.test' }),
        }),
        {
          verifyUser: async () => ({ role: 'editor' }),
          search: async (query) => searchStaffRows(fixtureRows(), query, '2026-12-30T00:00:00Z'),
        },
      );
      assert.equal(res.status, 200);
      const json = await res.json() as { rows: Array<{ lastName: string; lookupCode: string }> };
      assert.equal(json.rows.length, 1);
      assert.equal(json.rows[0].lastName, 'Lookup');
      assert.equal(logs.some((line) => line.includes('pat.lookup@example.test')), false);
      assert.equal(logs.some((line) => line.includes('Lookup')), false);
    } finally {
      console.info = original;
    }
  });
});

describe('staff reservation search matching', () => {
  const rows = fixtureRows();

  it('matches last name, first name, email, phone digits, site, and lookup code', () => {
    const pat = rows.find((item) => item.reservationId === 'FAKE-1001');
    assert.ok(pat);
    assert.equal(staffReservationMatches(pat!, 'Lookup'), true);
    assert.equal(staffReservationMatches(pat!, 'Pat'), true);
    assert.equal(staffReservationMatches(pat!, 'pat.lookup@example.test'), true);
    assert.equal(staffReservationMatches(pat!, '(541) 555-0101'), true);
    assert.equal(staffReservationMatches(pat!, 'T1'), true);
    assert.equal(staffReservationMatches(pat!, 'FAKE-1001'), true);
    assert.equal(staffReservationMatches(pat!, 'Nobody'), false);
  });

  it('filters by arrival date range and paginates at 50', () => {
    const many = Array.from({ length: 60 }, (_, i) =>
      row({
        reservationId: `FAKE-PAGE-${i}`,
        firstName: 'Pat',
        lastName: 'Lookup',
        emailNormalized: 'pat.lookup@example.test',
        arrivalDate: `2027-08-${String((i % 28) + 1).padStart(2, '0')}`,
        departureDate: `2027-09-${String((i % 28) + 1).padStart(2, '0')}`,
      }),
    );
    const page1 = searchStaffRows(many, { q: 'Lookup', from: '2027-08-01', to: '2027-08-31', page: 1 });
    const page2 = searchStaffRows(many, { q: 'Lookup', from: '2027-08-01', to: '2027-08-31', page: 2 });
    assert.equal(page1.pageSize, 50);
    assert.equal(page1.rows.length, 50);
    assert.equal(page1.total, 60);
    assert.equal(page2.rows.length, 10);
    const ranged = searchStaffRows(rows, { q: '', from: '2027-01-15', to: '2027-01-15', page: 1 });
    assert.equal(ranged.rows.every((item) => item.arrivalDate === '2027-01-15'), true);
  });
});

describe('Reservation Guests email join', () => {
  it('parses the guests fixture and ignores address columns', () => {
    const parsed = parseReservationGuestsCsv(read('src/lib/fixtures/firefly-reservation-guests-fake.csv'));
    assert.deepEqual(parsed.missingColumns, []);
    assert.equal(parsed.guests.length, 4);
    const blob = JSON.stringify(parsed.guests);
    assert.equal(blob.includes('Fake St'), false);
    assert.equal(blob.includes('Terrebonne'), false);
    assert.equal(blob.includes('97760'), false);
  });

  it('strips spreadsheet formula prefixes from guest names', () => {
    const csv = [
      'First,Last,Email,Phone',
      '=Pat,+Lookup,pat.lookup@example.test,5415550101',
    ].join('\n');
    const parsed = parseReservationGuestsCsv(csv);
    assert.equal(parsed.guests.length, 1);
    assert.equal(parsed.guests[0].firstNameNormalized, 'pat');
    assert.equal(parsed.guests[0].lastNameNormalized, 'lookup');
  });

  it('fills email when the name match is unique', () => {
    const guests = parseReservationGuestsCsv(read('src/lib/fixtures/firefly-reservation-guests-fake.csv')).guests;
    const reservation = row({
      reservationId: 'FAKE-JOIN-1',
      firstName: 'Pat',
      lastName: 'Lookup',
      phoneNormalized: '5415550101',
    });
    const joined = fillEmailsFromGuests([reservation], guests);
    assert.equal(joined.filled, 1);
    assert.equal(joined.rows[0].emailNormalized, 'pat.lookup@example.test');
  });

  it('does not fill email for ambiguous same-name guests without a confirming phone', () => {
    const guests = parseReservationGuestsCsv(read('src/lib/fixtures/firefly-reservation-guests-fake.csv')).guests;
    const reservation = row({
      reservationId: 'FAKE-JOIN-2',
      firstName: 'Alex',
      lastName: 'Twin',
    });
    const joined = fillEmailsFromGuests([reservation], guests);
    assert.equal(joined.filled, 0);
    assert.equal(joined.skippedAmbiguous, 1);
    assert.equal(joined.rows[0].emailNormalized, null);
  });

  it('fills email for same-name guests when the phone confirms one row', () => {
    const guests = parseReservationGuestsCsv(read('src/lib/fixtures/firefly-reservation-guests-fake.csv')).guests;
    const reservation = row({
      reservationId: 'FAKE-JOIN-3',
      firstName: 'Alex',
      lastName: 'Twin',
      phoneNormalized: '5415550192',
    });
    const joined = fillEmailsFromGuests([reservation], guests);
    assert.equal(joined.filled, 1);
    assert.equal(joined.rows[0].emailNormalized, 'alex.two@example.test');
  });

  it('does not fill a unique name when both phones are present and disagree', () => {
    const guests = parseReservationGuestsCsv(read('src/lib/fixtures/firefly-reservation-guests-fake.csv')).guests;
    const reservation = row({
      reservationId: 'FAKE-JOIN-4',
      firstName: 'Pat',
      lastName: 'Lookup',
      phoneNormalized: '5415550000',
    });
    const joined = fillEmailsFromGuests([reservation], guests);
    assert.equal(joined.filled, 0);
    assert.equal(joined.rows[0].emailNormalized, null);
  });
});

describe('staff search route stays off public lookup', () => {
  it('does not log search terms in the admin handler source', () => {
    const handler = read('src/lib/guest-reservations-admin.ts');
    const route = read('src/pages/api/admin/reservations.ts');
    assert.equal(handler.includes('console.info(\'[admin-reservations] search\')'), true);
    assert.equal(handler.includes('console.info(query'), false);
    assert.equal(route.includes('exec_sql'), false);
  });
});
