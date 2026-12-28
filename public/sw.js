/* Minimal Guest Portal service worker — installability only.
   Network-first for navigations. Never cache /api/*, /booking-confirmed,
   /guest, or any Firefly handoff / booking-return URL. Precache only the
   web app manifest and PWA icons. */
const CACHE = 'crr-guest-pwa-v2';
const PRECACHE = [
  '/manifest.webmanifest',
  '/brand/pwa-192.png',
  '/brand/pwa-512.png',
  '/brand/pwa-180.png',
];

function isUncachedPath(pathname) {
  if (pathname.startsWith('/api/')) return true;
  if (pathname === '/booking-confirmed' || pathname.startsWith('/booking-confirmed/')) return true;
  if (pathname === '/guest' || pathname.startsWith('/guest/')) return true;
  if (pathname === '/firefly' || pathname.startsWith('/firefly/')) return true;
  if (pathname.indexOf('firefly') !== -1) return true;
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (isUncachedPath(url.pathname)) return;
  if (url.searchParams.get('handoff') === 'firefly') return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request));
    return;
  }

  if (!PRECACHE.includes(url.pathname)) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request)),
  );
});
