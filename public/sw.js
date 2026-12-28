/* Minimal Guest Portal service worker — installability only.
   Network-first for navigations. Never cache /api/* or /booking-confirmed.
   Precache only the web app manifest and PWA icons. */
const CACHE = 'crr-guest-pwa-v1';
const PRECACHE = [
  '/manifest.webmanifest',
  '/brand/pwa-192.png',
  '/brand/pwa-512.png',
  '/brand/pwa-180.png',
];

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
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname === '/booking-confirmed' || url.pathname.startsWith('/booking-confirmed/')) return;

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
