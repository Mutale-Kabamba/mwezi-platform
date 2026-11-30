const STATIC_CACHE = 'mwezi-static-v6';
const PAGE_CACHE = 'mwezi-pages-v6';
const ACTIVE_CACHES = [STATIC_CACHE, PAGE_CACHE];
const MAX_STATIC_ENTRIES = 45;
const MAX_PAGE_ENTRIES = 25;

const PRECACHE_ASSETS = [
  '/offline.html',
  '/manifest.json',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

const PRECACHE_PAGES = [
  '/',
  '/learn',
  '/learn/myths-facts',
];

// Trim cache to protect constrained 3-4GB RAM / 64GB budget handsets (Itel, Infinix Smart, Tecno Pop)
async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      await Promise.all(
        keys.slice(0, keys.length - maxEntries).map((key) => cache.delete(key))
      );
    }
  } catch (e) {
    // Ignore storage quota errors gracefully
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(STATIC_CACHE).then((cache) =>
        cache.addAll(PRECACHE_ASSETS).catch(() => {})
      ),
      caches.open(PAGE_CACHE).then((cache) =>
        cache.addAll(PRECACHE_PAGES).catch(() => {})
      ),
    ])
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => !ACTIVE_CACHES.includes(name))
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache auth POST/logout/CSRF endpoints
  if (url.pathname.startsWith('/logout') || url.pathname.startsWith('/sanctum')) {
    return;
  }

  // 1. Cache-First for immutable hashed Vite build assets & static icons
  if (
    url.pathname.startsWith('/build/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.svg' ||
    url.pathname === '/manifest.json'
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => {
              cache.put(event.request, copy);
              trimCache(STATIC_CACHE, MAX_STATIC_ENTRIES);
            });
          }
          return response;
        });
      })
    );
    return;
  }

  // 2. Network-First with Cache & Offline Page Fallback for HTML / Inertia navigation
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const copy = networkResponse.clone();
          caches.open(PAGE_CACHE).then((cache) => {
            cache.put(event.request, copy);
            trimCache(PAGE_CACHE, MAX_PAGE_ENTRIES);
          });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) return cachedResponse;

        const isNavigation =
          event.request.mode === 'navigate' ||
          event.request.headers.get('accept')?.includes('text/html');

        if (isNavigation) {
          if (url.pathname.startsWith('/cycle')) {
            const c = await caches.match('/cycle');
            if (c) return c;
          }
          if (url.pathname.startsWith('/dashboard')) {
            const d = await caches.match('/dashboard');
            if (d) return d;
          }
          if (url.pathname.startsWith('/learn')) {
            const l = await caches.match('/learn');
            if (l) return l;
          }
          return (await caches.match('/offline.html')) || new Response('Offline', { status: 503 });
        }

        return new Response(JSON.stringify({ offline: true }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      })
  );
});
