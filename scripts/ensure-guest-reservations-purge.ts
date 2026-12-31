/**
 * Bundle the daily guest-reservations purge into Astro's Netlify functions
 * directory so the schedule actually ships. Failures must not fail the deploy.
 */

import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function bundlePurge(): void {
  const outDir = resolve(root, '.netlify/v1/functions/guest-reservations-purge');
  mkdirSync(outDir, { recursive: true });
  const esbuild = resolve(root, 'node_modules/esbuild/bin/esbuild');
  const entry = resolve(root, 'netlify/functions/guest-reservations-purge.ts');
  const outfile = resolve(outDir, 'guest-reservations-purge.mjs');
  const result = spawnSync(
    process.execPath,
    [
      esbuild,
      entry,
      '--bundle',
      '--platform=node',
      '--format=esm',
      `--outfile=${outfile}`,
      '--external:@supabase/supabase-js',
    ],
    { cwd: root, stdio: 'inherit' },
  );
  if (result.status !== 0) {
    console.error('[guest-reservations-purge] bundle failed');
  } else {
    console.log('[guest-reservations-purge] bundled scheduled purge to', outfile);
  }
}

if (process.env.NETLIFY === 'true') {
  bundlePurge();
} else {
  console.log('[guest-reservations-purge] skip bundle (not a Netlify build)');
}
