/**
 * Canonicalize public URLs in one hop.
 *
 * Netlify redirect rules cannot strip a trailing slash on the same host:
 * the matcher treats /page and /page/ as the same path, so a slash rule
 * loops. This edge function inspects the real request path instead.
 *
 * Production www is rewritten here (not only in netlify.toml) because edge
 * functions run before redirects. A slash-strip on www followed by the
 * platform www→apex alias would otherwise be two hops.
 *
 * Homepage stays /. /api/* is excluded so guest and admin APIs keep
 * working with or without a trailing slash. Deploy-preview and
 * *.netlify.app hosts keep their own origin.
 */

const APEX_HOST = 'crookedriverranchrv.com';
const WWW_HOST = 'www.crookedriverranchrv.com';
const APEX_ORIGIN = `https://${APEX_HOST}`;
const FIREFLY_RESERVE_URL =
  'https://app.fireflyreservations.com/reserve/property/CROOKEDRIVERRANCHRVPARK';

const SPECIAL_PATHS = new Map<string, { location: string; status: 301 | 302 }>([
  ['/rates', { location: `${APEX_ORIGIN}/#rates`, status: 301 }],
  ['/sites', { location: `${APEX_ORIGIN}/park-map`, status: 301 }],
  ['/availability', { location: FIREFLY_RESERVE_URL, status: 302 }],
  ['/contact', { location: `${APEX_ORIGIN}/book-now#contact-form`, status: 301 }],
  ['/rv-park-near-smith-rock', { location: `${APEX_ORIGIN}/area-guide`, status: 301 }],
  ['/camping-near-redmond-oregon', { location: `${APEX_ORIGIN}/area-guide`, status: 301 }],
  ['/rv-park-near-bend-sisters', { location: `${APEX_ORIGIN}/area-guide`, status: 301 }],
]);

function stripHtml(pathname: string): string {
  if (!pathname.endsWith('.html')) return pathname;
  const withoutExt = pathname.slice(0, -5) || '/';
  return withoutExt === '/index' ? '/' : withoutExt;
}

function cleanPath(pathname: string): string {
  let path = stripHtml(pathname || '/');
  if (path.length > 1) path = path.replace(/\/+$/, '') || '/';
  return path;
}

function withSearch(location: string, search: string): string {
  if (!search) return location;
  const target = new URL(location);
  target.search = search.startsWith('?') ? search.slice(1) : search;
  return target.toString();
}

function destinationFor(pathname: string, origin: string): { location: string; status: 301 | 302 } | null {
  const cleaned = cleanPath(pathname);
  const special = SPECIAL_PATHS.get(cleaned);
  if (special) {
    if (origin === APEX_ORIGIN) return special;
    // Preview / branch hosts keep specials on the same origin, except Firefly.
    if (special.location.startsWith(APEX_ORIGIN)) {
      return {
        location: special.location.replace(APEX_ORIGIN, origin),
        status: special.status,
      };
    }
    return special;
  }
  if (cleaned !== pathname) {
    const path = cleaned === '/' ? '/' : cleaned;
    return { location: `${origin}${path}`, status: 301 };
  }
  return null;
}

export default async (request: Request) => {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();
  const isWww = host === WWW_HOST;
  const isApex = host === APEX_HOST;
  const origin = isWww || isApex ? APEX_ORIGIN : url.origin;

  if (isWww) {
    const dest = destinationFor(url.pathname, APEX_ORIGIN) ?? {
      location: `${APEX_ORIGIN}${cleanPath(url.pathname) === '/' ? '/' : cleanPath(url.pathname)}`,
      status: 301 as const,
    };
    return Response.redirect(withSearch(dest.location, url.search), dest.status);
  }

  if (
    url.pathname.startsWith('/api/') ||
    (url.pathname.length > 1 &&
      !url.pathname.endsWith('/') &&
      !url.pathname.endsWith('.html'))
  ) {
    return;
  }

  const dest = destinationFor(url.pathname, origin);
  if (!dest) return;
  return Response.redirect(withSearch(dest.location, url.search), dest.status);
};

export const config = {
  path: '/*',
  excludedPath: [
    '/',
    '/api/*',
    '/images/*',
    '/assets/*',
    '/styles/*',
    '/scripts/*',
    '/fonts/*',
    '/brand/*',
  ],
};
