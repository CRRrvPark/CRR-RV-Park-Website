/**
 * Visible FAQ for /extended-stays. Answers use facts already published on
 * the site (rates, requirements, park policies, golf discount, fire rules).
 * FAQPage JSON-LD must list these same questions and answers.
 */

export interface ExtendedStayFaqItem {
  question: string;
  answer: string;
}

export const EXTENDED_STAY_FAQ: ExtendedStayFaqItem[] = [
  {
    question: 'How much is a monthly site at Crooked River Ranch RV Park?',
    answer:
      'Winter full-hookup monthly sites are $850/month through April 30. Crooked River Ranch property owners pay $800/month. Rates exclude tax.',
  },
  {
    question: 'How long can I stay on a monthly site?',
    answer:
      'Winter monthly stays run through April 30, and monthly guests vacate by April 30.',
  },
  {
    question: 'How do I apply?',
    answer:
      'Use the application on this page or call 541-923-1441. We follow up within 1–2 business days.',
  },
  {
    question: 'Are there requirements for monthly guests?',
    answer:
      'RVs must be no more than 10 years old unless approved after an in-person inspection. Proof of RV insurance is required, and a background check is part of the application. Maximum 3 occupants, 2 pets, and 2 vehicles.',
  },
  {
    question: "What's included?",
    answer:
      'Full hookups (water, electric, sewer).',
  },
  {
    question: 'What is the cancellation policy?',
    answer:
      'Deposits are non-refundable. Cancelling with more than 72 hours\' notice loses only the deposit. Holiday weekends need 10 days\' notice. Full details are on the Park Policies page.',
  },
  {
    question: 'Can I golf while staying monthly?',
    answer:
      'Yes. The Crooked River Ranch Golf Course is next door, and park guests get $10 off 18 holes and $5 off 9 holes. The course is independently managed; tee times go through the pro shop at 541-923-6343.',
  },
  {
    question: 'Are fires allowed?',
    answer:
      'No wood or charcoal fires. Propane fire pits are permitted, with flames no higher than 4 inches.',
  },
];

export function extendedStayFaqSchema(pageUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntityOfPage: pageUrl,
    mainEntity: EXTENDED_STAY_FAQ.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
