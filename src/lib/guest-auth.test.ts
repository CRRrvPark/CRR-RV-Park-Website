import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  adminUserFromRecords,
  allowGuestCodeRequest,
  GUEST_CODE_RATE_MAX_EMAIL,
  GUEST_CODE_RATE_MAX_IP,
  GUEST_CODE_SENT_MESSAGE,
  isAllowedGuestOrigin,
  jwtMetadataRole,
  publicStaysForVerifiedEmail,
  staysForVerifiedEmail,
  verifiedGuestEmail,
} from './guest-auth.ts';
import { handleGuestCodeRequest, handleGuestStays } from './guest-auth-http.ts';
import { parseGuestSigninEnabled } from './guest-auth-public.ts';
import {
  createMemoryLookupRateStore,
  parseFireflyCsv,
  publicReservationLeaks,
  type GuestReservationRow,
} from './guest-reservations.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const TODAY = new Date('2026-12-30T12:00:00Z');
const TODAY_ISO = '2026-12-30';

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function fixtureRows(): GuestReservationRow[] {
  return parseFireflyCsv(read('src/lib/fixtures/firefly-reservations-fake.csv'), { today: TODAY }).rows;
}

describe('guest email match', () => {
  const rows = fixtureRows();

  it('matches current and upcoming stays to the verified email only', () => {
    const jamie = staysForVerifiedEmail(rows, 'Jamie.Repeat@Example.TEST', TODAY_ISO);
    assert.deepEqual(
      jamie.map((row) => row.reservationId),
      ['FAKE-1101', 'FAKE-1102', 'FAKE-1103'],
    );
    assert.equal(jamie.some((row) => row.reservationId === 'FAKE-1100'), false);

    const pat = publicStaysForVerifiedEmail(rows, 'pat.lookup@example.test', TODAY_ISO);
    assert.equal(pat.length, 1);
    assert.equal(pat[0].firstName, 'Pat');
    assert.equal(pat[0].site, 'T1');
    assert.equal(publicReservationLeaks(pat[0]), false);
  });

  it('does not leak another guest’s stays across emails', () => {
    const casey = staysForVerifiedEmail(rows, 'casey.twin@example.test', TODAY_ISO);
    const jordan = staysForVerifiedEmail(rows, 'jordan.twin@example.test', TODAY_ISO);
    assert.equal(casey.length, 1);
    assert.equal(jordan.length, 1);
    assert.equal(casey[0].firstName, 'Casey');
    assert.equal(jordan[0].firstName, 'Jordan');
    assert.equal(casey[0].reservationId === jordan[0].reservationId, false);

    const caseyPublic = publicStaysForVerifiedEmail(rows, 'casey.twin@example.test', TODAY_ISO);
    const blob = JSON.stringify(caseyPublic);
    assert.equal(blob.includes('Jordan'), false);
    assert.equal(blob.includes('jordan.twin'), false);
    assert.equal(blob.includes('B4'), false);
    assert.equal(blob.includes('example.test'), false);
  });

  it('returns no stays for an unmatched verified email', () => {
    assert.equal(staysForVerifiedEmail(rows, 'nobody@example.test', TODAY_ISO).length, 0);
  });
});

