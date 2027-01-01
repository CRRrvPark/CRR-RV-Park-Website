/**
 * Public-site identity — canonical origin, contact, schema helpers, cache.
 *
 * Production 301s www → https://crookedriverranchrv.com (no trailing slash
 * except the homepage). Every public canonical, OG URL, sitemap loc, and
 * schema url should go through canonicalize() so www / .html / slash
 * variants collapse to one URL.
 */

import { FILE_ROUTE_SLUGS } from 'virtual:file-route-slugs';
import { FIREFLY_RESERVE_URL } from './availability';
import { fixPublicCopyDeep } from './public-copy-fixes';

export const SITE_ORIGIN = 'https://crookedriverranchrv.com';
export const SITE_NAME = 'Crooked River Ranch RV Park';
export const PHONE_DISPLAY = '541-923-1441';
export const PHONE_TEL = 'tel:+15419231441';
export const STREET_ADDRESS = '14875 Hays Rd';
export const ADDRESS_LOCALITY = 'Terrebonne';
export const ADDRESS_REGION = 'OR';
export const ADDRESS_POSTAL = '97760';
export const OFFICE_EMAIL = 'rvpark@crookedriverranch.com';
export const GEO_LAT = 44.3485;
export const GEO_LNG = -121.2055;
export const FULL_ADDRESS = `${STREET_ADDRESS}, ${ADDRESS_LOCALITY}, ${ADDRESS_REGION} ${ADDRESS_POSTAL}`;
/** Guest-facing site count. Do not use the older Firefly unit-report total (113). */
export const SITE_COUNT = 109;

export { FIREFLY_RESERVE_URL };

/** Official Ranch HOA / golf sites — related, not this park (not sameAs). */
export const HOA_URL = 'https://www.crookedriverranch.com/';
export const GOLF_COURSE_URL = 'https://www.crookedriverranchgc.com/';

/**
 * Official listings of this park (same entity). HOA / golf-course sites stay
 * out of sameAs. Hipcamp is intentionally omitted.
 */
export const GOOGLE_LISTING_URL =
  'https://www.google.com/search?q=crooked+river+ranch+rv+park&si=AL3DRZEsmMGCryMMFSHJ3StBhOdZ2-6yYkXd_doETEE1OR-qOaxz-Wa7jb_95ElogqVVpkGrvX3PFXXWIYQiDFelErQ9QQDbJjqpe8ig1hJV3mU4HLSnBpn_GB838KNAuGcAbLVBdoYGwl03XMluXbveXREDWKzs6g%3D%3D';
export const FACEBOOK_URL = 'https://www.facebook.com/crr.rvpark';
export const INSTAGRAM_URL = 'https://www.instagram.com/crookedriverranch/';
export const PINTEREST_URL = 'https://www.pinterest.com/crrrvpark/';
export const X_URL = 'https://x.com/CRRrvPark';
export const RVLIFE_URL =
  'https://campgrounds.rvlife.com/regions/oregon/crooked-river-ranch/crooked-river-ranch-rv-park-7278';
export const GOODSAM_URL =
  'https://www.goodsam.com/campgrounds-rv-parks/oregon/crooked-river-ranch/crooked-river-ranch-rv-park/cgid-840000729';
export const THEDYRT_URL = 'https://thedyrt.com/camping/oregon/crooked-river-ranch-rv-park';
export const HARVEST_HOSTS_URL =
  'https://www.harvesthosts.com/hosts/oregon/JDGTCMttZbVdUjFDwtg8';

export const PARK_SAME_AS = [
  FIREFLY_RESERVE_URL,
  GOOGLE_LISTING_URL,
  FACEBOOK_URL,
  INSTAGRAM_URL,
  PINTEREST_URL,
  X_URL,
  RVLIFE_URL,
  GOODSAM_URL,
  THEDYRT_URL,
  HARVEST_HOSTS_URL,
];

export const CAMPGROUND_DESCRIPTION =
  '109-site RV park on the canyon rim of the Crooked River Gorge in Central Oregon. Full hookups, pull-throughs to 65 feet, adjacent golf course, local dining nearby. 15 minutes from Smith Rock State Park. Open year-round.';

/** ~150–160 character guest meta descriptions (value prop + CTA, no truncation). */
export const HOME_TITLE = 'Crooked River Ranch RV Park | Terrebonne, Oregon';
export const HOME_META_DESCRIPTION =
  'Official site of Crooked River Ranch RV Park in Terrebonne, Oregon — 15 minutes from Smith Rock. Full hookups, golf next door, monthly stays. Book direct.';
