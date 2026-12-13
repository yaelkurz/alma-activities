'use strict';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = 'alma-activities:' + SCOPE + ':';
const CACHE_NAME = CACHE_PREFIX + 'v1';
const ASSETS = [
  './', './index.html', './styles.css', './activities.js', './planner.js', './app.js', './pwa.js',
  './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png',
  './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'
].map(path => new URL(path, SCOPE).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(cache => cache.addAll(ASSETS.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const key = new URL(event.request.url);
  key.search = '';
  key.hash = '';
  if (event.request.method !== 'GET' || !ASSETS.includes(key.href)) return;
  // Always check the network so pushes to main appear without a cache-version bump.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request, { cache: 'no-cache' });
      if (response.ok) {
        try { await cache.put(key.href, response.clone()); } catch (_) { /* Storage may be full. */ }
      }
      return response;
    } catch (_) {
      const saved = await cache.match(key.href);
      if (saved) return saved;
      if (event.request.mode === 'navigate') {
        const home = await cache.match(new URL('./index.html', SCOPE).href);
        if (home) return home;
      }
      return Response.error();
    }
  })());
});
