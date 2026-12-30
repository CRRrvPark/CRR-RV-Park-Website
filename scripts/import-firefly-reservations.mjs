#!/usr/bin/env node
/**
 * Import a Firefly reservations CSV into guest_reservations.
 *
 * Usage:
 *   node scripts/import-firefly-reservations.mjs path/to/export.csv
 *   node scripts/import-firefly-reservations.mjs path/to/export.csv --full
 *   node scripts/import-firefly-reservations.mjs path/to/export.csv --guests path/to/guests.csv
 *   node scripts/import-firefly-reservations.mjs --fixture
 *
 * Requires PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.
 * --full deletes reservation ids that are not in this file. Use it only
 * with a complete current+upcoming export.
 * --fixture imports src/lib/fixtures/firefly-reservations-fake.csv (fake rows only).
 */

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { parseFireflyCsv } from '../src/lib/guest-reservations.ts';
import {
  dropRowsMissingContact,
  fillEmailsFromGuests,
  parseReservationGuestsCsv,
} from '../src/lib/guest-reservations-admin.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

loadDotenv(resolve(ROOT, '.env'));

const args = process.argv.slice(2);
const full = args.includes('--full');
const fixture = args.includes('--fixture');
const guestsFlag = args.indexOf('--guests');
const guestsArg = guestsFlag >= 0 ? args[guestsFlag + 1] : '';
const fileArg = args.find((arg, idx) => !arg.startsWith('--') && idx !== guestsFlag + 1);

if (!fixture && !fileArg) {
  console.error('Usage: node scripts/import-firefly-reservations.mjs <export.csv> [--full]');
  console.error('       node scripts/import-firefly-reservations.mjs --fixture');
  process.exit(1);
}

const csvPath = fixture
  ? resolve(ROOT, 'src/lib/fixtures/firefly-reservations-fake.csv')
  : resolve(process.cwd(), fileArg);

const url = process.env.PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('ERROR: PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.');
  process.exit(1);
}

const csv = readFileSync(csvPath, 'utf8');
const parsed = parseFireflyCsv(csv, { allowMissingContact: Boolean(guestsArg) });
if (parsed.missingColumns.length > 0) {
  console.error('CSV is missing required columns:', parsed.missingColumns.join(', '));
  process.exit(1);
}

let importRows = parsed.rows;
if (guestsArg) {
  const guests = parseReservationGuestsCsv(readFileSync(resolve(process.cwd(), guestsArg), 'utf8'));
  if (guests.missingColumns.length > 0) {
    console.error('Reservation Guests CSV is missing required columns:', guests.missingColumns.join(', '));
    process.exit(1);
  }
  importRows = dropRowsMissingContact(fillEmailsFromGuests(parsed.rows, guests.guests).rows).rows;
}

if (fixture) {
  const bad = parsed.rows.filter((row) => !row.reservationId.startsWith('FAKE-'));
  if (bad.length > 0) {
    console.error('Fixture import refused: reservation ids must start with FAKE-.');
    process.exit(1);
  }
}

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const importedAt = new Date().toISOString();
const payload = importRows.map((row) => ({
  reservation_id: row.reservationId,
  first_name: row.firstName,
  last_name: row.lastName,
  first_name_normalized: row.firstNameNormalized,
  last_name_normalized: row.lastNameNormalized,
  email_normalized: row.emailNormalized,
  phone_normalized: row.phoneNormalized,
  site_name: row.siteName,
  arrival_date: row.arrivalDate,
  departure_date: row.departureDate,
  status: row.status,
  imported_at: importedAt,
}));

if (payload.length > 0) {
  const { error } = await sb.from('guest_reservations').upsert(payload, { onConflict: 'reservation_id' });
  if (error) {
    console.error('Upsert failed:', error.message);
    process.exit(1);
  }
}

if (parsed.cancelledIds.length > 0) {
  const { error } = await sb.from('guest_reservations').delete().in('reservation_id', parsed.cancelledIds);
  if (error) {
    console.error('Cancel cleanup failed:', error.message);
    process.exit(1);
  }
}

let removedMissing = 0;
if (full) {
  const { data, error } = await sb.from('guest_reservations').select('reservation_id');
  if (error) {
    console.error('Full-sync list failed:', error.message);
    process.exit(1);
  }
  const keep = new Set(importRows.map((row) => row.reservationId));
  const stale = (data ?? []).map((row) => row.reservation_id).filter((id) => id && !keep.has(id));
  if (stale.length > 0) {
    const del = await sb.from('guest_reservations').delete().in('reservation_id', stale);
    if (del.error) {
      console.error('Full-sync delete failed:', del.error.message);
      process.exit(1);
    }
    removedMissing = stale.length;
  }
}

const purge = await sb.rpc('purge_guest_reservations');
if (purge.error) {
  console.warn('Retention purge RPC failed; rows older than 30 days after departure may remain until the next successful purge.');
}

console.log(JSON.stringify({
  ok: true,
  file: csvPath,
  upserted: payload.length,
  removedCancelled: parsed.cancelledIds.length,
  removedMissing,
  skipped: parsed.skipped,
  purged: typeof purge.data === 'number' ? purge.data : null,
}, null, 2));

function loadDotenv(path) {
  try {
    const content = readFileSync(path, 'utf8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const keyName = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      val = val.replace(/\s+#.*$/, '').trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!(keyName in process.env)) process.env[keyName] = val;
    }
  } catch {
    // .env is optional
  }
}