export const AREA_GUIDE_META_DESCRIPTION =
  'Explore Smith Rock, Bend, Sisters, hiking, fishing, golf, and skiing from Crooked River Ranch RV Park, your canyon-rim basecamp in Terrebonne, Oregon.';
export const SITE_ALTERNATE_NAMES = [
  'Crooked River Ranch RV',
  'Crooked River RV Park',
  'Crooked River Ranch Campground',
];

export const LOGO_PATH = '/brand/crr-logo.png';
export const LOGO_LIGHT_PATH = '/brand/crr-logo-light.svg';
export const MARK_PATH = '/brand/crr-mark.png';
/** Real park photo already used on the public site. Absolute URL for JSON-LD. */
export const PARK_IMAGE_PATH = '/images/hero.jpg';

/**
 * Top-level slugs that have their own `src/pages` file (or folder).
 * Built at Vite config time from the pages tree (virtual:file-route-slugs)
 * so `[slug].astro` cannot prerender a CMS row over /trails, and so this
 * module never import.meta.glob()s .astro files (that pulled Monaco/Puck
 * CSS onto every guest page).
 */

/** Known CMS marketing pages served by src/pages/[slug].astro. */
export const MARKETING_SLUGS = [
  'book-now',
  'amenities',
  'golf-stays',
  'golf-course',
  'group-sites',
  'area-guide',
];

/** Retired public URLs. Netlify 301s these to /area-guide; do not prerender CMS rows for them. */
export const RETIRED_PUBLIC_SLUGS = [
  'rv-park-near-smith-rock',
  'camping-near-redmond-oregon',
  'rv-park-near-bend-sisters',
] as const;

