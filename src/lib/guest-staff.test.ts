import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleAdminReservationsSearch, searchStaffRows, toStaffReservation } from './guest-reservations-admin.ts';
import { parseFireflyCsv, toPublicReservation, publicReservationLeaks, type GuestReservationRow } from './guest-reservations.ts';
import { handleStaffSession } from './guest-staff-http.ts';
import {
  guestStayCardLeaksStaffFields,
  isGuestStaffRole,
  staffSearchBody,
  staffStayExtras,
  staffStayToGuestCard,
} from './guest-staff.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TODAY = new Date('2026-12-30T12:00:00Z');

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function fixtureRows(): GuestReservationRow[] {
  return parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-fake.csv'), { today: TODAY }).rows;
}

describe('staff mode auth', () => {
  it('treats only active owner and editor roles as staff', () => {
    assert.equal(isGuestStaffRole('owner'), true);
    assert.equal(isGuestStaffRole('editor'), true);
    assert.equal(isGuestStaffRole('contributor'), false);
    assert.equal(isGuestStaffRole('viewer'), false);
    assert.equal(isGuestStaffRole(null), false);
  });

  it('returns 401 when a guest JWT hits staff search', async () => {
    const res = await handleAdminReservationsSearch(
      new Request('https://preview.example/api/admin/reservations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: 'Bearer guest-jwt-without-app-users',
        },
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
  });

  it('returns 401 when a guest JWT hits the staff session probe', async () => {
    const res = await handleStaffSession(
      new Request('https://preview.example/api/guest/staff-session', {
        headers: { authorization: 'Bearer guest-jwt-without-app-users' },
      }),
      { verifyUser: async () => null },
    );
    assert.equal(res.status, 401);
  });

  it('lets an editor pass the staff session probe', async () => {
    const res = await handleStaffSession(
      new Request('https://preview.example/api/guest/staff-session', {
        headers: { authorization: 'Bearer staff-jwt' },
      }),
      { verifyUser: async () => ({ role: 'editor' }) },
    );
    assert.equal(res.status, 200);
    const json = await res.json() as { staff: boolean; role: string };
    assert.equal(json.staff, true);
    assert.equal(json.role, 'editor');
  });
});

describe('staff stay cards from mocked data', () => {
  it('shows staff-only extra fields on the same guest stay card', () => {
    const row = fixtureRows().find((item) => item.reservationId === 'FAKE-1001');
    assert.ok(row);
    const staff = toStaffReservation(row!);
    const card = staffStayToGuestCard(staff);
    const extras = staffStayExtras(staff);
    assert.equal(card.firstName, 'Pat');
    assert.equal(card.site, 'T1');
    assert.equal(card.status, 'Confirmed');
    assert.equal(extras.fullName, 'Pat Lookup');
    assert.equal(extras.phone, '5415550101');
    assert.equal(extras.email, 'pat.lookup@example.test');
    assert.equal(extras.lookupCode, 'FAKE-1001');
    assert.equal(extras.status, 'Confirmed');
  });

  it('pages mocked staff results at 50', () => {
    const many = Array.from({ length: 60 }, (_, i) => ({
      ...fixtureRows()[0],
      reservationId: `FAKE-PAGE-${i}`,
      lastName: 'Lookup',
      lastNameNormalized: 'lookup',
      arrivalDate: `2027-08-${String((i % 28) + 1).padStart(2, '0')}`,
    }));
    const page1 = searchStaffRows(many, { q: 'Lookup', from: null, to: null, page: 1 });
    assert.equal(page1.pageSize, 50);
    assert.equal(page1.rows.length, 50);
    assert.equal(page1.total, 60);
  });
});

describe('guest view stays unchanged', () => {
  it('keeps the public stay card free of staff fields', () => {
    const row = fixtureRows().find((item) => item.reservationId === 'FAKE-1001');
    assert.ok(row);
    const pub = toPublicReservation(row!);
    assert.equal(publicReservationLeaks(pub), false);
    assert.equal(guestStayCardLeaksStaffFields(pub), false);
    assert.equal('lastName' in pub, false);
    assert.equal('email' in pub, false);
    assert.equal('phone' in pub, false);
    assert.equal('lookupCode' in pub, false);
  });

  it('keeps the guest lookup form on last name plus email or phone', () => {
    const guest = read('src/components/react/guest/FindReservationCard.tsx');
    const home = read('src/components/react/guest/HomeTab.tsx');
    const app = read('src/components/react/guest/GuestApp.tsx');
    assert.match(guest, /Find my reservation/);
    assert.match(guest, /name="lastName"/);
    assert.match(guest, /required/);
    assert.match(guest, /\/api\/guest\/reservation-lookup/);
    assert.equal(guest.includes('Authorization'), false);
    assert.equal(guest.includes('Please sign in with My stays'), false);
    assert.equal(guest.includes('/api/admin/reservations'), false);
    assert.equal(guest.includes('lookupCode'), false);
    assert.match(home, /staffToken \? <StaffLookupCard/);
    assert.match(home, /<FindReservationCard \/>/);
    assert.match(app, /Staff sign in/);
    assert.match(app, /Staff mode ·/);
    assert.equal(app.includes('/admin'), false);
    const css = read('public/styles/guest.css');
    assert.match(css, /\.gp-sheet-backdrop\{[^}]*z-index:\s*220/);
  });
});

describe('staff search stays on the admin API', () => {
  it('posts staff lookup to /api/admin/reservations and does not log search terms', () => {
    const staffCard = read('src/components/react/guest/StaffLookupCard.tsx');
    const helpers = read('src/lib/guest-staff.ts');
    const session = read('src/lib/guest-staff-http.ts');
    assert.match(staffCard, /STAFF_SEARCH_PATH/);
    assert.match(helpers, /\/api\/admin\/reservations/);
    assert.equal(staffCard.includes('console.'), false);
    assert.equal(session.includes('console.'), false);
    assert.equal(staffCard.includes('reservation-lookup'), false);
    const body = staffSearchBody('Pat', '2027-01-15', 2);
    assert.deepEqual(body, { q: 'Pat', from: '2027-01-15', to: '2027-01-15', page: 2 });
  });

  it('does not enter staff mode from a leftover admin session alone', () => {
    const client = read('src/lib/guest-staff-client.ts');
    const sheet = read('src/components/react/guest/StaffSignInSheet.tsx');
    const stays = read('src/components/react/guest/GuestStaysCard.tsx');
    const app = read('src/components/react/guest/GuestApp.tsx');
    assert.match(client, /crr-guest-staff-armed/);
    assert.match(client, /staffSessionArmed/);
    assert.match(client, /sessionStorage/);
    assert.match(sheet, /armStaffSession/);
    assert.match(stays, /signOutStaffSession/);
    assert.match(app, /signOutStaffSession\(\)/);
    assert.match(client, /browserClient\(\)\.auth\.signOut/);
    assert.match(client, /guestBrowserClient\(\)\.auth\.signOut/);
  });

  it('keeps /admin/reservations as a working staff page', () => {
    const page = read('src/pages/admin/reservations.astro');
    const admin = read('src/components/react/ReservationsAdmin.tsx');
    assert.match(page, /ReservationsAdmin/);
    assert.match(admin, /\/api\/admin\/reservations/);
  });
});
