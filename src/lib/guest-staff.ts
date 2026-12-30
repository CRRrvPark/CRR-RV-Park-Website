/**
 * Client-safe staff-mode helpers for the Guest Portal.
 * Staff is an active app_users row with role owner or editor.
 */

import { can, type UserRole } from './rbac';

export const STAFF_PAGE_SIZE = 50;
export const STAFF_SEARCH_PATH = '/api/admin/reservations';
export const STAFF_SESSION_PATH = '/api/guest/staff-session';

export interface StaffStay {
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  site: string | null;
  arrivalDate: string;
  departureDate: string;
  status: string;
  lookupCode: string;
}

export interface StaffStayExtras {
  fullName: string;
  phone: string;
  email: string;
  lookupCode: string;
  status: string;
}

export interface GuestStayCard {
  id: string;
  firstName: string;
  site: string;
  arrivalDate: string;
  departureDate: string;
  status: string;
}

export function isGuestStaffRole(role: UserRole | null | undefined): boolean {
  return can(role, 'view_guest_reservations');
}

export function staffFullName(stay: Pick<StaffStay, 'firstName' | 'lastName'>): string {
  return [stay.firstName, stay.lastName].filter(Boolean).join(' ').trim();
}

export function staffStayExtras(stay: StaffStay): StaffStayExtras {
  return {
    fullName: staffFullName(stay) || '—',
    phone: stay.phone || '—',
    email: stay.email || '—',
    lookupCode: stay.lookupCode || '—',
    status: stay.status || '—',
  };
}

export function staffStayToGuestCard(stay: StaffStay): GuestStayCard {
  return {
    id: stay.lookupCode,
    firstName: stay.firstName,
    site: stay.site || '',
    arrivalDate: stay.arrivalDate,
    departureDate: stay.departureDate,
    status: stay.status,
  };
}

export function staffSearchBody(q: string, date: string, page: number): {
  q: string;
  from: string;
  to: string;
  page: number;
} {
  const day = date.trim();
  return {
    q: q.trim(),
    from: day,
    to: day,
    page: page >= 1 ? Math.floor(page) : 1,
  };
}

export function guestStayCardLeaksStaffFields(card: GuestStayCard): boolean {
  const blob = JSON.stringify(card);
  return (
    'lastName' in card ||
    'email' in card ||
    'phone' in card ||
    'lookupCode' in card ||
    blob.includes('lookupCode')
  );
}