export function absUrl(path = '/'): string {
  if (!path || path === '/') return `${SITE_ORIGIN}/`;
  const prefixed = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_ORIGIN}${prefixed}`;
}

/**
 * Collapse a URL or path to the single public canonical:
 * https, bare domain, no .html, no trailing slash (except `/`).
 */
export function canonicalize(input: string | null | undefined): string {
  if (!input) return `${SITE_ORIGIN}/`;
  try {
    const u = new URL(input, SITE_ORIGIN);
    u.protocol = 'https:';
    u.hostname = 'crookedriverranchrv.com';
    u.hash = '';
    u.search = '';
    let path = u.pathname || '/';
    if (path.endsWith('.html')) path = path.slice(0, -5) || '/';
    path = path.replace(/\/+$/, '') || '/';
    if (path === '/index') path = '/';
    return path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
  } catch {
    return `${SITE_ORIGIN}/`;
  }
}

/** True only for Netlify production deploys — deploy previews and local skip trackers. */
export function isProductionDeploy(): boolean {
  const env = typeof process !== 'undefined' ? process.env : undefined;
  const ctx =
    env?.CONTEXT ||
    (typeof import.meta !== 'undefined'
      ? (import.meta.env as Record<string, string | undefined>).CONTEXT
      : undefined);
  return ctx === 'production';
}

export function applyPublicCache(
  headers: Headers,
  seconds = 120,
): void {
  const value = `public, s-maxage=${seconds}, stale-while-revalidate=86400`;
  headers.set('Cache-Control', value);
  headers.set('CDN-Cache-Control', `public, durable, s-maxage=${seconds}, stale-while-revalidate=86400`);
  headers.set('Netlify-CDN-Cache-Control', `public, durable, s-maxage=${seconds}, stale-while-revalidate=86400`);
}

export function isFileRoutedSlug(slug: string): boolean {
  // Fail closed: an empty set would otherwise let CMS rows shadow /trails.
  if (FILE_ROUTE_SLUGS.size === 0) return true;
  return FILE_ROUTE_SLUGS.has(slug);
}

function rewriteString(value: string): string {
  return value
    .replace(/https:\/\/www\.crookedriverranchrv\.com/g, SITE_ORIGIN)
    .replace(/http:\/\/www\.crookedriverranchrv\.com/g, SITE_ORIGIN)
    .replace(/https:\/\/crookedriverranchrv\.com\/index\.html/g, `${SITE_ORIGIN}/`)
    .replace(/\.html(?=["'/]|$)/g, '');
}

export function rewritePublicUrls<T>(value: T, key?: string): T {
  if (typeof value === 'string') {
    // Entity @id values keep their fragment (e.g. /#campground). canonicalize()
    // strips hashes, which would collapse the park node onto the homepage URL.
    if (key === '@id' && value.includes('crookedriverranchrv.com')) {
      return value
        .replace(/https:\/\/www\.crookedriverranchrv\.com/g, SITE_ORIGIN)
        .replace(/http:\/\/www\.crookedriverranchrv\.com/g, SITE_ORIGIN)
        .replace(/http:\/\/crookedriverranchrv\.com/g, SITE_ORIGIN) as T;
    }
    if (value.includes('crookedriverranchrv.com') || value.endsWith('.html')) {
      if (/^https?:\/\//.test(value) || value.startsWith('/')) {
        try {
          return canonicalize(value) as T;
        } catch {
          return rewriteString(value) as T;
        }
      }
      return rewriteString(value) as T;
    }
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => rewritePublicUrls(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = rewritePublicUrls(v, k);
    }
    return out as T;
  }
  return value;
}

function rewriteParkFacts<T>(value: T): T {
  if (typeof value === 'string') {
    return value
      .replace(/https?:\/\/(?:www\.)?facebook\.com\/CRRanch\/?/gi, FACEBOOK_URL)
      .replace(/Hays Lane/g, 'Hays Rd')
      .replace(/Hays\+Lane/g, 'Hays+Rd')
      .replace(/14875 SW Hays Rd/g, STREET_ADDRESS)
      .replace(/14875\+SW\+Hays\+Rd/g, '14875+Hays+Rd')
      .replace(/SW Hays Rd/g, 'Hays Rd')
      .replace(/SW\+Hays\+Rd/g, 'Hays+Rd')
      .replace(/113-site/g, '109-site')
      .replace(/\b113 sites\b/g, '109 sites') as T;
  }
  if (Array.isArray(value)) return value.map((item) => rewriteParkFacts(item)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = rewriteParkFacts(v);
    }
    return out as T;
  }
  return value;
}

const GAZEBO_AMENITY_FEATURE = {
  '@type': 'LocationFeatureSpecification',
  name: 'Gazebo Rental',
  value: true,
};

function ensureGazeboAmenityFeature(features: unknown): Record<string, unknown>[] {
  const list = Array.isArray(features)
    ? features.filter((item) => item && typeof item === 'object').map((item) => ({ ...(item as Record<string, unknown>) }))
    : [];
  if (!list.some((item) => item.name === 'Gazebo Rental')) {
    list.push({ ...GAZEBO_AMENITY_FEATURE });
  }
  return list;
}

function schemaTypes(type: unknown): string[] {
  if (Array.isArray(type)) return type.map(String);
  if (typeof type === 'string') return [type];
  return [];
}

function schemaHasType(schema: Record<string, unknown>, type: string): boolean {
  return schemaTypes(schema['@type']).includes(type);
}

function absoluteImageUrl(value: unknown): string {
  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    if (/^https?:\/\//i.test(trimmed)) {
      try {
        const u = new URL(trimmed);
        if (u.hostname === 'www.crookedriverranchrv.com' || u.hostname === 'crookedriverranchrv.com') {
          return absUrl(u.pathname);
        }
        return trimmed;
      } catch {
        return absUrl(PARK_IMAGE_PATH);
      }
    }
    if (trimmed.startsWith('/')) return absUrl(trimmed);
  }
  if (Array.isArray(value) && value.length > 0) return absoluteImageUrl(value[0]);
  if (value && typeof value === 'object' && 'url' in (value as Record<string, unknown>)) {
    return absoluteImageUrl((value as Record<string, unknown>).url);
  }
  return absUrl(PARK_IMAGE_PATH);
}

function offerFromUnknown(value: unknown, fallbackName: string, fallbackUrl: string): Record<string, unknown> | null {
  if (!value || typeof value !== 'object') return null;
  const offer = value as Record<string, unknown>;
  const price = offer.price ?? (offer.priceSpecification as Record<string, unknown> | undefined)?.price;
  if (price == null || price === '') return null;
  const next: Record<string, unknown> = {
    '@type': 'Offer',
    name: typeof offer.name === 'string' && offer.name.trim() ? offer.name : fallbackName,
    price: String(price),
    priceCurrency: typeof offer.priceCurrency === 'string' ? offer.priceCurrency : 'USD',
    url: canonicalize(String(offer.url || fallbackUrl)),
  };
  if (offer.priceSpecification && typeof offer.priceSpecification === 'object') {
    next.priceSpecification = offer.priceSpecification;
  }
  return next;
}

function offersFromProduct(schema: Record<string, unknown>, pageUrl: string): Record<string, unknown>[] {
  const raw = schema.offers ?? schema.makesOffer;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const offers = list
    .map((item) => offerFromUnknown(item, String(schema.name || 'RV park stay'), pageUrl))
    .filter((item): item is Record<string, unknown> => Boolean(item));
  return offers.length > 0 ? offers : nightlyRateOffers();
}

/** Convert a Product/merchant node into the park Campground entity. */
export function productToCampgroundSchema(
  schema: Record<string, unknown>,
): Record<string, unknown> {
  const pageUrl = canonicalize(String(schema.url || SITE_ORIGIN));
  return {
    '@context': 'https://schema.org',
    '@type': ['Campground', 'LodgingBusiness', 'RVPark'],
    '@id': `${SITE_ORIGIN}/#campground`,
    name: SITE_NAME,
    description:
      typeof schema.description === 'string' && schema.description.trim()
        ? schema.description
        : CAMPGROUND_DESCRIPTION,
    url: pageUrl,
    image: absoluteImageUrl(schema.image),
    telephone: '+1-541-923-1441',
    email: OFFICE_EMAIL,
    address: postalAddress,
    makesOffer: offersFromProduct(schema, pageUrl),
  };
}

