import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  claimGuestSubmission,
  completeGuestSubmission,
  createMemoryDedupeStore,
  feedbackDedupeFingerprint,
  GUEST_DEDUPE_TTL_MS,
  guestContentFingerprint,
  guestDedupeKeys,
  hashGuestContent,
  parseIdempotencyKey,
  requestDedupeFingerprint,
  type GuestDedupeStore,
} from './guest-portal-dedupe.ts';
import { parseGuestFeedback, parseGuestRequest } from './guest-portal.ts';
import { submitGuestFeedback, submitGuestRequest } from './guest-portal-submit.ts';
import {
  guestSubmitFingerprint,
  nextIdempotencyKey,
} from './guest-submit-client.ts';
import type { OfficeEmail } from './send-attachment-email.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

const FEEDBACK = {
  topic: 'question',
  guestName: 'Pat Guest',
  contact: 'pat@example.com',
  message: 'What time does the bathhouse open tomorrow?',
};

const REQUEST = {
  category: 'wifi',
  urgency: 'today',
  guestName: 'Pat Guest',
  contact: 'pat@example.com',
  description: 'Wi-Fi dropped around the bathhouse this afternoon.',
};

function mockMailer() {
  const sent: OfficeEmail[] = [];
  return {
    sent,
    sendEmail: async (msg: OfficeEmail) => {
      sent.push(msg);
      return { provider: 'smtp' as const };
    },
  };
}

describe('guest submit idempotency helpers', () => {
  it('accepts UUID keys and ignores junk', () => {
    assert.equal(parseIdempotencyKey('2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f'), '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f');
    assert.equal(parseIdempotencyKey('not-a-uuid'), null);
    assert.equal(parseIdempotencyKey(''), null);
  });

  it('normalizes name, contact, topic, and message before hashing', () => {
    const a = guestContentFingerprint({
      kind: 'feedback',
      guestName: ' Pat  Guest ',
      contact: 'Pat@Example.com',
      topic: 'question',
      message: 'What time does the bathhouse open tomorrow?',
    });
    const b = guestContentFingerprint({
      kind: 'feedback',
      guestName: 'pat guest',
      contact: 'pat@example.com',
      topic: 'question',
      message: 'What time does the bathhouse open tomorrow?',
    });
    assert.equal(a, b);
    assert.equal(hashGuestContent(a), hashGuestContent(b));
    assert.notEqual(
      hashGuestContent(a),
      hashGuestContent(
        guestContentFingerprint({
          kind: 'feedback',
          guestName: 'pat guest',
          contact: 'pat@example.com',
          topic: 'question',
          message: 'A different question for the office.',
        }),
      ),
    );
  });

  it('keeps the same client key while the filled content is unchanged', () => {
    const first = nextIdempotencyKey(null, guestSubmitFingerprint(['question', 'Pat', 'hello there']));
    const retry = nextIdempotencyKey(first, guestSubmitFingerprint(['question', 'Pat', 'hello there']));
    const edited = nextIdempotencyKey(first, guestSubmitFingerprint(['question', 'Pat', 'hello there, updated']));
    assert.equal(retry.key, first.key);
    assert.notEqual(edited.key, first.key);
  });
});

