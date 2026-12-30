#!/usr/bin/env node
/**
 * Seed clearly fake guest_reservations rows for staging checks.
 * Refuses to run unless --i-understand-this-is-fake-data is passed.
 * Never use real guest exports with this script.
 */

import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

if (!process.argv.includes('--i-understand-this-is-fake-data')) {
  console.error('Refusing to seed. Re-run with --i-understand-this-is-fake-data');
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  ['--import', 'tsx', resolve(root, 'scripts/import-firefly-reservations.mjs'), '--fixture'],
  { cwd: root, stdio: 'inherit', env: process.env },
);
process.exit(result.status ?? 1);
