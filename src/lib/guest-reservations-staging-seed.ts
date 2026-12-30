/**
 * TEMPORARY preview seed for the second fake multi-stay guest.
 * Fake rows only. Delete this file with the one-shot route before merge.
 * The public lookup API must never import this module.
 */

import { serverClient } from './supabase';
import { upsertGuestReservations } from './guest-reservations-store';
import type { GuestReservationRow } from './guest-reservations';

export const FAKE_MULTI_STAY_SEEDS: GuestReservationRow[] = [
  {
    reservationId: 'FAKE-1100',
    firstName: 'Jamie',
    lastName: 'Repeat',
    firstNameNormalized: 'jamie',
    lastNameNormalized: 'repeat',
    emailNormalized: 'jamie.repeat@example.test',
    phoneNormalized: '5415550111',
    siteName: 'C4',
    arrivalDate: '2026-12-18',
    departureDate: '2026-12-20',
    status: 'Checked Out',
  },
  {
    reservationId: 'FAKE-1101',
    firstName: 'Jamie',
    lastName: 'Repeat',
    firstNameNormalized: 'jamie',
    lastNameNormalized: 'repeat',
    emailNormalized: 'jamie.repeat@example.test',
    phoneNormalized: '5415550111',
    siteName: 'T2',
    arrivalDate: '2027-04-10',
    departureDate: '2027-04-12',
    status: 'Confirmed',
  },
  {
    reservationId: 'FAKE-1102',
    firstName: 'Jamie',
    lastName: 'Repeat',
    firstNameNormalized: 'jamie',
    lastNameNormalized: 'repeat',
    emailNormalized: 'jamie.repeat@example.test',
    phoneNormalized: '5415550111',
    siteName: 'A9',
    arrivalDate: '2027-05-01',
    departureDate: '2027-05-04',
    status: 'Reserved',
  },
  {
    reservationId: 'FAKE-1103',
    firstName: 'Jamie',
    lastName: 'Repeat',
    firstNameNormalized: 'jamie',
    lastNameNormalized: 'repeat',
    emailNormalized: 'jamie.repeat@example.test',
    phoneNormalized: '5415550111',
    siteName: 'B7',
    arrivalDate: '2027-06-15',
    departureDate: '2027-06-18',
    status: 'Confirmed',
  },
];

export async function seedFakeMultiStayGuest(): Promise<{ upserted: number; fakeIds: string[] }> {
  for (const row of FAKE_MULTI_STAY_SEEDS) {
    if (!row.reservationId.startsWith('FAKE-')) {
      throw new Error('Staging seed refused a non-fake reservation id.');
    }
    if (!row.emailNormalized?.endsWith('@example.test')) {
      throw new Error('Staging seed refused a non-fake email.');
    }
  }
  const upserted = await upsertGuestReservations(FAKE_MULTI_STAY_SEEDS);
  const fakeIds = await listFakeReservationIds();
  return { upserted, fakeIds };
}

export async function listFakeReservationIds(): Promise<string[]> {
  const sb = serverClient();
  const { data, error } = await sb
    .from('guest_reservations')
    .select('reservation_id')
    .like('reservation_id', 'FAKE-%')
    .order('reservation_id', { ascending: true });
  if (error) throw error;
  return (data ?? [])
    .map((row) => String((row as { reservation_id?: string }).reservation_id ?? ''))
    .filter(Boolean);
}
