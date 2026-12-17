const STATIC_CACHE = 'mwezi-static-v10';
const PAGE_CACHE = 'mwezi-pages-v10';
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

function isAppleTouchDevice() {
  const ua = (self.navigator && self.navigator.userAgent) || '';
  return /iPad|iPhone|iPod/i.test(ua);
}

async function applySwAppBadge(count) {
  if (!self.navigator) return;
  const n = Math.max(0, Number(count) || 0);
  try {
    if (n === 0 && 'clearAppBadge' in self.navigator) {
      await self.navigator.clearAppBadge();
    } else if (n > 0 && 'setAppBadge' in self.navigator) {
      await self.navigator.setAppBadge(n);
    }
  } catch (_) {}
}

function buildNotificationOptions(payload) {
  const connectionGroup = payload.tag || 'mwezi-connect';
  // Unique tag per message so Android pops a fresh heads-up banner instead of silently updating an old shade item
  const uniqueTag = payload.id || `mwezi-msg-${Date.now()}`;
  const targetUrl = payload.url || '/family-connect';

  if (isAppleTouchDevice()) {
    // Clean Apple WebKit-native options for iOS Lock Screen & Banner popups
    return {
      body: payload.body || 'New family message or update — tap to open.',
      icon: '/icons/icon-192.png',
      data: {
        url: targetUrl,
        connectionGroup,
        type: payload.type || 'chat_message',
        typeLabel: payload.type_label || 'Chat Message',
      },
    };
  }

  const isChatType = ['chat_message', 'media_message', 'support_request', 'request_response', 'check_in'].includes(
    payload.type || 'chat_message'
  );

  // Android / Desktop high-attention heads-up popup options
  return {
    body: payload.body || 'New family message or update — tap to open.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-96.png',
    tag: uniqueTag,
    renotify: true,
    silent: false,
    requireInteraction: true,
    vibrate: [300, 120, 300],
    timestamp: payload.created_at ? payload.created_at * 1000 : Date.now(),
    actions: [{ action: 'open', title: isChatType ? 'Open Chat' : 'Open' }],
    data: {
      url: targetUrl,
      connectionGroup,
      type: payload.type || 'chat_message',
      typeLabel: payload.type_label || 'Chat Message',
    },
  };
}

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
  } catch (_) {}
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
      Promise.all([
        self.registration.showNotification(
          payload.title || 'Mwezi',
          buildNotificationOptions(payload)
        ).catch(() => {}),
        payload.badge_count !== undefined
          ? applySwAppBadge(payload.badge_count)
          : Promise.resolve(),
      ])
    );
  }

  if (event.data.type === 'SYNC_APP_BADGE' && self.registration) {
    const count = Math.max(0, Number(event.data.count) || 0);
    const group = event.data.connectionGroup || null;

    event.waitUntil(
      (async () => {
        await applySwAppBadge(count);
        if ('getNotifications' in self.registration) {
          const chatTypes = ['chat_message', 'media_message', 'support_request', 'request_response', 'check_in'];
          const notifications = await self.registration.getNotifications();
          for (const n of notifications) {
            const nGroup = n.data && n.data.connectionGroup;
            const nType = (n.data && n.data.type) || 'chat_message';
            if ((count === 0 && chatTypes.includes(nType)) || (group && nGroup === group)) {
              n.close();
            }
          }
        }
      })()
    );
  }
});

self.addEventListener('push', (event) => {
  const handlePush = async () => {
    let payload = {
      id: `mwezi-msg-${Date.now()}`,
      title: 'Mwezi',
      body: 'New family message or update — tap to open.',
      url: '/family-connect',
      tag: 'mwezi-connect',
      badge_count: 1,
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
      } catch (_) {}
    }

    await Promise.all([
      self.registration.showNotification(
        payload.title || 'Mwezi',
        buildNotificationOptions(payload)
      ),
      applySwAppBadge(payload.badge_count ?? 1),
    ]);
  };

  event.waitUntil(handlePush());
});

self.addEventListener('notificationclick', (event) => {
  const clickedGroup = event.notification.data && event.notification.data.connectionGroup;
  event.notification.close();

  const rawUrl = (event.notification.data && event.notification.data.url) || '/family-connect';
  const targetUrl = new URL(rawUrl, self.location.origin).href;

  event.waitUntil(
    (async () => {
      // Dismiss sibling notifications in the same conversation & clear app icon badge immediately
      try {
        if (self.registration && 'getNotifications' in self.registration) {
          const all = await self.registration.getNotifications();
          let remaining = 0;
          for (const n of all) {
            if (!clickedGroup || (n.data && n.data.connectionGroup === clickedGroup)) {
              n.close();
            } else {
              remaining++;
            }
          }
          await applySwAppBadge(remaining);
        } else {
          await applySwAppBadge(0);
        }
      } catch (_) {}

      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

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
    })()
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (
    url.pathname.startsWith('/logout') ||
    url.pathname.startsWith('/sanctum') ||
    url.pathname.endsWith('/sync') ||
    url.pathname.startsWith('/notifications/') ||
    url.pathname.startsWith('/family-connect/media/')
  ) {
    return;
  }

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
