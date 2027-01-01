/**
 * Public /park-policies rendering helpers.
 *
 * The page reads park_policies so Admin edits and Guest Portal signatures
 * stay on the same wording. Known published paragraphs keep the approved
 * public markup (strong labels, links, office hours, Things to know).
 */

import {
  DISCOUNT_DEADLINE,
  DISCOUNT_DEADLINE_LINES,
  OFFICE_HOURS_BUSY,
  OFFICE_HOURS_OFFSEASON,
} from './park-facts.ts';
import { FIREFLY_GUEST_PORTAL_URL } from './park-facts.ts';

export const POLICY_SECTION_IDS: Record<string, string> = {
  'arrival-and-departure': 'arrival-and-departure',
  'use-at-your-own-risk': 'safety-liability',
  'fire-rules-no-wood-or-charcoal-fires': 'fire-rules',
  'dump-station-and-trash': 'dump-station-and-trash',
  'deposits-and-cancellations': 'deposits-and-cancellations',
  'reservation-changes': 'reservation-changes',
  'quiet-hours': 'quiet-hours',
  parking: 'parking',
  'tent-sites': 'tent-sites',
  bathhouse: 'bathhouse',
  pets: 'pets',
  'rented-rvs': 'rented-rvs',
  'enforcing-the-rules': 'enforcing-the-rules',
};

export const POLICY_CONTENTS: Array<{ href: string; label: string }> = [
  { href: '#arrival-and-departure', label: 'Arrival and departure' },
  { href: '#safety-liability', label: 'Safety & liability' },
  { href: '#fire-rules', label: 'Fire rules' },
  { href: '#dump-station-and-trash', label: 'Dump station and trash' },
  { href: '#deposits-and-cancellations', label: 'Deposits and cancellations' },
  { href: '#reservation-changes', label: 'Reservation changes' },
  { href: '#quiet-hours', label: 'Quiet hours' },
  { href: '#parking', label: 'Parking' },
  { href: '#tent-sites', label: 'Tent sites' },
  { href: '#bathhouse', label: 'Bathhouse' },
  { href: '#pets', label: 'Pets' },
  { href: '#rented-rvs', label: 'Rented RVs' },
  { href: '#enforcing-the-rules', label: 'Enforcing the rules' },
  { href: '#questions', label: 'Questions' },
];

const STRONG_LABELS = [
  'Same-day arrivals',
  'After-hours arrival',
  'Choosing a site after hours',
  'Dump station',
  'Payment',
  'Saturday arrivals',
  'Leaving before the charge',
  'Quiet hours',
  'RV park',
];

const RESERVATION_CHANGES =
  'To change your dates or vehicle, use the Firefly guest portal, or email rvpark@crookedriverranch.com or call 541-923-1441.';

export type PolicyBlock =
  | { kind: 'hours' }
  | { kind: 'discount' }
  | { kind: 'html'; html: string };

export function escapePolicyHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function policySectionId(slug: string): string {
  return POLICY_SECTION_IDS[slug] ?? slug;
}

export function splitPolicyParagraphs(body: string): string[] {
  return body
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function formatPolicyParagraph(paragraph: string): string {
  if (paragraph === 'Check-in: 2:00 PM · Check-out: 12:00 Noon') {
    return '<strong>Check-in:</strong> 2:00 PM · <strong>Check-out:</strong> 12:00 Noon';
  }
  if (paragraph === RESERVATION_CHANGES) {
    return `To change your dates or vehicle, use the <a href="${FIREFLY_GUEST_PORTAL_URL}">Firefly guest portal</a>, or email <a href="mailto:rvpark@crookedriverranch.com">rvpark@crookedriverranch.com</a> or call 541-923-1441.`;
  }
  for (const label of STRONG_LABELS) {
    const prefix = `${label}:`;
    if (paragraph.startsWith(prefix)) {
      return `<strong>${escapePolicyHtml(label)}:</strong>${escapePolicyHtml(paragraph.slice(prefix.length))}`;
    }
  }
  return escapePolicyHtml(paragraph);
}

export function policyBlocks(body: string): PolicyBlock[] {
  const paragraphs = splitPolicyParagraphs(body);
  const blocks: PolicyBlock[] = [];
  for (let i = 0; i < paragraphs.length; i += 1) {
    const paragraph = paragraphs[i];
    if (
      paragraph === 'Office hours' &&
      paragraphs[i + 1] === OFFICE_HOURS_BUSY &&
      paragraphs[i + 2] === OFFICE_HOURS_OFFSEASON
    ) {
      blocks.push({ kind: 'hours' });
      i += 2;
      continue;
    }
    if (paragraph === DISCOUNT_DEADLINE) {
      blocks.push({ kind: 'discount' });
      continue;
    }
    if (
      paragraph === DISCOUNT_DEADLINE_LINES[0] &&
      paragraphs[i + 1] === DISCOUNT_DEADLINE_LINES[1] &&
      paragraphs[i + 2] === DISCOUNT_DEADLINE_LINES[2]
    ) {
      blocks.push({ kind: 'discount' });
      i += 2;
      continue;
    }
    blocks.push({ kind: 'html', html: formatPolicyParagraph(paragraph) });
  }
  return blocks;
}
