/**
 * Guest-portal park facts — a leaf module safe to import from React islands.
 *
 * Do not import `site.ts` from here: that module pulls `virtual:file-route-slugs`
 * and would drag the marketing slug set into the guest-app client bundle.
 * Values must stay aligned with `src/lib/site.ts` (address, phone, reviews URL).
 *
 * Canonical street matches Google Maps: 14875 Hays Rd (no SW, never Lane).
 */

export const PARK_NAME = 'Crooked River Ranch RV Park';
export const PARK_SHORT_NAME = 'CRR RV Park';

export const PHONE_DISPLAY = '541-923-1441';
export const PHONE_TEL = 'tel:+15419231441';
export const OFFICE_EMAIL = 'rvpark@crookedriverranch.com';

export const STREET_ADDRESS = '14875 Hays Rd';
export const ADDRESS_LOCALITY = 'Terrebonne';
export const ADDRESS_REGION = 'OR';
export const ADDRESS_POSTAL = '97760';
export const FULL_ADDRESS = `${STREET_ADDRESS}, ${ADDRESS_LOCALITY}, ${ADDRESS_REGION} ${ADDRESS_POSTAL}`;

export const OFFICE_HOURS_BUSY =
  'Busy season (May 1 – Oct 1): Mon–Fri 9 AM–4 PM, Sat 9 AM–3 PM';
export const OFFICE_HOURS_OFFSEASON =
  'Fall & winter: Mon–Fri 9 AM–3 PM, closed weekends.';
export const OFFICE_HOURS = `${OFFICE_HOURS_BUSY}. ${OFFICE_HOURS_OFFSEASON}`;
export const CHECK_IN = '2:00 PM';
export const CHECK_OUT = '12:00 PM (noon)';
export const PARK_OPEN = 'Open 365 days a year';

export const DISCOUNT_DEADLINE =
  "Discount deadline: Call, text, email, or come by before 11 AM the day after arrival for Good Sam, military/first responder, and Harvest Hosts discounts. Saturday arrivals: before 11 AM Monday in fall and winter; in busy season, Monday applies only if you arrive after the office closes on Saturday (3 PM). Discounts can't be applied after payment is processed.";

/** Same sentences guests sign and /park-policies shows under Things to know. */
export const DISCOUNT_DEADLINE_LINES = [
  'Discount deadline: Call, text, email, or come by before 11 AM the day after arrival for Good Sam, military/first responder, and Harvest Hosts discounts.',
  'Saturday arrivals: before 11 AM Monday in fall and winter. In busy season, Monday applies only if you arrive after the office closes on Saturday (3 PM).',
  "Discounts can't be applied after payment is processed.",
] as const;

export const DISCOUNT_DEADLINE_SIGNED = DISCOUNT_DEADLINE_LINES.join('\n\n');

/** Canonical unfiltered Google reviews / Knowledge Panel URL. Never gate this. */
export const GOOGLE_REVIEWS_URL =
  'https://www.google.com/search?q=crooked+river+ranch+rv+park&si=AL3DRZEsmMGCryMMFSHJ3StBhOdZ2-6yYkXd_doETEE1OR-qOaxz-Wa7jb_95ElogqVVpkGrvX3PFXXWIYQiDFelErQ9QQDbJjqpe8ig1hJV3mU4HLSnBpn_GB838KNAuGcAbLVBdoYGwl03XMluXbveXREDWKzs6g%3D%3D';

export const FIREFLY_RESERVE_URL =
  'https://app.fireflyreservations.com/reserve/property/CROOKEDRIVERRANCHRVPARK';
export const FIREFLY_GUEST_PORTAL_URL =
  'https://app.fireflyreservations.com/GuestPortal/Property/CROOKEDRIVERRANCHRVPARK';

export const GOOGLE_DIRECTIONS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=14875+Hays+Rd%2C+Terrebonne%2C+OR+97760';
export const APPLE_MAPS_DIRECTIONS_URL =
  'https://maps.apple.com/?daddr=14875+Hays+Rd,+Terrebonne,+OR+97760';

export const LOGO_LIGHT_PATH = '/brand/crr-logo-light.svg';
export const PWA_ICON_192 = '/brand/pwa-192.png';
export const PWA_ICON_512 = '/brand/pwa-512.png';
export const PWA_ICON_180 = '/brand/pwa-180.png';
