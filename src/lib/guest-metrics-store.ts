/**
 * Netlify Blobs backing store for Guest Portal aggregate metrics.
 * One JSON document per UTC day. Preview deploys use a separate store
 * so they cannot increment production counters.
 */

import { getStore, type Store } from '@netlify/blobs';
import { metricsStoreName, type MetricsStore } from './guest-metrics';

function openStore(): Store | null {
  try {
    const name = metricsStoreName();
    const siteID = process.env.SITE_ID || process.env.NETLIFY_SITE_ID;
    const token = process.env.NETLIFY_AUTH_TOKEN;
    if (siteID && token) {
      return getStore({ name, siteID, token, consistency: 'strong' });
    }
    return getStore({ name, consistency: 'strong' });
  } catch {
    console.warn('[guest-metrics] blobs store unavailable');
    return null;
  }
}

export function guestMetricsStore(): MetricsStore | null {
  const store = openStore();
  if (!store) return null;
  return {
    async getWithMetadata(key, options) {
      const entry = await store.getWithMetadata(key, {
        type: 'json',
        consistency: options?.consistency ?? 'strong',
      });
      if (entry === null) return null;
      return { data: entry.data, etag: entry.etag };
    },
    async setJSON(key, data, options) {
      if (options?.onlyIfMatch) {
        return store.setJSON(key, data, { onlyIfMatch: options.onlyIfMatch });
      }
      if (options?.onlyIfNew) {
        return store.setJSON(key, data, { onlyIfNew: true });
      }
      return store.setJSON(key, data);
    },
  };
}
