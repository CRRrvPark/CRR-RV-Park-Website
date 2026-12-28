/**
 * Guest-portal form options — safe to import from React islands.
 * Keep parsing / crypto / email in `guest-portal.ts`.
 */

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const HONEYPOT_FIELD = 'website';

export const REQUEST_CATEGORIES = [
  { id: 'utilities', label: 'Power / Water / Sewer' },
  { id: 'wifi', label: 'Wi-Fi' },
  { id: 'bathhouse', label: 'Bathhouse / Laundry' },
  { id: 'grounds', label: 'Grounds / Site' },
  { id: 'other', label: 'Other' },
] as const;

export const URGENCIES = [
  { id: 'routine', label: 'Routine' },
  { id: 'today', label: 'Today' },
  { id: 'urgent', label: 'Urgent' },
] as const;

export const FEEDBACK_TOPICS = [
  { id: 'question', label: 'General Question' },
  { id: 'suggestion', label: 'Feedback / Suggestion' },
  { id: 'compliment', label: 'Compliment' },
  { id: 'concern', label: 'Concern' },
] as const;

export type RequestCategoryId = (typeof REQUEST_CATEGORIES)[number]['id'];
export type UrgencyId = (typeof URGENCIES)[number]['id'];
export type FeedbackTopicId = (typeof FEEDBACK_TOPICS)[number]['id'];