describe('guest dedupe store', () => {
  it('replays a sent record for the same idempotency key or content hash', async () => {
    let now = 1_000;
    const store = createMemoryDedupeStore(() => now);
    const parsed = parseGuestFeedback(FEEDBACK);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const keys = guestDedupeKeys('feedback', '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f', hashGuestContent(feedbackDedupeFingerprint(parsed.value)));
    const first = await claimGuestSubmission({ store, keys, referenceId: 'CRR-F-AAAAAA', now: () => now });
    assert.equal(first.duplicate, false);
    await completeGuestSubmission(store, keys, { referenceId: 'CRR-F-AAAAAA', stored: false, createdAt: now }, now);

    now = 2_000;
    const byKey = await claimGuestSubmission({ store, keys, referenceId: 'CRR-F-BBBBBB', now: () => now });
    assert.equal(byKey.duplicate, true);
    assert.equal(byKey.record?.referenceId, 'CRR-F-AAAAAA');

    now = 3_000;
    const hashOnly = guestDedupeKeys('feedback', 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', hashGuestContent(feedbackDedupeFingerprint(parsed.value)));
    const byHash = await claimGuestSubmission({ store, keys: hashOnly, referenceId: 'CRR-F-CCCCCC', now: () => now });
    assert.equal(byHash.duplicate, true);
    assert.equal(byHash.record?.referenceId, 'CRR-F-AAAAAA');
  });

  it('allows the same content again after the TTL expires', async () => {
    let now = 10_000;
    const store = createMemoryDedupeStore(() => now);
    const keys = ['hash:feedback:abc'];
    const first = await claimGuestSubmission({ store, keys, referenceId: 'CRR-F-AAAAAA', now: () => now });
    assert.equal(first.duplicate, false);
    await completeGuestSubmission(store, keys, { referenceId: 'CRR-F-AAAAAA', stored: true, createdAt: now }, now);
    now += GUEST_DEDUPE_TTL_MS + 1;
    const later = await claimGuestSubmission({ store, keys, referenceId: 'CRR-F-DDDDDD', now: () => now });
    assert.equal(later.duplicate, false);
  });
});

describe('guest submit handlers with mocked mailer', () => {
  it('sends only one feedback email for a triple tap with the same key', async () => {
    const store = createMemoryDedupeStore();
    const mailer = mockMailer();
    const body = { ...FEEDBACK, idempotencyKey: '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f' };
    const deps = {
      store,
      sendEmail: mailer.sendEmail,
      insertFeedback: async () => 'skipped' as const,
    };
    const first = await submitGuestFeedback(body, deps);
    const second = await submitGuestFeedback(body, deps);
    const third = await submitGuestFeedback(body, deps);
    assert.equal(first.ok, true);
    assert.equal(second.ok, true);
    assert.equal(third.ok, true);
    if (!first.ok || !second.ok || !third.ok) return;
    assert.equal(mailer.sent.length, 1);
    assert.equal(second.referenceId, first.referenceId);
    assert.equal(third.referenceId, first.referenceId);
    assert.equal(second.duplicate, true);
    assert.equal(mailer.sent[0]?.replyTo, 'pat@example.com');
  });

  it('sends only one email when two identical feedback posts overlap', async () => {
    const store = createMemoryDedupeStore();
    const sent: OfficeEmail[] = [];
    const deps = {
      store,
      sendEmail: async (msg: OfficeEmail) => {
        await new Promise((resolve) => setTimeout(resolve, 40));
        sent.push(msg);
        return { provider: 'smtp' as const };
      },
      insertFeedback: async () => 'skipped' as const,
    };
    const body = { ...FEEDBACK, idempotencyKey: '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f' };
    const [first, second] = await Promise.all([
      submitGuestFeedback(body, deps),
      submitGuestFeedback(body, deps),
    ]);
    assert.equal(first.ok && second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.equal(sent.length, 1);
    assert.equal(first.referenceId, second.referenceId);
  });

  it('dedupes feedback by content hash even when the client key changes', async () => {
    const store = createMemoryDedupeStore();
    const mailer = mockMailer();
    const deps = {
      store,
      sendEmail: mailer.sendEmail,
      insertFeedback: async () => 'skipped' as const,
    };
    const first = await submitGuestFeedback({ ...FEEDBACK, idempotencyKey: '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f' }, deps);
    const second = await submitGuestFeedback({ ...FEEDBACK, guestName: '  PAT  GUEST ', idempotencyKey: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' }, deps);
    assert.equal(first.ok && second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.equal(mailer.sent.length, 1);
    assert.equal(second.referenceId, first.referenceId);
  });

  it('sends a second email when the guest writes a different message', async () => {
    const store = createMemoryDedupeStore();
    const mailer = mockMailer();
    const deps = {
      store,
      sendEmail: mailer.sendEmail,
      insertFeedback: async () => 'skipped' as const,
    };
    await submitGuestFeedback(FEEDBACK, deps);
    await submitGuestFeedback({ ...FEEDBACK, message: 'Also, is the dump station open tonight?' }, deps);
    assert.equal(mailer.sent.length, 2);
  });

  it('sends only one request email for duplicate taps and keeps the photo on the first send', async () => {
    const store = createMemoryDedupeStore();
    const mailer = mockMailer();
    const parsed = parseGuestRequest(REQUEST);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.equal(requestDedupeFingerprint(parsed.value).includes('wifi'), true);
    const photo = { filename: 'site.jpg', mime: 'image/jpeg', bytes: new Uint8Array([1, 2, 3]) };
    const deps = {
      store,
      sendEmail: mailer.sendEmail,
      insertRequest: async () => 'skipped' as const,
    };
    const body = { ...REQUEST, idempotencyKey: '2c1b0a9e-4d3f-4a21-9c8b-1a2b3c4d5e6f' };
    const first = await submitGuestRequest(body, photo, deps);
    const second = await submitGuestRequest(body, photo, deps);
    assert.equal(first.ok && second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.equal(mailer.sent.length, 1);
    assert.equal(second.referenceId, first.referenceId);
    assert.equal(mailer.sent[0]?.attachments?.[0]?.filename, 'site.jpg');
    assert.equal(mailer.sent[0]?.replyTo, 'pat@example.com');
  });

  it('fails open and still sends when the dedupe store errors', async () => {
    const throwing: GuestDedupeStore = {
      async get() {
        throw new Error('blobs down');
      },
      async set() {
        throw new Error('blobs down');
      },
      async setIfNew() {
        throw new Error('blobs down');
      },
      async delete() {
        throw new Error('blobs down');
      },
    };
    const mailer = mockMailer();
    const result = await submitGuestFeedback(FEEDBACK, {
      store: throwing,
      sendEmail: mailer.sendEmail,
      insertFeedback: async () => 'skipped' as const,
    });
    assert.equal(result.ok, true);
    assert.equal(mailer.sent.length, 1);
  });

  it('does not set Reply-To when the guest left a phone number', async () => {
    const mailer = mockMailer();
    await submitGuestFeedback(
      { ...FEEDBACK, contact: '541-923-1441' },
      {
        store: createMemoryDedupeStore(),
        sendEmail: mailer.sendEmail,
        insertFeedback: async () => 'skipped' as const,
      },
    );
    assert.equal(mailer.sent[0]?.replyTo, undefined);
  });
});

describe('guest portal submit UX copy', () => {
  it('locks Send, shows a clear confirmation, and keeps Clarity masking', () => {
    const feedback = read('src/components/react/guest/FeedbackTab.tsx');
    const requests = read('src/components/react/guest/RequestsTab.tsx');
    const status = read('src/components/react/guest/GuestSubmitStatus.tsx');
    for (const src of [feedback, requests]) {
      assert.match(src, /sendingRef/);
      assert.match(src, /IDEMPOTENCY_FIELD/);
      assert.match(src, /data-clarity-mask="true"/);
      assert.match(src, /GuestSendButton/);
      assert.match(src, /No need to send again|GuestSubmitSuccess/);
    }
    assert.match(status, /Sending…/);
    assert.match(status, /gp-spinner/);
    assert.match(status, /No need to send again/);
    assert.match(status, /PHONE_DISPLAY/);
    assert.match(feedback, /Send another message/);
    assert.match(requests, /Send another request/);
    assert.match(feedback, /thank you!/);
    assert.match(requests, /thank you!/);
  });
});
