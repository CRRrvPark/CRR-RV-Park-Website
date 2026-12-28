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

export const SITE_ORIGIN = 'https://crookedriverranchrv.com';
export const SITE_NAME = 'Crooked River Ranch RV Park';
export const PHONE_DISPLAY = '541-923-1441';
export const PHONE_TEL = 'tel:+15419231441';
export const STREET_ADDRESS = '14875 SW Hays Rd';
export const ADDRESS_LOCALITY = 'Terrebonne';
export const ADDRESS_REGION = 'OR';
export const ADDRESS_POSTAL = '97760';
export const GEO_LAT = 44.3485;
export const GEO_LNG = -121.2055;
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
export const FACEBOOK_URL = 'https://www.facebook.com/CRRanch';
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
  RVLIFE_URL,
  GOODSAM_URL,
  THEDYRT_URL,
  HARVEST_HOSTS_URL,
];

export const CAMPGROUND_DESCRIPTION =
  '109-site RV park on the canyon rim of the Crooked River Gorge in Central Oregon. Full hookups, pull-throughs to 65 feet, adjacent golf course, local dining nearby. 15 minutes from Smith Rock State Park. Open year-round.';

/** ~150–160 character guest meta descriptions (value prop + CTA, no truncation). */
export const HOME_META_DESCRIPTION =
  'Canyon-rim RV park in Terrebonne, Oregon — 15 minutes from Smith Rock. Full hookups, golf next door, monthly winter stays. Open year-round. Book direct.';
export const AREA_GUIDE_META_DESCRIPTION =
  'Explore Smith Rock climbing, Bend, Sisters, hiking, fishing, golf, and skiing from Crooked River Ranch RV Park — your canyon-rim basecamp in Central Oregon.';

export const LOGO_PATH = '/brand/crr-logo.png';
export const LOGO_LIGHT_PATH = '/brand/crr-logo-light.svg';
export const MARK_PATH = '/brand/crr-mark.png';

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

export function rewritePublicUrls<T>(value: T): T {
  if (typeof value === 'string') {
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
      out[k] = rewritePublicUrls(v);
    }
    return out as T;
  }
  return value;
}

function rewriteParkFacts<T>(value: T): T {
  if (typeof value === 'string') {
    return value
      .replace(/Hays Lane/g, 'Hays Rd')
      .replace(/Hays\+Lane/g, 'Hays+Rd')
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

function schemaTypes(type: unknown): string[] {
  if (Array.isArray(type)) return type.map(String);
  if (typeof type === 'string') return [type];
  return [];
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
    const rewritten = rewriteParkFacts(rewritePublicUrls(schema));
    const types = schemaTypes(rewritten['@type']);
    if (types.includes('Organization') || types.includes('Campground')) {
      const logo = typeof rewritten.logo === 'string' ? rewritten.logo : '';
      const logoIsHero = /\/images\/hero\.(jpg|webp|png)$/i.test(logo);
      const enhanced: Record<string, unknown> = {
        ...rewritten,
        url: canonicalize(String(rewritten.url || SITE_ORIGIN)),
        logo: logo && !logoIsHero ? canonicalize(logo) : absUrl(LOGO_PATH),
        telephone: rewritten.telephone || '+1-541-923-1441',
        address: postalAddress,
        sameAs: PARK_SAME_AS,
        openingHours: rewritten.openingHours || 'Mo-Su 00:00-24:00',
      };
      if (types.includes('Campground')) {
        enhanced.numberOfRooms = SITE_COUNT;
        if (typeof enhanced.description !== 'string' || !enhanced.description.trim()) {
          enhanced.description = CAMPGROUND_DESCRIPTION;
        }
      }
      return enhanced;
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
    address: postalAddress,
    geo: { '@type': 'GeoCoordinates', latitude: GEO_LAT, longitude: GEO_LNG },
    sameAs: PARK_SAME_AS,
  };
}
