/**
 * Code-owned SEO titles, metas, and hero H1s for public marketing pages.
 * CMS rows still supply body copy; these strings keep brand + local queries
 * consistent without waiting on a dashboard edit.
 */

export interface HeroHeading {
  line1: string;
  line2: string;
  eyebrow?: string;
}

export interface PageSeo {
  title: string;
  description: string;
  breadcrumb: string;
  h1?: HeroHeading;
}

export const PAGE_SEO: Record<string, PageSeo> = {
  index: {
    title: 'Crooked River Ranch RV Park | Terrebonne, Oregon',
    description:
      'Official site of Crooked River Ranch RV Park in Terrebonne, Oregon — 15 minutes from Smith Rock. Full hookups, golf next door, monthly stays. Book direct.',
    breadcrumb: 'Home',
    h1: {
      line1: 'Crooked River Ranch',
      line2: 'RV Park',
      eyebrow: 'Official site · Terrebonne, Oregon · Open 365 days',
    },
  },
  'book-now': {
    title: 'Book Crooked River Ranch RV Park | Terrebonne Reservations',
    description:
      'Book Crooked River Ranch RV Park in Terrebonne, Oregon. Live Firefly availability, full hookups from $62/night, tent sites from $36. Open year-round.',
    breadcrumb: 'Reservations',
    h1: { line1: 'Book your site', line2: 'on the canyon rim.' },
  },
  amenities: {
    title: 'RV Park Amenities in Terrebonne, Oregon | Crooked River Ranch RV Park',
    description:
      'Amenities at Crooked River Ranch RV Park in Terrebonne, Oregon: saltwater pool, golf next door, Wi-Fi, courts, playground, dog run, bathhouse, EV charging.',
    breadcrumb: 'Amenities',
    h1: { line1: 'Canyon-rim amenities', line2: 'for every stay.' },
  },
  'golf-stays': {
    title: 'Golf RV Stays in Terrebonne, Oregon | Crooked River Ranch RV Park',
    description:
      'Park your rig 200 feet from an 18-hole canyon course. Full hookup RV sites with discounted green fees at Crooked River Ranch RV Park. Book your golf stay.',
    breadcrumb: 'Golf Stays',
  },
  'golf-course': {
    title: 'Crooked River Ranch Golf Course | 18-Hole Canyon Course Oregon',
    description:
      '18-hole par 71 golf course on the rim of the Crooked River Gorge. RV park guests get $10 off 18 holes. Walking distance from Crooked River Ranch RV Park.',
    breadcrumb: 'Golf Course',
  },
  'group-sites': {
    title: 'Group RV Sites in Central Oregon | Crooked River Ranch RV Park',
    description:
      'Book group RV sites at Crooked River Ranch RV Park. Reunions, rallies, and canyon-rim stays with adjacent sites, full hookups, golf, dining, and a pool.',
    breadcrumb: 'Group Sites',
  },
  'area-guide': {
    title: 'Smith Rock & Central Oregon Area Guide | Crooked River Ranch RV Park',
    description:
      'Explore Smith Rock, Bend, Sisters, hiking, fishing, golf, and skiing from Crooked River Ranch RV Park, your canyon-rim basecamp in Terrebonne, Oregon.',
    breadcrumb: 'Area Guide',
    h1: { line1: 'Smith Rock, Bend, Sisters', line2: 'from the canyon rim.' },
  },
};

export function pageSeo(slug: string): PageSeo | undefined {
  return PAGE_SEO[slug];
}

export interface LandingFaq {
  question: string;
  answer: string;
}

export interface LandingPageCopy {
  slug: string;
  title: string;
  description: string;
  breadcrumb: string;
  eyebrow: string;
  h1Line1: string;
  h1Line2: string;
  heroSub: string;
  heroImage: string;
  heroAlt: string;
  introHeading: string;
  intro: string[];
  sections: { heading: string; body: string[] }[];
  faqs: LandingFaq[];
  related: { href: string; label: string }[];
}

