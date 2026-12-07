const STATIC_CACHE = 'mwezi-static-v8';
const PAGE_CACHE = 'mwezi-pages-v8';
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
  if (!event.data) return;

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data.type === 'SHOW_LOCAL_NOTIFICATION' && self.registration) {
    const payload = event.data.payload || {};
    event.waitUntil(
      self.registration.showNotification(payload.title || 'Mwezi', {
        body: payload.body || 'You have a new update in Mwezi.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-72.png',
        tag: payload.tag || 'mwezi-live',
        renotify: false,
        data: { url: payload.url || '/dashboard' },
      }).catch(() => {})
    );
  }
});

self.addEventListener('push', (event) => {
  const handlePush = async () => {
    let payload = {
      title: 'Mwezi',
      body: 'New family message or update — tap to open.',
      url: '/family-connect',
      tag: 'mwezi-push',
    };

    let hasExplicitPayload = false;
    if (event.data) {
      try {
        const parsed = event.data.json();
        if (parsed && (parsed.title || parsed.body)) {
          payload = { ...payload, ...parsed };
          hasExplicitPayload = true;
        }
      } catch (_) {
        const text = event.data.text();
        if (text) {
          payload.body = text;
          hasExplicitPayload = true;
        }
      }
    }

    // Fallback if a 0-byte push arrives while the app is closed
    if (!hasExplicitPayload) {
      try {
        const res = await fetch('/notifications/pull-latest', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.notification) {
            payload = { ...payload, ...data.notification };
          }
        }
      } catch (_) {
        // Offline or logged out — keep discreet default notification
      }
    }

    await self.registration.showNotification(payload.title || 'Mwezi', {
      body: payload.body || 'New family message or update — tap to open.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-96.png',
      tag: payload.tag || 'mwezi-push',
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: payload.url || '/family-connect' },
    });
  };

  event.waitUntil(handlePush());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl = (event.notification.data && event.notification.data.url) || '/family-connect';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            try {
              await client.navigate(targetUrl);
            } catch (_) {}
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache auth POST/logout/CSRF or realtime sync/heartbeat JSON endpoints
  if (
    url.pathname.startsWith('/logout') ||
    url.pathname.startsWith('/sanctum') ||
    url.pathname.endsWith('/sync') ||
    url.pathname.startsWith('/notifications/') ||
    url.pathname.startsWith('/family-connect/media/')
  ) {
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
