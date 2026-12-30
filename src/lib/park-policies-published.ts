/**
 * Generated from src/content/park-policies-page-source.astro by scripts/generate-park-policies-published.ts.
 * Do not edit by hand. Re-run the generator if the published page source changes.
 */

import type { ParkPolicyClarification, PublishedParkPolicy } from './park-policies-from-page';

export const PUBLISHED_PARK_POLICIES: PublishedParkPolicy[] = [
  {
    "slug": "arrival-and-departure-times",
    "label": "Check-In & Check-Out",
    "title": "Arrival and departure times.",
    "body": "Check-in: 2:00 PM. Check-out: 12:00 Noon.\n\nProperty owners in good standing may use the RV Park at property owner rates. All persons must comply with seasons, overnight length-of-stay limits, and check-in/check-out times. All persons shall observe posted signs, posted notices, and instructions from park employees. The registered guest is financially responsible for all individuals and pets at their site and for any damage caused to the park.",
    "sortOrder": 10
  },
  {
    "slug": "use-at-your-own-risk",
    "label": "Safety & Liability",
    "title": "Use at your own risk.",
    "body": "All persons using the facilities do so at their own risk. The RV Park is not responsible for accidents due to wind, fire, theft, natural disasters, or personal negligence. The park is located adjacent to a golf course, and guests acknowledge the risk of golf balls entering the RV park with the potential of causing bodily injury or property damage. Guests assume such risks and agree to hold Crooked River Ranch C&MA harmless.",
    "sortOrder": 20
  },
  {
    "slug": "no-wood-or-charcoal-fires",
    "label": "Fire Safety",
    "title": "No wood or charcoal fires.",
    "body": "Due to extreme fire danger, no wood or charcoal fires are allowed at any time. All BBQs must be propane or electric. Propane fire pits are permitted, but flames cannot exceed 4 inches. This rule is enforced year-round.",
    "sortOrder": 30
  },
  {
    "slug": "waste-disposal-rules",
    "label": "Dump Station",
    "title": "Waste disposal rules.",
    "body": "The dump station is available for a fee. Recreational vehicle sewage and gray water holding tank contents must be disposed of at the designated dump station only. No dumping household garbage — violators will be prosecuted. No washing RVs in the park.",
    "sortOrder": 40
  },
  {
    "slug": "deposits-and-cancellations",
    "label": "Reservations",
    "title": "Deposits and cancellations.",
    "body": "Deposits are required for all reservations and are non-refundable.\n\nIf you cannot make a scheduled reservation, we will make every effort to reschedule within the calendar year. Requests to cancel with over 72 hours' notice will only lose the deposit. Canceling without 72 hours' notice requires full payment of the existing reservation.\n\nRequests to cancel reservations for a holiday weekend require 10 days' notice. Shortening days of a reservation can be made with 10 days' advance notice from the start of the reservation. No refunds for early departures for any reason.",
    "sortOrder": 50
  },
  {
    "slug": "10-pm-to-7-am",
    "label": "Quiet Hours",
    "title": "10 PM to 7 AM.",
    "body": "No loud noises or music during quiet hours. Generators are not allowed at any time. Please be respectful of your neighbors.",
    "sortOrder": 60
  },
  {
    "slug": "registered-guests-only",
    "label": "Parking & Vehicles",
    "title": "Registered guests only.",
    "body": "Parking in the RV Park is for registered guests only. Abandoning a vehicle or leaving one unattended for 72 hours or more without permission from the park manager is prohibited. Vehicles abandoned for 72 hours or more, or vehicles owned by a person who has been excluded from park property or who is in violation of criminal trespass, may be towed at the owner's expense.",
    "sortOrder": 70
  },
  {
    "slug": "pets-are-welcome-with-conditions",
    "label": "Pet Policy",
    "title": "Pets are welcome with conditions.",
    "body": "A handler is responsible for the behavior of their domestic animal and must keep it under physical control at all times — either confined or on a leash no longer than six feet. Animals may not be left outside the RV unattended.\n\nHandlers must prevent barking, harassing, injuring, or intimidating people, wildlife, and other animals. Aggressive animals are not allowed. You must clean up after your pet immediately. Maximum two pets per site.",
    "sortOrder": 80
  },
  {
    "slug": "rental-units-require-notice",
    "label": "Rented RVs",
    "title": "Rental units require notice.",
    "body": "Rented RVs require notice to the RV Park Office. Renters are subject to an additional night charge if the RV is not removed by the noon checkout time.",
    "sortOrder": 90
  },
  {
    "slug": "park-management-authority",
    "label": "Management Rights",
    "title": "Park management authority.",
    "body": "Management has sole discretion for enforcing and interpreting all RV park rules. RV Park management reserves the right to eject anyone in violation of these rules and regulations, or if their behavior disrupts other guests or appears threatening to guests or staff.\n\nThere are no refunds for voluntary departure, ejection, or acts of nature. Management reserves the right to amend, revise, or add to these rules at any time. A park manager or designated employee may take any action necessary to protect the safety or health of the public or to protect park resources.",
    "sortOrder": 100
  }
];

export const PARK_POLICY_CLARIFICATION: ParkPolicyClarification = {
  "label": "Questions?",
  "title": "Call the office for clarification.",
  "body": "If you have questions about any park policy, call us at 541-923-1441 (Monday–Friday, 9 AM – 3 PM) or stop by the office."
};

export const PUBLISHED_POLICY_LABELS: Record<string, string> = Object.fromEntries(
  PUBLISHED_PARK_POLICIES.map((policy) => [policy.slug, policy.label]),
);