export const LANDING_PAGES: Record<string, LandingPageCopy> = {
  'rv-park-near-smith-rock': {
    slug: 'rv-park-near-smith-rock',
    title: 'RV Park near Smith Rock | Crooked River Ranch RV Park, Terrebonne',
    description:
      'RV park near Smith Rock State Park: Crooked River Ranch RV Park in Terrebonne, Oregon. Full-hookup camping 15 minutes away. Smith Rock does not allow RVs.',
    breadcrumb: 'RV Park near Smith Rock',
    eyebrow: 'Terrebonne, Oregon · 15 minutes from Smith Rock',
    h1Line1: 'RV park near',
    h1Line2: 'Smith Rock.',
    heroSub:
      'Crooked River Ranch RV Park is the closest full-hookup option to Smith Rock State Park — about 15 minutes from the canyon rim in Terrebonne.',
    heroImage: '/images/smith_rock.jpg',
    heroAlt: 'Smith Rock State Park near Crooked River Ranch RV Park in Terrebonne, Oregon',
    introHeading: 'Camp close to Smith Rock, with hookups.',
    intro: [
      'Smith Rock State Park is one of Central Oregon’s best-known climbing and hiking destinations. It does not permit RV camping. The park has walk-in tent camping at the Bivy, with limited sites, no hookups, and no dump facilities.',
      'Crooked River Ranch RV Park sits on the Crooked River canyon rim at 14875 Hays Rd, Terrebonne, OR 97760. Guests use it as a full-hookup base for Smith Rock climbing, the Crooked River Loop, Misery Ridge, and nearby canyon trails.',
    ],
    sections: [
      {
        heading: 'What you get at the RV park',
        body: [
          'The park is open 365 days a year, with 109 sites across four loops. Full-hookup sites start at $62/night, water and electric at $57/night, and tent or dry camp at $36/night. Rates exclude tax. There is a $6 reservation fee. Pull-throughs accommodate rigs up to 65 feet.',
          'Amenities already listed on this site include a seasonal saltwater pool, renovated bathhouse, dog run, complimentary Wi-Fi for registered guests, and EV charging at 30/50 amp pedestals ($15/night, bring your own adapter). An 18-hole canyon golf course sits next to the park.',
        ],
      },
      {
        heading: 'Getting here from Highway 97',
        body: [
          'From Highway 97, turn west onto SW Lower Bridge Way between Redmond and Terrebonne. Follow Lower Bridge Way approximately 5 miles, turn left onto SW Clubhouse Road, then right onto Hays Rd. The RV park entrance is on the left at 14875 Hays Rd, Terrebonne, OR 97760.',
          'From Redmond, head north on Highway 97 for about 10 minutes to the Lower Bridge Way turnoff. From Bend, head north on Highway 97 for about 20 minutes. Check the reservations page for any posted construction detours on Lower Bridge Way.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can I camp overnight at Smith Rock in an RV?',
        answer:
          'No. Smith Rock State Park does not permit RV camping. Crooked River Ranch RV Park is the closest full-hookup option, about 15 minutes away.',
      },
      {
        question: 'How far is the RV park from Smith Rock?',
        answer:
          'About 15 minutes. The park is at 14875 Hays Rd, Terrebonne, OR 97760, on the Crooked River canyon rim.',
      },
      {
        question: 'Do you have full hookups for climbing or hiking trips?',
        answer:
          'Yes. Full-hookup sites include water, electric (30/50 amp), and sewer. Pull-throughs take rigs up to 65 feet. Book online or call 541-923-1441.',
      },
      {
        question: 'Is the park open year-round for Smith Rock visits?',
        answer:
          'Yes. Crooked River Ranch RV Park is open 365 days a year. The office is open Monday–Friday, 9:00 AM – 3:00 PM.',
      },
    ],
    related: [
      { href: '/area-guide', label: 'Central Oregon area guide' },
      { href: '/trails', label: 'Hiking trails' },
      { href: '/camping-near-redmond-oregon', label: 'Camping near Redmond' },
      { href: '/rv-park-near-bend-sisters', label: 'RV park near Bend & Sisters' },
    ],
  },
  'camping-near-redmond-oregon': {
    slug: 'camping-near-redmond-oregon',
    title: 'Camping near Redmond, Oregon | Crooked River Ranch RV Park',
    description:
      'Camping near Redmond, Oregon at Crooked River Ranch RV Park in Terrebonne. Full hookups, open 365 days, about 15 minutes from Redmond. Book your site.',
    breadcrumb: 'Camping near Redmond',
    eyebrow: 'Terrebonne, Oregon · near Redmond',
    h1Line1: 'Camping near',
    h1Line2: 'Redmond, Oregon.',
    heroSub:
      'Full-hookup RV camping and tent sites on the Crooked River canyon rim, about 15 minutes from Redmond and Roberts Field.',
    heroImage: '/images/canyon_day.jpg',
    heroAlt: 'Canyon rim campsites at Crooked River Ranch RV Park near Redmond, Oregon',
    introHeading: 'A canyon-rim campground a short drive from Redmond.',
    intro: [
      'Crooked River Ranch RV Park is in Terrebonne, Oregon, not inside Redmond city limits. The area guide lists Redmond at about 15 minutes from the park. Roberts Field in Redmond is the closest commercial airport.',
      'Guests who search for camping near Redmond use the park for full hookups, pull-throughs, golf next door, and a quieter canyon setting than an in-town lot. Nightly rates, monthly winter stays, and live availability are on the reservations page.',
    ],
    sections: [
      {
        heading: 'RV camping and tent sites',
        body: [
          'Full hookup from $62/night, water and electric from $57/night, and tent or dry camp from $36/night. Rates exclude tax. A $6 reservation fee applies. Good Sam, military/first responder, and Harvest Hosts members receive 10% off nightly rates.',
          'The park is open every day of the year. Check-in is 2:00 PM and check-out is 12:00 PM. Pets are welcome, maximum two per site, on a leash no longer than 6 feet.',
        ],
      },
      {
        heading: 'Redmond, Smith Rock, and the airport',
        body: [
          'Redmond is the region’s airport hub and has a growing downtown restaurant and brewery scene, plus Cline Buttes hiking nearby. Smith Rock State Park is also about 15 minutes from the RV park.',
          'From Redmond, drive north on Highway 97 about 10 minutes to SW Lower Bridge Way, then follow the posted route to 14875 Hays Rd, Terrebonne, OR 97760. Call 541-923-1441 if you need help finding the entrance.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Is Crooked River Ranch RV Park in Redmond?',
        answer:
          'The park address is 14875 Hays Rd, Terrebonne, OR 97760. Redmond is about 15 minutes away, and the Highway 97 turnoff is about 10 minutes north of Redmond.',
      },
      {
        question: 'Can I camp near Redmond Roberts Field airport?',
        answer:
          'Yes. The park is a short drive from Roberts Field in Redmond. Book a full-hookup, water-and-electric, tent, or dry-camp site through Firefly Reservations.',
      },
      {
        question: 'Do you offer monthly stays near Redmond?',
        answer:
          'Yes. Monthly full-hookup sites are $850/month through April 30. Apply on the Extended Stays page or call the office for current availability.',
      },
      {
        question: 'How do I book a campsite near Redmond?',
        answer:
          'Reserve online through Firefly for live availability, or call 541-923-1441 Monday–Friday, 9:00 AM – 3:00 PM.',
      },
    ],
    related: [
      { href: '/book-now', label: 'Rates and reservations' },
      { href: '/extended-stays', label: 'Monthly winter stays' },
      { href: '/rv-park-near-smith-rock', label: 'RV park near Smith Rock' },
      { href: '/rv-park-near-bend-sisters', label: 'RV park near Bend & Sisters' },
    ],
  },
  'rv-park-near-bend-sisters': {
    slug: 'rv-park-near-bend-sisters',
    title: 'RV Park near Bend & Sisters | Central Oregon | Crooked River Ranch',
    description:
      'RV park near Bend and Sisters, Oregon: Crooked River Ranch RV Park in Terrebonne. Full hookups on the Central Oregon canyon rim, golf next door. Book direct.',
    breadcrumb: 'RV Park near Bend & Sisters',
    eyebrow: 'Central Oregon · near Bend, Sisters, and Redmond',
    h1Line1: 'RV park near Bend',
    h1Line2: 'and Sisters.',
    heroSub:
      'A full-hookup Central Oregon basecamp on the Crooked River canyon rim — about 25 minutes from Bend and 30 minutes from Sisters.',
    heroImage: '/images/central_oregon.jpg',
    heroAlt: 'Central Oregon high desert near Crooked River Ranch RV Park, Bend, and Sisters',
    introHeading: 'Stay on the canyon rim, then drive to Bend or Sisters.',
    intro: [
      'Crooked River Ranch RV Park is in Terrebonne, Oregon. The homepage lists Redmond, Bend, and Sisters as about 25 minutes away, and the area guide lists Bend at 25 minutes and Sisters at 30 minutes. This is a nearby Central Oregon RV park, not an in-town Bend or Sisters park.',
      'Guests use the canyon rim as a quieter base for Bend breweries and the Deschutes, Sisters’ western downtown, Smith Rock, and winter monthly stays. The park is open 365 days a year.',
    ],
    sections: [
      {
        heading: 'Why RVers base here for Central Oregon',
        body: [
          'You get full hookups, pull-throughs to 65 feet, a seasonal saltwater pool, and an adjacent 18-hole golf course without parking in downtown Bend. Nightly full-hookup rates start at $62. Monthly winter full-hookup sites are $850/month through April 30.',
          'From Bend, head north on Highway 97 for about 20 minutes to SW Lower Bridge Way. The park address is 14875 Hays Rd, Terrebonne, OR 97760. Call 541-923-1441 for site selection help.',
        ],
      },
      {
        heading: 'Bend, Sisters, and Smith Rock from one site',
        body: [
          'Bend is the brewery and outdoor town on the Deschutes, with the Old Mill District, Drake Park, and trail networks close to downtown. Sisters is the western-themed town toward the Cascades, with the Sisters Rodeo in June and the Outdoor Quilt Show in July.',
          'Smith Rock State Park is about 15 minutes from the RV park and does not permit RV camping. See the area guide for trails, fishing, and seasonal notes already published on this site.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Is this an RV park in Bend, Oregon?',
        answer:
          'No. Crooked River Ranch RV Park is at 14875 Hays Rd, Terrebonne, OR 97760. Bend is about 25 minutes away, which is why guests use it as an RV park near Bend.',
      },
      {
        question: 'How far is the park from Sisters?',
        answer:
          'The area guide lists Sisters at about 30 minutes from the canyon rim. Smith Rock is about 15 minutes, and Redmond is about 15 minutes.',
      },
      {
        question: 'Is there affordable monthly RV living in Central Oregon here?',
        answer:
          'Winter monthly full-hookup sites are $850/month through April 30. Property owners have an $800 monthly rate. Apply on the Extended Stays page.',
      },
      {
        question: 'How do I reserve a site near Bend or Sisters?',
        answer:
          'Book online through Firefly Reservations or call 541-923-1441 Monday–Friday, 9:00 AM – 3:00 PM.',
      },
    ],
    related: [
      { href: '/area-guide', label: 'Bend, Sisters, and Smith Rock guide' },
      { href: '/extended-stays', label: 'Monthly RV stays' },
      { href: '/rv-park-near-smith-rock', label: 'RV park near Smith Rock' },
      { href: '/camping-near-redmond-oregon', label: 'Camping near Redmond' },
    ],
  },
};

export function landingFaqSchema(
  pageUrl: string,
  faqs: LandingFaq[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntityOfPage: pageUrl,
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}
