import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  openSiteBlobsStore,
  resolveDeployMode,
  siteBlobsStoreOptions,
} from './netlify-blobs-store.ts';
import { createBlobsDedupeStore } from './guest-portal-dedupe-store.ts';
import { handleGuestMetrics, type MetricsStore } from './guest-metrics.ts';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));

function read(rel: string) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('automatic Netlify Blobs store setup', () => {
  it('opens a store with name and strong consistency and no manual token', () => {
    const calls: unknown[] = [];
    const fake = { id: 'store' };
    const opened = openSiteBlobsStore('guest-metrics', (options) => {
      calls.push(options);
      return fake as never;
    });
    assert.equal(opened, fake);
    assert.deepEqual(calls, [{ name: 'guest-metrics', consistency: 'strong' }]);
    assert.deepEqual(siteBlobsStoreOptions('guest-portal-dedupe'), {
      name: 'guest-portal-dedupe',
      consistency: 'strong',
    });
    assert.equal(JSON.stringify(calls).includes('token'), false);
    assert.equal(JSON.stringify(calls).includes('siteID'), false);
  });

  it('creates the dedupe store without a manual token even when a PAT is present', () => {
    const previousToken = process.env.NETLIFY_AUTH_TOKEN;
    const previousSite = process.env.SITE_ID;
    process.env.NETLIFY_AUTH_TOKEN = 'personal-access-token';
    process.env.SITE_ID = 'site-id';
    const calls: unknown[] = [];
    try {
      const store = createBlobsDedupeStore(
        { deployContext: 'deploy-preview', deployId: 'deploy-1', host: 'deploy-preview-15--rvparksite.netlify.app' },
        (options) => {
          calls.push(options);
          return {
            async get() { return null; },
            async setJSON() { return { modified: true }; },
            async delete() {},
          } as never;
        },
      );
      assert.ok(store);
      assert.deepEqual(calls, [{ name: 'guest-portal-dedupe', consistency: 'strong' }]);
    } finally {
      if (previousToken === undefined) delete process.env.NETLIFY_AUTH_TOKEN;
      else process.env.NETLIFY_AUTH_TOKEN = previousToken;
      if (previousSite === undefined) delete process.env.SITE_ID;
      else process.env.SITE_ID = previousSite;
    }
  });

  it('does not pass NETLIFY_AUTH_TOKEN into getStore in metrics or dedupe stores', () => {
    for (const rel of [
      'src/lib/guest-metrics-store.ts',
      'src/lib/guest-portal-dedupe-store.ts',
      'src/lib/netlify-blobs-store.ts',
    ]) {
      const src = read(rel);
      assert.equal(src.includes('NETLIFY_AUTH_TOKEN'), false, rel);
      assert.equal(/siteID\s*:/.test(src), false, rel);
      assert.equal(/token\s*:/.test(src), false, rel);
    }
  });

  it('picks production vs preview from deploy context, then production host', () => {
    const saved = {
      CONTEXT: process.env.CONTEXT,
      DEPLOY_CONTEXT: process.env.DEPLOY_CONTEXT,
      NETLIFY_CONTEXT: process.env.NETLIFY_CONTEXT,
    };
    delete process.env.CONTEXT;
    delete process.env.DEPLOY_CONTEXT;
    delete process.env.NETLIFY_CONTEXT;
    try {
      assert.equal(resolveDeployMode({ deployContext: 'production', host: 'localhost' }), 'production');
      assert.equal(resolveDeployMode({ deployContext: 'deploy-preview', host: 'crookedriverranchrv.com' }), 'preview');
      assert.equal(resolveDeployMode({ host: 'crookedriverranchrv.com' }), 'production');
      assert.equal(resolveDeployMode({ host: 'www.crookedriverranchrv.com' }), 'production');
      assert.equal(resolveDeployMode({ host: 'deploy-preview-15--rvparksite.netlify.app' }), 'preview');
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});

describe('metrics write is awaited', () => {
  it('does not return 204 until the blob write finishes', async () => {
    let finished = false;
    const store: MetricsStore = {
      async getWithMetadata() {
        return null;
      },
      async setJSON() {
        await new Promise((resolve) => setTimeout(resolve, 40));
        finished = true;
        return { modified: true, etag: 'etag-1' };
      },
    };

    const pending = handleGuestMetrics(
      new Request('https://crookedriverranchrv.com/api/guest/metrics', {
        method: 'POST',
        headers: {
          origin: 'https://crookedriverranchrv.com',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ event: 'portal_view' }),
      }),
      { store, now: new Date('2026-12-29T00:00:00Z') },
    );

    assert.equal(finished, false);
    const res = await pending;
    assert.equal(res.status, 204);
    assert.equal(finished, true);
  });
});