describe('guest vs admin role separation', () => {
  it('never grants admin access from JWT metadata', () => {
    const guest = {
      id: 'guest-1',
      email: 'pat.lookup@example.test',
      email_confirmed_at: '2026-12-30T00:00:00Z',
      user_metadata: { role: 'owner' },
      app_metadata: { role: 'owner' },
    };
    assert.equal(jwtMetadataRole(guest), 'owner');
    assert.equal(adminUserFromRecords(guest, null), null);
    assert.equal(
      adminUserFromRecords(guest, {
        id: 'someone-else',
        email: 'staff@example.test',
        display_name: 'Staff',
        role: 'owner',
        is_active: true,
      }),
      null,
    );
  });

  it('reads staff roles only from an active app_users row', () => {
    const staff = {
      id: 'staff-1',
      email: 'editor@example.test',
      email_confirmed_at: '2026-12-30T00:00:00Z',
      user_metadata: { role: 'viewer' },
      app_metadata: { role: 'guest' },
    };
    const profile = adminUserFromRecords(staff, {
      id: 'staff-1',
      email: 'editor@example.test',
      display_name: 'Editor',
      role: 'editor',
      is_active: true,
    });
    assert.equal(profile?.role, 'editor');
    assert.equal(
      adminUserFromRecords(staff, {
        id: 'staff-1',
        email: 'editor@example.test',
        display_name: 'Editor',
        role: 'editor',
        is_active: false,
      }),
      null,
    );
  });

  it('requires a verified email before stay matching', () => {
    assert.equal(
      verifiedGuestEmail({
        id: 'guest-1',
        email: 'Pat.Lookup@Example.TEST',
        email_confirmed_at: null,
        confirmed_at: null,
      }),
      null,
    );
    assert.equal(
      verifiedGuestEmail({
        id: 'guest-1',
        email: 'Pat.Lookup@Example.TEST',
        email_confirmed_at: '2026-12-30T00:00:00Z',
      }),
      'pat.lookup@example.test',
    );
  });

  it('keeps admin auth on app_users and hardens staff RLS', () => {
    const auth = read('src/lib/auth.ts');
    const migration = read('supabase/migrations/20261231_guest_auth_rls.sql');
    const stays = read('src/pages/api/guest/stays.ts');
    assert.match(auth, /adminUserFromRecords/);
    assert.match(auth, /from\('app_users'\)/);
    assert.equal(auth.includes('user_metadata'), false);
    assert.equal(auth.includes('app_metadata.role'), false);
    assert.match(migration, /current_user_role\(\) is not null/);
    assert.match(migration, /revoke all on table guest_reservations from anon, authenticated, public/);
    const hardened = read('supabase/migrations/20270101_guest_portal_security.sql');
    assert.match(hardened, /page_drafts_staff_select/);
    assert.match(hardened, /page_versions_staff_select/);
    assert.equal(/create policy[\s\S]*using \(true\)/.test(hardened), false);
    assert.match(hardened, /revoke all on table guest_reservations from anon, authenticated, public/);
    assert.equal(migration.includes('auth.jwt()'), false);
    assert.match(stays, /handleGuestStays/);
    const guestUi = read('src/components/react/guest/GuestStaysCard.tsx');
    const home = read('src/components/react/guest/HomeTab.tsx');
    assert.match(guestUi, /crr-guest-auth|guestBrowserClient/);
    assert.match(home, /guestSigninEnabled\(\) \? <GuestStaysCard/);
    assert.equal(parseGuestSigninEnabled(undefined), false);
    assert.equal(parseGuestSigninEnabled(''), false);
    assert.equal(parseGuestSigninEnabled('true'), true);
    assert.equal(guestUi.includes('browserClient'), false);
    const guestClient = read('src/lib/guest-supabase.ts');
    assert.match(guestClient, /GUEST_AUTH_STORAGE_KEY/);
    const adminClient = read('src/lib/supabase.ts');
    assert.equal(adminClient.includes('crr-guest-auth'), false);
  });
});

describe('guest stays HTTP handler', () => {
  const rows = fixtureRows();

  async function stays(token: string | null, email: string | null, confirmed = true) {
    return handleGuestStays(
      new Request('https://preview.example/api/guest/stays', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      }),
      {
        getUser: async () =>
          email
            ? {
                id: `user-${email}`,
                email,
                email_confirmed_at: confirmed ? '2026-12-30T00:00:00Z' : null,
              }
            : null,
        findStays: async (wanted) => rows.filter((row) => row.emailNormalized === wanted),
      },
    );
  }

  it('returns only the signed-in guest stays', async () => {
    const res = await stays('token-pat', 'pat.lookup@example.test');
    assert.equal(res.status, 200);
    const json = await res.json() as { ok: boolean; reservations: Array<{ firstName: string; site: string }> };
    assert.equal(json.ok, true);
    assert.equal(json.reservations.length, 1);
    assert.equal(json.reservations[0].firstName, 'Pat');
    assert.equal(JSON.stringify(json).includes('Jamie'), false);
    assert.equal(JSON.stringify(json).includes('example.test'), false);
    assert.equal(JSON.stringify(json).includes('FAKE-'), false);
  });

  it('does not return another guest’s stays for a different session', async () => {
    const res = await stays('token-riley', 'riley.sample@example.test');
    const json = await res.json() as { reservations: Array<{ firstName: string; site: string }> };
    assert.equal(json.reservations.length, 1);
    assert.equal(json.reservations[0].firstName, 'Riley');
    assert.equal(json.reservations[0].site, 'A12');
    assert.equal(JSON.stringify(json).includes('Pat'), false);
    assert.equal(JSON.stringify(json).includes('T1'), false);
  });

  it('returns an empty list when the verified email has no current stays', async () => {
    const res = await stays('token-none', 'nobody@example.test');
    assert.equal(res.status, 200);
    const json = await res.json() as { ok: boolean; reservations: unknown[] };
    assert.equal(json.ok, true);
    assert.deepEqual(json.reservations, []);
  });

  it('rejects missing or unverified sessions', async () => {
    assert.equal((await stays(null, 'pat.lookup@example.test')).status, 401);
    assert.equal((await stays('token-pat', 'pat.lookup@example.test', false)).status, 401);
  });
});

