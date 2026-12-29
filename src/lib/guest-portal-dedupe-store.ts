/**
 * Netlify Blobs store for Guest Portal duplicate detection.
 * Shared across function instances. Failures return null so callers fail open.
 */

import type { Store } from '@netlify/blobs';
import type { GuestDedupeRecord, GuestDedupeStore } from './guest-portal-dedupe';
import {
  openSiteBlobsStore,
  resolveDeployMode,
  type DeployHint,
  type GetSiteStore,
} from './netlify-blobs-store';

const STORE = 'guest-portal-dedupe';

function blobsStore(getStoreFn?: GetSiteStore): Store | null {
  return getStoreFn ? openSiteBlobsStore(STORE, getStoreFn) : openSiteBlobsStore(STORE);
}

export function dedupeScopedKey(key: string, hint: DeployHint = {}): string {
  if (resolveDeployMode(hint) === 'production') return `production/${key}`;
  const deploy = hint.deployId || (typeof process !== 'undefined' ? process.env.DEPLOY_ID : undefined) || 'preview';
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

export function createBlobsDedupeStore(
  hint: DeployHint = {},
  getStoreFn?: GetSiteStore,
): GuestDedupeStore | null {
  const store = blobsStore(getStoreFn);
  if (!store) return null;
  return {
    async get(key) {
      const value = await store.get(dedupeScopedKey(key, hint), { type: 'json' });
      return asRecord(value);
    },
    async set(key, record) {
      await store.setJSON(dedupeScopedKey(key, hint), record);
    },
    async setIfNew(key, record) {
      const result = await store.setJSON(dedupeScopedKey(key, hint), record, { onlyIfNew: true });
      return Boolean(result.modified);
    },
    async delete(key) {
      await store.delete(dedupeScopedKey(key, hint));
    },
  };
}