export function lodgingCampgroundSchema(opts: {
  url: string;
  image?: string;
  offers?: Record<string, unknown>[];
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': ['Campground', 'LodgingBusiness', 'RVPark'],
    '@id': `${SITE_ORIGIN}/#campground`,
    name: SITE_NAME,
    url: canonicalize(opts.url),
    image: absoluteImageUrl(opts.image || PARK_IMAGE_PATH),
    telephone: '+1-541-923-1441',
    address: postalAddress,
    makesOffer: opts.offers ?? nightlyRateOffers(),
  };
}

function stripInventedRatings(schema: Record<string, unknown>): Record<string, unknown> {
  const next = { ...schema };
  delete next.aggregateRating;
  delete next.review;
  delete next.reviews;
  return next;
}

export const postalAddress = {
  '@type': 'PostalAddress' as const,
  streetAddress: STREET_ADDRESS,
  addressLocality: ADDRESS_LOCALITY,
  addressRegion: ADDRESS_REGION,
  postalCode: ADDRESS_POSTAL,
  addressCountry: 'US',
};

export function enhanceSchemas(
  schemas: Record<string, unknown>[],
): Record<string, unknown>[] {
  return schemas.map((schema) => {
    let rewritten = fixPublicCopyDeep(rewriteParkFacts(rewritePublicUrls(schema)));
    if (schemaHasType(rewritten, 'Product')) {
      rewritten = productToCampgroundSchema(rewritten);
    }
    rewritten = stripInventedRatings(rewritten);
    const types = schemaTypes(rewritten['@type']);
    if (
      types.includes('Organization') ||
      types.includes('Campground') ||
      types.includes('RVPark') ||
      types.includes('LodgingBusiness') ||
      types.includes('LocalBusiness')
    ) {
      const logo = typeof rewritten.logo === 'string' ? rewritten.logo : '';
      const logoIsHero = /\/images\/hero\.(jpg|webp|png)$/i.test(logo);
      const enhanced: Record<string, unknown> = {
        ...rewritten,
        name: rewritten.name || SITE_NAME,
        url: canonicalize(String(rewritten.url || SITE_ORIGIN)),
        logo: logo && !logoIsHero ? canonicalize(logo) : absUrl(LOGO_PATH),
        telephone: rewritten.telephone || '+1-541-923-1441',
        email: rewritten.email || OFFICE_EMAIL,
        address: postalAddress,
        geo: rewritten.geo || { '@type': 'GeoCoordinates', latitude: GEO_LAT, longitude: GEO_LNG },
        sameAs: PARK_SAME_AS,
        openingHours: rewritten.openingHours || 'Mo-Su 00:00-24:00',
      };
      if (types.includes('Campground') || types.includes('RVPark') || types.includes('LodgingBusiness')) {
        if (!types.includes('LodgingBusiness')) {
          enhanced['@type'] = [...types, 'LodgingBusiness'];
        }
        enhanced.image = absoluteImageUrl(enhanced.image);
        enhanced.numberOfRooms = SITE_COUNT;
        if (typeof enhanced.description !== 'string' || !enhanced.description.trim()) {
          enhanced.description = CAMPGROUND_DESCRIPTION;
        }
        enhanced.amenityFeature = ensureGazeboAmenityFeature(enhanced.amenityFeature);
        enhanced.priceRange = enhanced.priceRange || '$36-$62/night';
        if (!enhanced.makesOffer) enhanced.makesOffer = nightlyRateOffers();
      }
      return enhanced;
    }
    if (types.includes('GolfCourse')) {
      return {
        ...rewritten,
        telephone: '541-923-6343',
      };
    }
    return rewritten;
  });
}

