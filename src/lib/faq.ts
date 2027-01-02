/**
 * Guest FAQ for /faq. Copy matches the approved January 1, 2027 FAQ page.
 * JSON-LD uses the plain-text answers generated from the same items.
 */

export interface FaqItem {
  id?: string;
  question: string;
  answerHtml: string;
  answer: string;
}

export interface FaqGroup {
  heading: string;
  items: FaqItem[];
}

const FIREFLY = 'https://app.fireflyreservations.com/reserve/property/CROOKEDRIVERRANCHRVPARK';
const PORTAL = 'https://app.fireflyreservations.com/GuestPortal/Property/CROOKEDRIVERRANCHRVPARK';

const HOURS_HTML = `<p><strong>Office hours</strong></p><ul><li>Busy season (May 1 – Oct 1): Mon–Fri 9 AM–4 PM, Sat 9 AM–3 PM</li><li>Fall &amp; winter: Mon–Fri 9 AM–3 PM, closed weekends.</li></ul>`;
const HOURS_TEXT =
  'Office hours. Busy season (May 1 – Oct 1): Mon–Fri 9 AM–4 PM, Sat 9 AM–3 PM. Fall & winter: Mon–Fri 9 AM–3 PM, closed weekends.';

const DISCOUNT_HTML = `<aside class="discount-deadline"><h3 class="discount-deadline-title">Things to know</h3><ul><li><strong>Discount deadline:</strong> Call, text, email, or come by before <strong>11 AM the day after arrival</strong> for Good Sam, military/first responder, and Harvest Hosts discounts.</li><li><strong>Saturday arrivals:</strong> before <strong>11 AM Monday</strong> in fall and winter. In busy season, Monday applies only if you arrive after the office closes on Saturday (3 PM).</li><li>Discounts can't be applied after payment is processed.</li></ul></aside>`;
const DISCOUNT_TEXT =
  "Discount deadline: Call, text, email, or come by before 11 AM the day after arrival for Good Sam, military/first responder, and Harvest Hosts discounts. Saturday arrivals: before 11 AM Monday in fall and winter; in busy season, Monday applies only if you arrive after the office closes on Saturday (3 PM). Discounts can't be applied after payment is processed.";

const PAYMENT_HTML = `<ul><li><strong>Payment:</strong> The full stay is charged at 11 AM the day after arrival.</li><li><strong>Saturday arrivals:</strong> Charged at 11 AM Monday in fall and winter. In busy season, the Monday charge applies only if you arrive after the office closes on Saturday (3 PM).</li><li><strong>Leaving before the charge:</strong> We'll charge the card on your envelope or on file at 11 AM on the next office day.</li></ul>`;
const PAYMENT_TEXT =
  "Payment: The full stay is charged at 11 AM the day after arrival. Saturday arrivals: Charged at 11 AM Monday in fall and winter. In busy season, the Monday charge applies only if you arrive after the office closes on Saturday (3 PM). Leaving before the charge: We'll charge the card on your envelope or on file at 11 AM on the next office day.";

