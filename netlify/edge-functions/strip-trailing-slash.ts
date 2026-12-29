/**
 * 301 /page/ → /page so each public URL has one canonical form.
 *
 * Netlify redirect rules cannot do this: the matcher treats /page and
 * /page/ as the same path, so a slash-stripping rule loops. This edge
 * function inspects the real request path instead.
 *
 * Homepage stays /. /api/* is excluded so guest and admin APIs keep
 * working with or without a trailing slash. Paths that already have a
 * dedicated slash redirect keep that one-hop destination.
 */

const KEEP_EXISTING_SLASH_REDIRECT = new Set([
  '/contact/',
  '/availability/',
  '/rv-park-near-smith-rock/',
  '/camping-near-redmond-oregon/',
  '/rv-park-near-bend-sisters/',
]);

export default async (request: Request) => {
  const url = new URL(request.url);
  const { pathname } = url;

  if (
    pathname.length > 1 &&
    pathname.endsWith('/') &&
    !pathname.startsWith('/api/') &&
    !KEEP_EXISTING_SLASH_REDIRECT.has(pathname)
  ) {
    url.pathname = pathname.replace(/\/+$/, '') || '/';
    return Response.redirect(url, 301);
  }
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