export function breadcrumbList(
  crumbs: { name: string; path: string }[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.name,
      item: canonicalize(crumb.path),
    })),
  };
}

export function collectionPageSchema(opts: {
  name: string;
  description: string;
  url: string;
  items: { name: string; url?: string }[];
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: opts.name,
    description: opts.description,
    url: canonicalize(opts.url),
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: opts.items.length,
      itemListElement: opts.items.map((item, i) => {
        const entry: Record<string, unknown> = {
          '@type': 'ListItem',
          position: i + 1,
          name: item.name,
        };
        if (item.url) {
          entry.url = /^https?:\/\//i.test(item.url) && !item.url.includes('crookedriverranchrv.com')
            ? item.url
            : canonicalize(item.url);
        }
        return entry;
      }),
    },
  };
}

export function mapWebPageSchema(opts: {
  name: string;
  description: string;
  url: string;
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': ['WebPage', 'Map'],
    name: opts.name,
    description: opts.description,
    url: canonicalize(opts.url),
    about: {
      '@type': 'Campground',
      name: SITE_NAME,
      numberOfRooms: SITE_COUNT,
      address: postalAddress,
    },
  };
}

export function organizationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: SITE_ORIGIN,
    logo: absUrl(LOGO_PATH),
    telephone: '+1-541-923-1441',
    email: OFFICE_EMAIL,
    address: postalAddress,
    geo: { '@type': 'GeoCoordinates', latitude: GEO_LAT, longitude: GEO_LNG },
    sameAs: PARK_SAME_AS,
  };
}

/** Published nightly rates. Every online booking also has a $6 reservation fee. */
export function nightlyRateOffers(): Record<string, unknown>[] {
  const fee = 'Rates exclude tax. $6 reservation fee per booking.';
  return [
    {
      '@type': 'Offer',
      name: 'Full hookup',
      price: '62.00',
      priceCurrency: 'USD',
      description: `Full hookup from $62/night. ${fee}`,
      url: `${SITE_ORIGIN}/book-now`,
    },
    {
      '@type': 'Offer',
      name: 'Water and electric',
      price: '57.00',
      priceCurrency: 'USD',
      description: `Water and electric from $57/night. ${fee}`,
      url: `${SITE_ORIGIN}/book-now`,
    },
    {
      '@type': 'Offer',
      name: 'Tent or dry camp',
      price: '36.00',
      priceCurrency: 'USD',
      description: `Tent or dry camp from $36/night. ${fee}`,
      url: `${SITE_ORIGIN}/book-now`,
    },
  ];
}

export function campgroundSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': ['Campground', 'LodgingBusiness', 'RVPark', 'LocalBusiness'],
    '@id': `${SITE_ORIGIN}/#campground`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    description: CAMPGROUND_DESCRIPTION,
    url: SITE_ORIGIN,
    telephone: '+1-541-923-1441',
    email: OFFICE_EMAIL,
    address: postalAddress,
    geo: { '@type': 'GeoCoordinates', latitude: GEO_LAT, longitude: GEO_LNG },
    checkinTime: '14:00',
    checkoutTime: '12:00',
    openingHours: 'Mo-Su 00:00-24:00',
    logo: absUrl(LOGO_PATH),
    image: absUrl(PARK_IMAGE_PATH),
    sameAs: PARK_SAME_AS,
    amenityFeature: [
      { '@type': 'LocationFeatureSpecification', name: 'Full Hookups', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Pull-Through Sites', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Swimming Pool', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Golf Course Adjacent', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Pet Friendly', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Local Dining Nearby', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Free Wi-Fi', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Gazebo Rental', value: true },
    ],
    priceRange: '$36-$62/night',
    makesOffer: nightlyRateOffers(),
    numberOfRooms: SITE_COUNT,
  };
}

export function websiteSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAMES,
    url: `${SITE_ORIGIN}/`,
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_ORIGIN,
      logo: absUrl(LOGO_PATH),
    },
  };
}
