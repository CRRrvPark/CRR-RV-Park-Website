/**
 * Guest Portal duplicate-submit protection.
 *
 * A submission is a duplicate when the same idempotency key was seen, or the
 * same normalized name + contact + topic + message was seen, within the TTL.
 * The store must work across Netlify function instances. Callers fail open
 * if the store errors.
 */

import { createHash } from 'node:crypto';
import type { ValidGuestFeedback, ValidGuestRequest } from './guest-portal';

export const GUEST_DEDUPE_TTL_MS = 5 * 60 * 1000;
export const GUEST_DEDUPE_PENDING_STALE_MS = 30 * 1000;
export const GUEST_DEDUPE_WAIT_MS = 20 * 1000;
export const IDEMPOTENCY_FIELD = 'idempotencyKey';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface GuestDedupeRecord {
  status: 'pending' | 'sent';
  referenceId: string;
  stored: boolean;
  createdAt: number;
  expiresAt: number;
}

export interface GuestDedupeStore {
  get(key: string): Promise<GuestDedupeRecord | null>;
  set(key: string, record: GuestDedupeRecord): Promise<void>;
  setIfNew(key: string, record: GuestDedupeRecord): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export interface GuestDedupeClaim {
  duplicate: boolean;
  record?: GuestDedupeRecord;
  keys: string[];
}

export function parseIdempotencyKey(raw: unknown): string | null {
  const value = String(raw ?? '').trim();
  return UUID_RE.test(value) ? value.toLowerCase() : null;
}

export function normalizeDedupeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function guestContentFingerprint(input: {
  kind: 'feedback' | 'request';
  guestName: string;
  contact: string;
  topic: string;
  message: string;
}): string {
  return [
    input.kind,
    normalizeDedupeText(input.guestName),
    normalizeDedupeText(input.contact),
    normalizeDedupeText(input.topic),
    normalizeDedupeText(input.message),
  ].join('\n');
}

export function hashGuestContent(fingerprint: string): string {
  return createHash('sha256').update(fingerprint).digest('hex');
}

export function feedbackDedupeFingerprint(fb: ValidGuestFeedback): string {
  return guestContentFingerprint({
    kind: 'feedback',
    guestName: fb.guestName,
    contact: fb.contact,
    topic: fb.topic,
    message: fb.message,
  });
}

export function requestDedupeFingerprint(req: ValidGuestRequest): string {
  return guestContentFingerprint({
    kind: 'request',
    guestName: req.guestName,
    contact: req.contact,
    topic: req.category,
    message: req.description,
  });
}

export function guestDedupeKeys(kind: 'feedback' | 'request', idempotencyKey: string | null, contentHash: string): string[] {
  const keys = [`hash:${kind}:${contentHash}`];
  if (idempotencyKey) keys.unshift(`idem:${kind}:${idempotencyKey}`);
  return keys;
}

export function isFreshDedupeRecord(record: GuestDedupeRecord | null, now: number): record is GuestDedupeRecord {
  return Boolean(record && record.expiresAt > now);
}

export function createMemoryDedupeStore(now: () => number = Date.now): GuestDedupeStore {
  const data = new Map<string, GuestDedupeRecord>();
  const read = (key: string): GuestDedupeRecord | null => {
    const record = data.get(key) ?? null;
    if (!record) return null;
    if (record.expiresAt <= now()) {
      data.delete(key);
      return null;
    }
    return record;
  };
  return {
    async get(key) {
      return read(key);
    },
    async set(key, record) {
      data.set(key, record);
    },
    async setIfNew(key, record) {
      if (read(key)) return false;
      data.set(key, record);
      return true;
    },
    async delete(key) {
      data.delete(key);
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readFresh(
  store: GuestDedupeStore,
  key: string,
  now: number,
): Promise<GuestDedupeRecord | null> {
  const record = await store.get(key);
  if (!record) return null;
  if (record.expiresAt <= now) {
    await store.delete(key);
    return null;
  }
  if (record.status === 'pending' && now - record.createdAt > GUEST_DEDUPE_PENDING_STALE_MS) {
    await store.delete(key);
    return null;
  }
  return record;
}

async function findSent(
  store: GuestDedupeStore,
  keys: string[],
  now: number,
): Promise<GuestDedupeRecord | null> {
  for (const key of keys) {
    const record = await readFresh(store, key, now);
    if (record?.status === 'sent') return record;
  }
  return null;
}

async function waitForSent(
  store: GuestDedupeStore,
  keys: string[],
  waitMs: number,
  now: () => number,
): Promise<GuestDedupeRecord | null> {
  const deadline = now() + waitMs;
  while (now() < deadline) {
    const sent = await findSent(store, keys, now());
    if (sent) return sent;
    let pending = false;
    for (const key of keys) {
      const record = await readFresh(store, key, now());
      if (record?.status === 'pending') pending = true;
    }
    if (!pending) return null;
    await sleep(150);
  }
  return findSent(store, keys, now());
}

export async function claimGuestSubmission(options: {
  store: GuestDedupeStore;
  keys: string[];
  referenceId: string;
  now?: () => number;
  waitMs?: number;
}): Promise<GuestDedupeClaim> {
  const now = options.now ?? Date.now;
  const waitMs = options.waitMs ?? GUEST_DEDUPE_WAIT_MS;
  const { store, keys, referenceId } = options;
  const started = now();

  const existing = await findSent(store, keys, started);
  if (existing) return { duplicate: true, record: existing, keys };

  const pendingRecord: GuestDedupeRecord = {
    status: 'pending',
    referenceId,
    stored: false,
    createdAt: started,
    expiresAt: started + GUEST_DEDUPE_TTL_MS,
  };

  const lockKey = keys.find((key) => key.startsWith('hash:')) || keys[0];

  const claimed = await store.setIfNew(lockKey, pendingRecord);
  if (!claimed) {
    const replay = await waitForSent(store, keys, waitMs, now);
    if (replay) return { duplicate: true, record: replay, keys };
    const again = await findSent(store, keys, now());
    if (again) return { duplicate: true, record: again, keys };
    // Original claim disappeared or stalled — fail open and send.
    await store.set(lockKey, pendingRecord);
  }

  for (const key of keys) {
    if (key === lockKey) continue;
    await store.set(key, pendingRecord);
  }

  return { duplicate: false, keys };
}

export async function completeGuestSubmission(
  store: GuestDedupeStore,
  keys: string[],
  record: Omit<GuestDedupeRecord, 'status' | 'expiresAt'> & { expiresAt?: number },
  now = Date.now(),
): Promise<void> {
  const sent: GuestDedupeRecord = {
    status: 'sent',
    referenceId: record.referenceId,
    stored: record.stored,
    createdAt: record.createdAt,
    expiresAt: record.expiresAt ?? now + GUEST_DEDUPE_TTL_MS,
  };
  for (const key of keys) {
    await store.set(key, sent);
  }
}

export async function releaseGuestSubmission(store: GuestDedupeStore, keys: string[]): Promise<void> {
  for (const key of keys) {
    await store.delete(key);
  }
}
