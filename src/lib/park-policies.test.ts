import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import sharp from 'sharp';
import {
  captureAgreedPolicies,
  decodeSignaturePng,
  formatPacificTimestamp,
  formatPolicySignatureEmail,
  parsePolicySignature,
  type ParkPolicy,
} from './park-policies.ts';
import { handlePolicySignPayload, submitPolicySignature } from './park-policies-submit.ts';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OfficeEmail } from './send-attachment-email.ts';

const POLICIES: ParkPolicy[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'quiet-hours',
    title: 'Quiet hours (PLACEHOLDER)',
    body: 'PLACEHOLDER quiet hours.',
    version: 2,
    active: true,
    sort_order: 10,
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    slug: 'pets',
    title: 'Pets (PLACEHOLDER)',
    body: 'PLACEHOLDER pets.',
    version: 1,
    active: true,
    sort_order: 20,
  },
];

async function inkPng(): Promise<string> {
  const buf = await sharp({
    create: { width: 80, height: 40, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .composite([
      {
        input: await sharp({
          create: { width: 40, height: 8, channels: 3, background: { r: 20, g: 20, b: 20 } },
        })
          .png()
          .toBuffer(),
        left: 10,
        top: 16,
      },
    ])
    .png()
    .toBuffer();
  return `data:image/png;base64,${buf.toString('base64')}`;
}

async function blankPng(): Promise<string> {
  const buf = await sharp({
    create: { width: 80, height: 40, channels: 3, background: { r: 255, g: 255, b: 255 } },
  })
    .png()
    .toBuffer();
  return `data:image/png;base64,${buf.toString('base64')}`;
}

function completeRecord(signaturePng: string) {
  return {
    guestName: 'Pat Guest',
    siteNumber: 'T3',
    arrivalDate: '2026-12-30',
    guestEmail: 'pat@example.com',
    acknowledgements: POLICIES.map((policy) => ({ id: policy.id, version: policy.version })),
    signaturePng,
  };
}

describe('parsePolicySignature', () => {
  it('accepts a complete signature payload', async () => {
    const parsed = parsePolicySignature(completeRecord(await inkPng()), new Date('2026-12-30T18:00:00Z'));
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(parsed.value.guestName, 'Pat Guest');
    assert.equal(parsed.value.siteNumber, 'T3');
    assert.equal(parsed.honeypot, false);
  });

  it('rejects missing name, site, date, checks, and signature', async () => {
    const png = await inkPng();
    const now = new Date('2026-12-30T18:00:00Z');
    assert.equal(parsePolicySignature({ ...completeRecord(png), guestName: '' }, now).ok, false);
    assert.equal(parsePolicySignature({ ...completeRecord(png), siteNumber: '' }, now).ok, false);
    assert.equal(parsePolicySignature({ ...completeRecord(png), arrivalDate: 'nope' }, now).ok, false);
    assert.equal(parsePolicySignature({ ...completeRecord(png), acknowledgements: [] }, now).ok, false);
    assert.equal(parsePolicySignature({ ...completeRecord(png), signaturePng: '' }, now).ok, false);
  });

  it('rejects a non-PNG signature and a bad optional email', async () => {
    const now = new Date('2026-12-30T18:00:00Z');
    const jpeg = parsePolicySignature(
      { ...completeRecord('data:image/jpeg;base64,aaaa'), signaturePng: 'data:image/jpeg;base64,aaaa' },
      now,
    );
    assert.equal(jpeg.ok, false);
    const email = parsePolicySignature({ ...completeRecord(await inkPng()), guestEmail: 'not-an-email' }, now);
    assert.equal(email.ok, false);
  });
});

describe('policy-version capture', () => {
  it('records the current server versions when every box matches', () => {
    const captured = captureAgreedPolicies(
      POLICIES.map((policy) => ({ id: policy.id, version: policy.version })),
      POLICIES,
    );
    assert.equal(captured.ok, true);
    if (!captured.ok) return;
    assert.deepEqual(
      captured.agreed.map((item) => ({ id: item.id, version: item.version })),
      POLICIES.map((policy) => ({ id: policy.id, version: policy.version })),
    );
  });

  it('rejects a stale version after the office edits a policy', () => {
    const captured = captureAgreedPolicies(
      [
        { id: POLICIES[0].id, version: 1 },
        { id: POLICIES[1].id, version: 1 },
      ],
      POLICIES,
    );
    assert.equal(captured.ok, false);
    if (captured.ok) return;
    assert.equal(captured.status, 409);
  });

  it('rejects a submission that skips a required policy', () => {
    const captured = captureAgreedPolicies(
      [{ id: POLICIES[0].id, version: POLICIES[0].version }],
      POLICIES,
    );
    assert.equal(captured.ok, false);
  });
});

describe('submitPolicySignature', () => {
  it('saves agreed versions and still succeeds if email fails', async () => {
    const saved: unknown[] = [];
    const result = await submitPolicySignature(completeRecord(await inkPng()), {
      now: () => new Date('2026-12-30T20:15:00Z'),
      loadPolicies: async () => POLICIES,
      signatureHasInk: async () => true,
      insertSignature: async (options) => {
        saved.push(options.agreed);
        return 'saved';
      },
      sendEmail: async () => {
        throw new Error('mailbox down');
      },
      markEmail: async () => {},
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.stored, true);
    assert.equal(result.emailedOffice, false);
    assert.deepEqual(saved[0], [
      { id: POLICIES[0].id, version: 2, title: POLICIES[0].title },
      { id: POLICIES[1].id, version: 1, title: 'Pet Policy: Pets (PLACEHOLDER)' },
    ]);
  });

  it('does not save when the signature pad is blank', async () => {
    let inserts = 0;
    const result = await submitPolicySignature(completeRecord(await blankPng()), {
      now: () => new Date('2026-12-30T20:15:00Z'),
      loadPolicies: async () => POLICIES,
      insertSignature: async () => {
        inserts += 1;
        return 'saved';
      },
    });
    assert.equal(result.ok, false);
    assert.equal(inserts, 0);
  });
});

describe('API incomplete submissions', () => {
  it('rejects an empty JSON body', async () => {
    const result = await handlePolicySignPayload({
      contentType: 'application/json',
      contentLength: 2,
      readJson: async () => ({}),
      readForm: async () => ({}),
      deps: { loadPolicies: async () => POLICIES, signatureHasInk: async () => true },
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.status, 400);
  });

  it('rejects an oversized payload before parsing', async () => {
    const result = await handlePolicySignPayload({
      contentType: 'application/json',
      contentLength: 400_000,
      readJson: async () => {
        throw new Error('should not parse');
      },
      readForm: async () => ({}),
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.status, 413);
  });

  it('measures the real sign body instead of trusting Content-Length', () => {
    const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
    const route = fs.readFileSync(path.join(root, 'src/pages/api/guest/policies/sign.ts'), 'utf8');
    assert.match(route, /arrayBuffer/);
    assert.match(route, /bytes\.byteLength > MAX_SIGN_BODY_BYTES/);
  });

  it('rejects invalid JSON', async () => {
    const result = await handlePolicySignPayload({
      contentType: 'application/json',
      contentLength: 12,
      readJson: async () => {
        throw new Error('bad json');
      },
      readForm: async () => ({}),
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /Invalid request body/);
  });
});

describe('email formatting', () => {
  it('includes Pacific time, policy versions, and a signature image', () => {
    const signedAt = new Date('2026-12-30T20:15:00Z');
    const letter = formatPolicySignatureEmail({
      guestName: 'Pat Guest',
      siteNumber: 'T3',
      arrivalDate: '2026-12-30',
      guestEmail: 'pat@example.com',
      agreed: POLICIES.map((policy) => ({ id: policy.id, version: policy.version, title: policy.title })),
      policies: POLICIES,
      referenceId: 'CRR-P-ABC123',
      signedAt,
      forGuest: false,
    });
    assert.match(letter.subject, /CRR-P-ABC123/);
    assert.match(letter.html, /cid:guest-signature/);
    assert.match(letter.html, /version 2/);
    assert.match(letter.text, /PLACEHOLDER quiet hours/);
    assert.match(formatPacificTimestamp(signedAt), /P[DS]T/);
    assert.equal(letter.html.includes('<script'), false);
  });

  it('decodes a PNG data URL', async () => {
    const decoded = decodeSignaturePng(await inkPng());
    assert.equal(decoded.ok, true);
  });
});

describe('additive schema SQL', () => {
  it('keeps the migration file as the only schema source', async () => {
    const { readFileSync } = await import('node:fs');
    const blob = readFileSync('supabase/migrations/20261230_park_policy_signatures.sql', 'utf8')
      .replace(/--.*$/gm, '')
      .toLowerCase();
    assert.match(blob, /create table if not exists park_policies/);
    assert.match(blob, /create table if not exists guest_policy_signatures/);
    assert.equal(/\bdrop\b/.test(blob), false);
    assert.equal(/\balter table (?!park_policies|guest_policy_signatures)/.test(blob), false);
    assert.equal(blob.includes('placeholder'), false);
    assert.match(blob, /arrival-and-departure-times/);
    assert.match(blob, /park-management-authority/);
  });

  it('replaces placeholder rows with the published page sections', async () => {
    const { readFileSync } = await import('node:fs');
    const blob = readFileSync('supabase/migrations/20261231_park_policies_from_published_page.sql', 'utf8')
      .replace(/--.*$/gm, '')
      .toLowerCase();
    assert.match(blob, /delete from park_policies/);
    assert.equal(/\bdrop\b/.test(blob), false);
    assert.match(blob, /arrival-and-departure-times/);
    assert.match(blob, /pets-are-welcome-with-conditions/);
    assert.equal(blob.includes('call the office for clarification'), false);
  });
});

describe('office email payload', () => {
  it('sends the office a copy with the PNG attached', async () => {
    const sent: OfficeEmail[] = [];
    const result = await submitPolicySignature(completeRecord(await inkPng()), {
      now: () => new Date('2026-12-30T20:15:00Z'),
      loadPolicies: async () => POLICIES,
      signatureHasInk: async () => true,
      insertSignature: async () => 'saved',
      sendEmail: async (msg) => {
        sent.push(msg);
      },
      markEmail: async () => {},
    });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.emailedGuest, false);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]?.attachments?.[0]?.contentType, 'image/png');
    assert.notEqual(sent[0]?.to, 'pat@example.com');
  });

  it('never emails a typed guest address', async () => {
    const sent: OfficeEmail[] = [];
    const result = await submitPolicySignature(completeRecord(await inkPng()), {
      now: () => new Date('2026-12-30T20:15:00Z'),
      loadPolicies: async () => POLICIES,
      signatureHasInk: async () => true,
      insertSignature: async () => 'saved',
      sendEmail: async (msg) => {
        sent.push(msg);
      },
      markEmail: async () => {},
    });
    assert.equal(result.ok, true);
    assert.equal(sent.some((msg) => msg.to === 'pat@example.com'), false);
    const tab = fs.readFileSync(path.join(path.resolve(fileURLToPath(new URL('../..', import.meta.url))), 'src/components/react/guest/PoliciesTab.tsx'), 'utf8');
    assert.match(tab, /Print copy/);
    assert.match(tab, /Download copy/);
    assert.equal(tab.includes('for your copy'), false);
  });
});
