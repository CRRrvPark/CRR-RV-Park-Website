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
    title: 'Crooked River Ranch RV Park | Terrebonne, Oregon — A Great Place to Hang Your Hat',
    description:
      'An old-fashioned RV park where guests feel like family. Full hookups from $62, golf next door, and Smith Rock State Park about 15 minutes away.',
    breadcrumb: 'Home',
    h1: {
      line1: 'A Great Place to Hang Your Hat',
      line2: '',
      eyebrow: 'Crooked River Ranch RV Park · Terrebonne, Oregon',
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
      'Amenities at Crooked River Ranch RV Park in Terrebonne, Oregon: swimming pool, golf next door, Wi-Fi, courts, playground, dog run, bathhouse, EV charging.',
    breadcrumb: 'Amenities',
    h1: { line1: 'Canyon-rim amenities', line2: 'for every stay.' },
  },
  'golf-stays': {
    title: 'Golf RV Stays in Terrebonne, Oregon | Crooked River Ranch RV Park',
    description:
      'Full hookup RV sites next to an 18-hole golf course in Terrebonne, Oregon. From $62 a night, with RV park guest discounts: $10 off 18 holes, $5 off 9.',
    breadcrumb: 'Golf Stays',
  },
  faq: {
    title: 'FAQ | Crooked River Ranch RV Park, Terrebonne, Oregon',
    description:
      'Answers to common questions about booking, cancellations, rates, check-in, pets, hookups, and amenities at Crooked River Ranch RV Park.',
    breadcrumb: 'FAQ',
  },
  'golf-course': {
    title: 'Crooked River Ranch Golf Course | Next to Crooked River Ranch RV Park',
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
    h1: { line1: 'Smith Rock, Bend, Sisters', line2: 'an easy drive away.' },
  },
};

export function pageSeo(slug: string): PageSeo | undefined {
  return PAGE_SEO[slug];
}
