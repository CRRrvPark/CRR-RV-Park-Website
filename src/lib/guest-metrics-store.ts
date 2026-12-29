/**
 * Netlify Blobs backing store for Guest Portal aggregate metrics.
 * One JSON document per UTC day. Preview deploys use a separate store
 * so they cannot increment production counters.
 */

import { metricsStoreName, type MetricsStore } from './guest-metrics';
import {
  openSiteBlobsStore,
  resolveDeployMode,
  type DeployHint,
} from './netlify-blobs-store';

export function guestMetricsStore(hint: DeployHint = {}): MetricsStore | null {
  const name = metricsStoreName(resolveDeployMode(hint));
  const store = openSiteBlobsStore(name);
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