describe('guest code request HTTP handler', () => {
  it('returns the same message for every valid email', async () => {
    const sent: string[] = [];
    async function post(email: string) {
      return handleGuestCodeRequest(
        new Request('https://preview.example/api/guest/auth/request-code', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-nf-client-connection-ip': '203.0.113.40',
            origin: 'https://preview.example',
          },
          body: JSON.stringify({ email }),
        }),
        {
          memory: createMemoryLookupRateStore(),
          blobs: null,
          signinEnabled: true,
          sendCode: async (value) => {
            sent.push(value);
          },
        },
      );
    }

    const known = await post('pat.lookup@example.test');
    const unknown = await post('nobody@example.test');
    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    const knownJson = await known.json() as { message: string };
    const unknownJson = await unknown.json() as { message: string };
    assert.equal(knownJson.message, GUEST_CODE_SENT_MESSAGE);
    assert.equal(unknownJson.message, GUEST_CODE_SENT_MESSAGE);
    assert.deepEqual(sent, ['pat.lookup@example.test', 'nobody@example.test']);
    assert.equal(JSON.stringify(knownJson).includes('reservation'), false);
  });

  it('rate-limits code requests per email', async () => {
    const memory = createMemoryLookupRateStore();
    let lastStatus = 0;
    for (let i = 0; i < GUEST_CODE_RATE_MAX_EMAIL + 1; i += 1) {
      const res = await handleGuestCodeRequest(
        new Request('https://preview.example/api/guest/auth/request-code', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-nf-client-connection-ip': `203.0.113.${50 + i}`,
          },
          body: JSON.stringify({ email: 'pat.lookup@example.test' }),
        }),
        { memory, blobs: null, signinEnabled: true, sendCode: async () => {} },
      );
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('rate-limits code requests per IP', async () => {
    const memory = createMemoryLookupRateStore();
    let lastStatus = 0;
    for (let i = 0; i < GUEST_CODE_RATE_MAX_IP + 1; i += 1) {
      const res = await handleGuestCodeRequest(
        new Request('https://preview.example/api/guest/auth/request-code', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-nf-client-connection-ip': '203.0.113.90',
          },
          body: JSON.stringify({ email: `guest${i}@example.test` }),
        }),
        { memory, blobs: null, signinEnabled: true, sendCode: async () => {} },
      );
      lastStatus = res.status;
    }
    assert.equal(lastStatus, 429);
  });

  it('returns 404 when guest sign-in is disabled', async () => {
    let sent = false;
    const res = await handleGuestCodeRequest(
      new Request('https://preview.example/api/guest/auth/request-code', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-nf-client-connection-ip': '203.0.113.41',
        },
        body: JSON.stringify({ email: 'pat.lookup@example.test' }),
      }),
      {
        memory: createMemoryLookupRateStore(),
        blobs: null,
        signinEnabled: false,
        sendCode: async () => {
          sent = true;
        },
      },
    );
    assert.equal(res.status, 404);
    assert.equal(sent, false);
  });
});

describe('guest code rate helper', () => {
  it('allows a first request and then blocks the same email', async () => {
    const memory = createMemoryLookupRateStore();
    for (let i = 0; i < GUEST_CODE_RATE_MAX_EMAIL; i += 1) {
      assert.equal(
        await allowGuestCodeRequest({
          ip: `198.51.100.${i + 1}`,
          email: 'repeat@example.test',
          memory,
          blobs: null,
        }),
        true,
      );
    }
    assert.equal(
      await allowGuestCodeRequest({
        ip: '198.51.100.80',
        email: 'repeat@example.test',
        memory,
        blobs: null,
      }),
      false,
    );
  });
});

describe('guest magic-link origin allow-list', () => {
  it('allows park hosts and this site’s Netlify previews only', () => {
    assert.equal(isAllowedGuestOrigin('https://www.crookedriverranchrv.com'), true);
    assert.equal(isAllowedGuestOrigin('https://deploy-preview-26--rvparksite.netlify.app'), true);
    assert.equal(isAllowedGuestOrigin('http://localhost:4321'), true);
    assert.equal(isAllowedGuestOrigin('https://evil.netlify.app'), false);
    assert.equal(isAllowedGuestOrigin('https://attacker--other.netlify.app'), false);
    assert.equal(isAllowedGuestOrigin('https://evil.example'), false);
  });
});

describe('guest auth never logs secrets', () => {
  it('keeps emails and codes out of log lines', () => {
    const files = [
      'src/lib/guest-auth-http.ts',
      'src/lib/guest-auth-store.ts',
      'src/pages/api/guest/auth/request-code.ts',
      'src/pages/api/guest/stays.ts',
    ];
    for (const rel of files) {
      const src = read(rel);
      assert.equal(/console\.(info|log|error)\([^)]*email/.test(src), false, rel);
      assert.equal(/console\.(info|log|error)\([^)]*(token|otp|parsed\.email)/.test(src), false, rel);
      assert.equal(src.includes('exec_sql'), false, rel);
    }
  });
});