export const FAQ_GROUPS: FaqGroup[] = [
  {
    heading: 'Booking and reservations',
    items: [
      {
        question: 'How do I make a reservation?',
        answerHtml: `<p>Check availability and book on <a href="${FIREFLY}">Firefly</a>, or call 541-923-1441.</p>${HOURS_HTML}`,
        answer: `Check availability and book on Firefly, or call 541-923-1441. ${HOURS_TEXT}`,
      },
      {
        question: 'Can I book for the same day?',
        answerHtml: `<p>Yes, and you're welcome to drop on in any time, 24/7, if a site is open.</p><ul><li><strong>Online:</strong> Book on <a href="${FIREFLY}">Firefly</a>.</li><li><strong>During office hours:</strong> Stop by the office and we'll get you settled in.</li><li><strong>After hours:</strong> Check the map by the office door for available sites. Fill out an envelope from beside the door and put it in the after-hours drop box; we'll take care of it when the office opens.</li></ul>${DISCOUNT_HTML}`,
        answer: `Yes, and you're welcome to drop on in any time, 24/7, if a site is open. Online: Book on Firefly. During office hours: Stop by the office and we'll get you settled in. After hours: Check the map by the office door for available sites. Fill out an envelope from beside the door and put it in the after-hours drop box; we'll take care of it when the office opens. ${DISCOUNT_TEXT}`,
      },
      {
        question: 'What happens if I cancel?',
        answerHtml: `<ul><li>All reservations require a non-refundable deposit.</li><li>If you can't make it, we'll try to reschedule you within the same calendar year.</li><li>Cancel more than 72 hours ahead: you lose only the deposit.</li><li>Cancel without 72 hours' notice: full payment is required.</li><li>Holiday weekends: 10 days' notice to cancel.</li><li>No refunds for leaving early.</li><li>If you leave after arriving but before your payment is processed, the stay is still charged at the next scheduled 11 AM payment time.</li><li><a href="/park-policies">Full cancellation rules</a></li></ul>`,
        answer:
          "All reservations require a non-refundable deposit. If you can't make it, we'll try to reschedule you within the same calendar year. Cancel more than 72 hours ahead: you lose only the deposit. Cancel without 72 hours' notice: full payment is required. Holiday weekends: 10 days' notice to cancel. No refunds for leaving early. If you leave after arriving but before your payment is processed, the stay is still charged at the next scheduled 11 AM payment time. Full cancellation rules: /park-policies",
      },
      {
        question: 'Can I change my dates or stay longer?',
        answerHtml: `<p>Yes. Make changes in the <a href="${PORTAL}">Firefly guest portal</a>, or email <a href="mailto:rvpark@crookedriverranch.com">rvpark@crookedriverranch.com</a> or call 541-923-1441. We'll make the change and send you a confirmation email. Shortening a stay requires 10 days' advance notice from the start of the reservation.</p>`,
        answer:
          "Yes. Make changes in the Firefly guest portal, or email rvpark@crookedriverranch.com or call 541-923-1441. We'll make the change and send you a confirmation email. Shortening a stay requires 10 days' advance notice from the start of the reservation.",
      },
      {
        question: "Can I pick a specific site or change the RV I'm bringing?",
        answerHtml: `<p>Sites are assigned based on availability. Call the office to discuss site preferences. To change the RV or vehicle on your reservation, use the <a href="${PORTAL}">Firefly guest portal</a>, or email or call the office at 541-923-1441.</p>`,
        answer:
          'Sites are assigned based on availability. Call the office to discuss site preferences. To change the RV or vehicle on your reservation, use the Firefly guest portal, or email or call the office at 541-923-1441.',
      },
      {
        question: "I can't find my confirmation email. What should I do?",
        answerHtml: `<p>Call 541-923-1441 during office hours and we'll help you find your reservation.</p>${HOURS_HTML}`,
        answer: `Call 541-923-1441 during office hours and we'll help you find your reservation. ${HOURS_TEXT}`,
      },
      {
        question: 'Can you accommodate a group?',
        answerHtml: `<p>Yes. For groups of 10 or more, call the office to arrange adjacent sites. See <a href="/group-sites">group sites</a>.</p>`,
        answer: 'Yes. For groups of 10 or more, call the office to arrange adjacent sites. See group sites.',
      },
    ],
  },
  {
    heading: 'Rates and payments',
    items: [
      {
        question: 'How much does a night cost?',
        answerHtml: `<table class="faq-rate-table"><thead><tr><th>Site</th><th>Nightly rate</th></tr></thead><tbody><tr><td>Full hookup</td><td>$62</td></tr><tr><td>Water and electric</td><td>$57</td></tr><tr><td>Tent or dry camp</td><td>$36</td></tr></tbody></table><p>Plus tax and a $6 fee on every reservation.</p>`,
        answer:
          'Full hookup $62. Water and electric $57. Tent or dry camp $36. Plus tax and a $6 fee on every reservation.',
      },
      {
        question: 'Do you have weekly or monthly rates?',
        answerHtml: `<ul><li><strong>Full hookup, weekly:</strong> $372</li><li><strong>Winter monthly, full hookup:</strong> $850, or $800 for Crooked River Ranch property owners. Winter monthly stays run through April 30; <a href="/extended-stays">apply here</a>.</li><li>Rates don't include tax. Every reservation has a $6 fee.</li></ul>`,
        answer:
          "Full hookup, weekly: $372. Winter monthly, full hookup: $850, or $800 for Crooked River Ranch property owners. Winter monthly stays run through April 30; apply here. Rates don't include tax. Every reservation has a $6 fee.",
      },
      {
        question: 'How do deposits and payments work?',
        answerHtml: `<ul><li>Every reservation requires a non-refundable deposit.</li></ul>${PAYMENT_HTML}<ul><li>You can also pay your balance in the <a href="${PORTAL}">Firefly guest portal</a> or with the self-service QR code at the office. If you have a discount, tell us before paying.</li><li>Questions about a charge or receipt: call 541-923-1441.</li></ul>${DISCOUNT_HTML}`,
        answer: `Every reservation requires a non-refundable deposit. ${PAYMENT_TEXT} You can also pay your balance in the Firefly guest portal or with the self-service QR code at the office. If you have a discount, tell us before paying. Questions about a charge or receipt: call 541-923-1441. ${DISCOUNT_TEXT}`,
      },
      {
        question: 'Do you offer discounts?',
        answerHtml: `<p>Yes. Good Sam members, military members and first responders, and Harvest Hosts members get 10% off nightly rates.</p>${DISCOUNT_HTML}`,
        answer: `Yes. Good Sam members, military members and first responders, and Harvest Hosts members get 10% off nightly rates. ${DISCOUNT_TEXT}`,
      },
    ],
  },
  {
    heading: 'Arriving and leaving',
    items: [
      {
        question: 'Where are you located?',
        answerHtml: `<p>14875 Hays Rd, Terrebonne, OR 97760. Approximate drive times: Smith Rock State Park and Redmond, 15 minutes; Bend, 25 minutes; Sisters, 30 minutes.</p>`,
        answer:
          '14875 Hays Rd, Terrebonne, OR 97760. Approximate drive times: Smith Rock State Park and Redmond, 15 minutes; Bend, 25 minutes; Sisters, 30 minutes.',
      },
      {
        question: 'What time are check-in and check-out?',
        answerHtml: `<ul><li><strong>Check-in:</strong> 2 PM</li><li><strong>Check-out:</strong> noon</li><li>Early arrival or late checkout may be available. Call the office to arrange it.</li><li>Arriving when the office is closed? See <a href="#after-hours-arrival">after-hours arrival</a>.</li></ul>${HOURS_HTML}${DISCOUNT_HTML}`,
        answer: `Check-in: 2 PM. Check-out: noon. Early arrival or late checkout may be available. Call the office to arrange it. Arriving when the office is closed? See after-hours arrival. ${HOURS_TEXT} ${DISCOUNT_TEXT}`,
      },
      {
        id: 'after-hours-arrival',
        question: 'What if I arrive after the office closes?',
        answerHtml: `<p>Glad you made it. You can check yourself in after hours.</p><ul><li><strong>Find a site:</strong> If you don't have one yet, check the map on the board by the office door. It's updated daily and highlights the available sites you can choose from.</li><li><strong>Self-service check-in:</strong> Scan the QR code at the office to check in and pay your balance. If you have a discount, tell us before paying.</li><li><strong>Or use an envelope:</strong> Take an envelope from beside the office door, head to your site, and settle up later. Without a reservation, fill out the envelope and put it in the after-hours drop box; the office will take care of it when it opens.</li></ul>${PAYMENT_HTML}${DISCOUNT_HTML}`,
        answer: `Glad you made it. You can check yourself in after hours. Find a site: If you don't have one yet, check the map on the board by the office door. It's updated daily and highlights the available sites you can choose from. Self-service check-in: Scan the QR code at the office to check in and pay your balance. If you have a discount, tell us before paying. Or use an envelope: Take an envelope from beside the office door, head to your site, and settle up later. Without a reservation, fill out the envelope and put it in the after-hours drop box; the office will take care of it when it opens. ${PAYMENT_TEXT} ${DISCOUNT_TEXT}`,
      },
      {
        question: 'Are you open year-round?',
        answerHtml: `<p>Yes, 365 days a year.</p>`,
        answer: 'Yes, 365 days a year.',
      },
    ],
  },
  {
    heading: 'Sites and RV needs',
    items: [
      {
        question: 'What kinds of hookups do you have, and how long can my RV be?',
        answerHtml: `<ul><li><strong>Full hookup:</strong> Water, 30/50 amp electric, and sewer. Pull-throughs up to 65 ft.</li><li><strong>Water and electric:</strong> Water and 30/50 amp electric. Back-in sites up to 50 ft.</li><li><strong>Tent or dry camp:</strong> No hookups. See the <a href="/park-map">RV park map</a>.</li></ul>`,
        answer:
          'Full hookup: Water, 30/50 amp electric, and sewer. Pull-throughs up to 65 ft. Water and electric: Water and 30/50 amp electric. Back-in sites up to 50 ft. Tent or dry camp: No hookups. See the RV park map.',
      },
      {
        question: 'Can I camp in a tent?',
        answerHtml: `<p>Yes. Tent sites are $36 a night, plus tax and the $6 reservation fee.</p>`,
        answer: 'Yes. Tent sites are $36 a night, plus tax and the $6 reservation fee.',
      },
      {
        question: 'Can more than one tent share a tent site?',
        answerHtml: `<p>Yes. Most tent sites fit 2–3 small tents or one big tent, and a couple of sites can fit up to four.</p><ul><li>Keep all your tents and gear within your site, and respect your neighbors.</li><li>If a tent spills into a neighboring site, we'll ask you to move it or take it down, or you'll need to pay for the extra site.</li></ul>`,
        answer:
          "Yes. Most tent sites fit 2–3 small tents or one big tent, and a couple of sites can fit up to four. Keep all your tents and gear within your site, and respect your neighbors. If a tent spills into a neighboring site, we'll ask you to move it or take it down, or you'll need to pay for the extra site.",
      },
      {
        question: 'How does the dump station work?',
        answerHtml: `<p>$15, paid at the card reader. Open 24/7, with a clean-out hose.</p>`,
        answer: '$15, paid at the card reader. Open 24/7, with a clean-out hose.',
      },
      {
        question: 'Are pets allowed?',
        answerHtml: `<p>Yes. Bring your dog to the on-site dog run, or walk the paved paths around the RV park. Outside your RV, keep pets on a leash no longer than six feet, except in the dog run, and clean up after them.</p>`,
        answer:
          'Yes. Bring your dog to the on-site dog run, or walk the paved paths around the RV park. Outside your RV, keep pets on a leash no longer than six feet, except in the dog run, and clean up after them.',
      },
      {
        question: 'Can I have a campfire?',
        answerHtml: `<p>No wood or charcoal fires at any time. BBQs must be propane or electric. Propane fire pits are allowed with flames no higher than 4 inches. Quiet hours are 10 PM–7 AM, and generators aren't allowed.</p>`,
        answer:
          "No wood or charcoal fires at any time. BBQs must be propane or electric. Propane fire pits are allowed with flames no higher than 4 inches. Quiet hours are 10 PM–7 AM, and generators aren't allowed.",
      },
    ],
  },
  {
    heading: 'Amenities and nearby activities',
    items: [
      {
        question: 'Is there Wi-Fi?',
        answerHtml: `<p>Yes, free Wi-Fi for registered guests.</p>`,
        answer: 'Yes, free Wi-Fi for registered guests.',
      },
      {
        question: 'Are there showers and restrooms?',
        answerHtml: `<p>Yes. The bathhouse has hot showers and restrooms, plus laundry facilities.</p>`,
        answer: 'Yes. The bathhouse has hot showers and restrooms, plus laundry facilities.',
      },
      {
        question: 'Is the bathhouse open at night?',
        answerHtml: `<p>Yes, the bathhouse is open 24/7.</p><ul><li>Guests with a reservation can get the door code.</li><li>Arriving after hours without a reservation? Contact the camp host at site C1A for the code, at any hour.</li></ul>`,
        answer:
          'Yes, the bathhouse is open 24/7. Guests with a reservation can get the door code. Arriving after hours without a reservation? Contact the camp host at site C1A for the code, at any hour.',
      },
      {
        question: 'Is there a swimming pool?',
        answerHtml: `<p>Yes. The heated pool is usually open May through September and is included with your site. It's not a saltwater pool.</p>`,
        answer:
          "Yes. The heated pool is usually open May through September and is included with your site. It's not a saltwater pool.",
      },
      {
        question: 'Is there golf nearby?',
        answerHtml: `<p>Yes. An 18-hole golf course surrounds the RV park, running along the edge of the canyon. RV park guests, including monthly guests, get $10 off 18 holes and $5 off 9 holes. The course is independently run; tee times and current green fees are available from the <a href="https://www.crookedriverranchgc.com">pro shop</a>, 541-923-6343.</p>`,
        answer:
          'Yes. An 18-hole golf course surrounds the RV park, running along the edge of the canyon. RV park guests, including monthly guests, get $10 off 18 holes and $5 off 9 holes. The course is independently run; tee times and current green fees are available from the pro shop, 541-923-6343.',
      },
      {
        question: 'Are there hiking trails nearby?',
        answerHtml: `<p>Yes. See <a href="https://crookedriverranchrv.com/trails">nearby trails</a>, or head to Smith Rock State Park, about 15 minutes away by car.</p>`,
        answer:
          'Yes. See nearby trails, or head to Smith Rock State Park, about 15 minutes away by car.',
      },
      {
        question: 'Where can I get food or camping supplies?',
        answerHtml: `<ul><li><strong>Camp store:</strong> Small store in the office lobby. In-person sales only; no propane.</li><li><strong>Trading Post:</strong> A separate business about half a mile up the road, for propane, groceries, and deli food.</li><li><strong>Restaurants:</strong> See <a href="/dining">local dining</a>.</li><li><strong>Breakfast:</strong> No food is served at the RV park. The Trading Post serves biscuits and gravy, coffee, and other food.</li></ul>`,
        answer:
          'Camp store: Small store in the office lobby. In-person sales only; no propane. Trading Post: A separate business about half a mile up the road, for propane, groceries, and deli food. Restaurants: See local dining. Breakfast: No food is served at the RV park. The Trading Post serves biscuits and gravy, coffee, and other food.',
      },
    ],
  },
];

export const PARK_FAQ: FaqItem[] = FAQ_GROUPS.flatMap((group) => group.items);

export function faqPageSchema(pageUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntityOfPage: pageUrl,
    mainEntity: PARK_FAQ.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
