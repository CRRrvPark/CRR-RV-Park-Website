/**
 * Netlify Blobs store for Guest Portal duplicate detection.
 * Shared across function instances. Failures return null so callers fail open.
 */

import { getStore, type Store } from '@netlify/blobs';
import type { GuestDedupeRecord, GuestDedupeStore } from './guest-portal-dedupe';

const STORE = 'guest-portal-dedupe';

function blobsStore(): Store | null {
  try {
    const siteID = process.env.SITE_ID || process.env.NETLIFY_SITE_ID;
    const token = process.env.NETLIFY_AUTH_TOKEN;
    if (siteID && token) {
      return getStore({ name: STORE, siteID, token, consistency: 'strong' });
    }
    return getStore({ name: STORE, consistency: 'strong' });
  } catch (err) {
    console.warn('[guest-dedupe] blobs store unavailable', err);
    return null;
  }
}

function scopedKey(key: string): string {
  const context = process.env.CONTEXT || 'dev';
  if (context === 'production') return `production/${key}`;
  const deploy = process.env.DEPLOY_ID || context;
  return `${deploy}/${key}`;
}

function asRecord(value: unknown): GuestDedupeRecord | null {
  if (!value || typeof value !== 'object') return null;
  const rec = value as Partial<GuestDedupeRecord>;
  if (rec.status !== 'pending' && rec.status !== 'sent') return null;
  if (typeof rec.referenceId !== 'string' || !rec.referenceId) return null;
  if (typeof rec.createdAt !== 'number' || typeof rec.expiresAt !== 'number') return null;
  return {
    status: rec.status,
    referenceId: rec.referenceId,
    stored: Boolean(rec.stored),
    createdAt: rec.createdAt,
    expiresAt: rec.expiresAt,
  };
}

export function createBlobsDedupeStore(): GuestDedupeStore | null {
  const store = blobsStore();
  if (!store) return null;
  return {
    async get(key) {
      const value = await store.get(scopedKey(key), { type: 'json' });
      return asRecord(value);
    },
    async set(key, record) {
      await store.setJSON(scopedKey(key), record);
    },
    async setIfNew(key, record) {
      const result = await store.setJSON(scopedKey(key), record, { onlyIfNew: true });
      return Boolean(result.modified);
    },
    async delete(key) {
      await store.delete(scopedKey(key));
    },
  };
}
