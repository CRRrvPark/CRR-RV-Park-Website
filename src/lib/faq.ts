/**
 * Guest FAQ — facts already published on the public site.
 *
 * Cancellation/refund answers match /park-policies (non-refundable deposit,
 * 72-hour notice, 10 days on holiday weekends). Nightly / monthly rates are
 * the figures already shown on /book-now and /extended-stays.
 */

export interface FaqItem {
  question: string;
  answer: string;
  href?: string;
  linkLabel?: string;
}

export const PARK_FAQ: FaqItem[] = [
  {
    question: 'Where is Crooked River Ranch RV Park?',
    answer:
      '14875 Hays Rd, Terrebonne, OR 97760. The RV park sits on the Crooked River canyon rim in Central Oregon, about 15 minutes from Smith Rock State Park and Redmond, about 25 minutes from Bend, and about 30 minutes from Sisters.',
  },
  {
    question: 'How do I reserve a site?',
    answer:
      'Book online through Firefly Reservations, or call the office at 541-923-1441, Monday–Friday, 9:00 AM – 3:00 PM. The RV park office can help with site selection, groups, and winter monthly applications.',
    href: '/book-now',
  },
  {
    question: 'What are check-in and check-out times?',
    answer: 'Check-in is 2:00 PM. Check-out is 12:00 PM (noon).',
  },
  {
    question: 'What are the nightly rates?',
    answer:
      'Full hookup sites from $62/night, water & electric from $57/night, and tent or dry camp from $36/night. Rates exclude tax. There is a $6 reservation fee per booking. Good Sam, military/first responder, and Harvest Hosts members each receive 10% off nightly rates.',
    href: '/book-now',
  },
  {
    question: 'Do you offer monthly winter stays?',
    answer:
      'Yes. Monthly full-hookup sites are $850/month through April 30. Crooked River Ranch property owners have a $800 monthly rate. Apply on the Extended Stays page or call the office to check current availability.',
    href: '/extended-stays',
    linkLabel: 'Extended Stays page',
  },
  {
    question: 'Is the RV park open in winter?',
    answer:
      'Yes. Crooked River Ranch RV Park is open 365 days a year. The office is open Monday–Friday, 9:00 AM – 3:00 PM; the RV park is staffed and accessible every day.',
  },
  {
    question: 'Are pets allowed?',
    answer:
      'Yes. Maximum two pets per site. Pets must be on a leash no longer than 6 feet when outside the RV, may not be left outside unattended, and owners must clean up after them.',
  },
  {
    question: 'How long of an RV can you accommodate?',
    answer: 'Pull-through sites accommodate rigs up to 65 feet.',
  },
  {
    question: 'Is there a golf course?',
    answer:
      'Yes. An 18-hole canyon course sits next to the RV park — about 200 feet from RV sites to the first tee. RV park guests receive discounted green fees. The course is independently managed (crookedriverranchgc.com, pro shop 541-923-6343).',
    href: '/golf-course',
  },
  {
    question: 'Can I camp at Smith Rock?',
    answer:
      'Smith Rock State Park does not permit RV camping or hookups. Overnight camping there is walk-in tent camping at the Bivy. Crooked River Ranch RV Park is a full-hookup base about 15 minutes away.',
    href: '/area-guide',
  },
  {
    question: 'What about fires, generators, and quiet hours?',
    answer:
      'Quiet hours are 10:00 PM to 7:00 AM. Generators are not allowed at any time. No wood or charcoal fires; BBQs must be propane or electric. Propane fire pits are permitted with flames not exceeding 4 inches. These fire rules are year-round.',
    href: '/park-policies',
  },
  {
    question: 'What is the cancellation policy?',
    answer:
      'Deposits are required for all reservations and are non-refundable. If you cannot make a scheduled reservation, we will make every effort to reschedule within the calendar year. Requests to cancel with over 72 hours\' notice will only lose the deposit. Canceling without 72 hours\' notice requires full payment of the existing reservation. Holiday weekends require 10 days\' notice. Shortening days of a reservation can be made with 10 days\' advance notice from the start of the reservation. No refunds for early departures for any reason.',
    href: '/park-policies',
  },
  {
    question: 'Do you have Wi-Fi and EV charging?',
    answer:
      'Complimentary Wi-Fi is available to registered guests throughout the RV park. EV charging is a $15/night add-on at 30/50 amp pedestals — bring your own adapter.',
  },
  {
    question: 'Can I rent the gazebo?',
    answer:
      "Yes. You can rent the RV park gazebo for 4 hours ($25) or 8 hours ($50), and you don't need to be staying with us. Call the office at 541-923-1441, Monday–Friday, 9:00 AM – 3:00 PM.",
    href: '/amenities#gazebo',
  },
];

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
