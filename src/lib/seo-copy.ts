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
    h1: { line1: 'Smith Rock, Bend, Sisters', line2: 'from the canyon rim.' },
  },
};

export function pageSeo(slug: string): PageSeo | undefined {
  return PAGE_SEO[slug];
}
