// Service worker: makes the scorecard work offline and shows wicket notifications.
const CACHE = 'krikbuzz-v1';
const SCORECARD = '/api/matches/demo/scorecard';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/manifest.webmanifest', '/icon-192.png'])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Try the network, remember the answer, fall back to the last remembered one when offline.
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    const hit = await cache.match(request);
    if (hit) return hit;
    throw new Error('offline and not cached');
  }
}

// Hashed build files and fonts never change under the same URL: serve from cache, fill it on first use.
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok || res.type === 'opaque') cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.headers.get('upgrade') === 'websocket') return;

  if (url.origin === location.origin) {
    if (url.pathname === SCORECARD) return e.respondWith(networkFirst(request)); // the offline scorecard
    if (url.pathname.startsWith('/api/')) return; // everything else live: never cached
    if (url.pathname.startsWith('/assets/')) return e.respondWith(cacheFirst(request));
    if (request.mode === 'navigate') return e.respondWith(networkFirst(new Request('/')));
    return e.respondWith(networkFirst(request));
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(cacheFirst(request));
});

// A wicket notification from the server. If the app is already open and visible, the fan can see it, so stay quiet.
self.addEventListener('push', (e) => {
  const data = e.data ? e.data.json() : { title: 'Wicket!', body: '' };
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      if (wins.some((w) => w.visibilityState === 'visible')) return;
      return self.registration.showNotification(data.title, { body: data.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: 'wicket', renotify: true });
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => (wins.length ? wins[0].focus() : self.clients.openWindow('/')))
  );
});
