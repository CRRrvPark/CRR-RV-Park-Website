/**
 * Public-site identity — canonical origin, contact, schema helpers, cache.
 *
 * Production 301s www → https://crookedriverranchrv.com (no trailing slash
 * except the homepage). Every public canonical, OG URL, sitemap loc, and
 * schema url should go through canonicalize() so www / .html / slash
 * variants collapse to one URL.
 */

import { FIREFLY_RESERVE_URL } from './availability';

export const SITE_ORIGIN = 'https://crookedriverranchrv.com';
export const SITE_NAME = 'Crooked River Ranch RV Park';
export const PHONE_DISPLAY = '541-923-1441';
export const PHONE_TEL = 'tel:+15419231441';
export const STREET_ADDRESS = '14875 SW Hays Lane';
export const ADDRESS_LOCALITY = 'Terrebonne';
export const ADDRESS_REGION = 'OR';
export const ADDRESS_POSTAL = '97760';
export const GEO_LAT = 44.3485;
export const GEO_LNG = -121.2055;

export { FIREFLY_RESERVE_URL };

/** Official Ranch HOA / golf sites — related, not this park (not sameAs). */
export const HOA_URL = 'https://www.crookedriverranch.com/';
export const GOLF_COURSE_URL = 'https://www.crookedriverranchgc.com/';

/** sameAs must be the same entity. Firefly is this park's reservation listing. */
export const PARK_SAME_AS = [FIREFLY_RESERVE_URL];

export const LOGO_PATH = '/brand/crr-logo.png';
export const LOGO_LIGHT_PATH = '/brand/crr-logo-light.svg';
export const MARK_PATH = '/brand/crr-mark.png';

/**
 * Top-level slugs that have their own `src/pages` file (or folder). Derived
 * from the tree so `[slug].astro` cannot prerender a CMS row over /trails,
 * /things-to-do, /booking-confirmed, etc.
 */
const GUEST_PAGE_FILES = import.meta.glob('../pages/**/*.astro');

function deriveFileRouteSlugs(): Set<string> {
  const slugs = new Set<string>();
  for (const filePath of Object.keys(GUEST_PAGE_FILES)) {
    const rel = filePath.replace(/^.*\/pages\//, '').replace(/\.astro$/, '');
    if (rel.startsWith('admin/') || rel.startsWith('api/')) continue;
    if (rel === '[slug]' || rel.startsWith('[slug]/')) continue;
    const top = rel.split('/')[0];
    if (!top || top.startsWith('[')) continue;
    slugs.add(top);
  }
  return slugs;
}

const FILE_ROUTE_SLUGS = deriveFileRouteSlugs();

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
  // Fail closed: an empty glob would otherwise let CMS rows shadow /trails.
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

export function enhanceSchemas(
  schemas: Record<string, unknown>[],
): Record<string, unknown>[] {
  return schemas.map((schema) => {
    const rewritten = rewritePublicUrls(schema);
    const type = rewritten['@type'];
    if (type === 'Organization' || type === 'Campground') {
      const logo = typeof rewritten.logo === 'string' ? rewritten.logo : '';
      const logoIsHero = /\/images\/hero\.(jpg|webp|png)$/i.test(logo);
      return {
        ...rewritten,
        url: canonicalize(String(rewritten.url || SITE_ORIGIN)),
        logo: logo && !logoIsHero ? canonicalize(logo) : absUrl(LOGO_PATH),
        telephone: rewritten.telephone || '+1-541-923-1441',
        sameAs: PARK_SAME_AS,
        openingHours: rewritten.openingHours || 'Mo-Su 00:00-24:00',
      };
    }
    return rewritten;
  });
}

export const postalAddress = {
  '@type': 'PostalAddress' as const,
  streetAddress: STREET_ADDRESS,
  addressLocality: ADDRESS_LOCALITY,
  addressRegion: ADDRESS_REGION,
  postalCode: ADDRESS_POSTAL,
  addressCountry: 'US',
};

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
