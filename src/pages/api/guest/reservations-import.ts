/**
 * POST /api/guest/reservations-import — ingest a Firefly reservations CSV.
 *
 * Auth: admin session with import_guest_reservations, OR
 * Authorization: Bearer $GUEST_RESERVATIONS_IMPORT_TOKEN.
 *
 * Body: raw CSV text, or JSON `{ csv, guestsCsv?, full?, mapping? }`.
 * Optional `guestsCsv` is Firefly's Reservation Guests report. Emails are
 * joined onto reservation rows by normalized first+last name, confirmed by
 * phone digits when both sides have a phone. Address fields are ignored.
 * Upserts by reservation id. Cancelled and stale rows are removed.
 */

import type { APIRoute } from 'astro';
import { handleError, json, requireRole, UnauthenticatedError } from '@lib/api';
import { verifyRequestUser } from '@lib/auth';
import {
  IMPORT_MAX_BODY_BYTES,
  parseFireflyCsv,
  tokensMatch,
  type FireflyCanonicalColumn,
} from '@lib/guest-reservations';
import {
  deleteGuestReservations,
  deleteReservationsNotIn,
  purgeExpiredGuestReservations,
  upsertGuestReservations,
} from '@lib/guest-reservations-store';
import {
  dropRowsMissingContact,
  fillEmailsFromGuests,
  parseReservationGuestsCsv,
} from '@lib/guest-reservations-admin';

export const prerender = false;

function importToken(): string | null {
  const fromProcess = typeof process !== 'undefined' ? process.env.GUEST_RESERVATIONS_IMPORT_TOKEN : undefined;
  const fromMeta = (import.meta.env as { GUEST_RESERVATIONS_IMPORT_TOKEN?: string }).GUEST_RESERVATIONS_IMPORT_TOKEN;
  const value = (fromProcess || fromMeta || '').trim();
  return value || null;
}

async function requireImportAuth(request: Request): Promise<void> {
  const expected = importToken();
  const header = request.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(\S+)$/i);
  if (expected && match && tokensMatch(match[1], expected)) return;

  const user = await verifyRequestUser(request);
  if (!user) throw new UnauthenticatedError();
  await requireRole(request, 'import_guest_reservations');
}

async function readImportBody(request: Request): Promise<
  | { ok: true; csv: string; guestsCsv: string; full: boolean; mapping?: Partial<Record<FireflyCanonicalColumn, string>> }
  | { ok: false; status: number; error: string }
> {
  const declared = Number(request.headers.get('content-length') || '0');
  if (Number.isFinite(declared) && declared > IMPORT_MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'CSV is too large.' };
  }
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.byteLength > IMPORT_MAX_BODY_BYTES) {
    return { ok: false, status: 413, error: 'CSV is too large.' };
  }
  const text = new TextDecoder().decode(buf);
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const parsed = JSON.parse(text) as {
        csv?: unknown;
        guestsCsv?: unknown;
        full?: unknown;
        mapping?: unknown;
      };
      if (typeof parsed.csv !== 'string' || !parsed.csv.trim()) {
        return { ok: false, status: 400, error: 'JSON body must include a csv string.' };
      }
      const guestsCsv = typeof parsed.guestsCsv === 'string' ? parsed.guestsCsv : '';
      const mapping =
        parsed.mapping && typeof parsed.mapping === 'object' && !Array.isArray(parsed.mapping)
          ? (parsed.mapping as Partial<Record<FireflyCanonicalColumn, string>>)
          : undefined;
      return { ok: true, csv: parsed.csv, guestsCsv, full: Boolean(parsed.full), mapping };
    } catch {
      return { ok: false, status: 400, error: 'Invalid JSON body.' };
    }
  }
  if (!text.trim()) return { ok: false, status: 400, error: 'CSV body is empty.' };
  const url = new URL(request.url);
  return { ok: true, csv: text, guestsCsv: '', full: url.searchParams.get('full') === '1' };
}

export const POST: APIRoute = async ({ request }) => {
  try {
    await requireImportAuth(request);
    const body = await readImportBody(request);
    if (!body.ok) return json({ error: body.error }, body.status);

    const parsed = parseFireflyCsv(body.csv, {
      overrides: body.mapping,
      allowMissingContact: Boolean(body.guestsCsv.trim()),
    });
    if (parsed.missingColumns.length > 0) {
      return json({
        error: 'CSV is missing required columns.',
        missingColumns: parsed.missingColumns,
      }, 400);
    }

    let rows = parsed.rows;
    let filledEmails = 0;
    let skippedAmbiguous = 0;
    if (body.guestsCsv.trim()) {
      const guests = parseReservationGuestsCsv(body.guestsCsv);
      if (guests.missingColumns.length > 0) {
        return json({
          error: 'Reservation Guests CSV is missing required columns.',
          missingColumns: guests.missingColumns,
        }, 400);
      }
      const joined = fillEmailsFromGuests(rows, guests.guests);
      const kept = dropRowsMissingContact(joined.rows);
      rows = kept.rows;
      filledEmails = joined.filled;
      skippedAmbiguous = joined.skippedAmbiguous;
      parsed.skipped += kept.skipped;
    }

    const upserted = await upsertGuestReservations(rows);
    const removedCancelled = await deleteGuestReservations(parsed.cancelledIds);
    const removedMissing = body.full
      ? await deleteReservationsNotIn(rows.map((row) => row.reservationId))
      : 0;
    const purged = await purgeExpiredGuestReservations();

    return json({
      ok: true,
      upserted,
      removedCancelled,
      removedMissing,
      purged,
      skipped: parsed.skipped,
      filledEmails,
      skippedAmbiguous,
    });
  } catch (err) {
    return handleError(err);
  }
};
