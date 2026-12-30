// VERSION is a hash of every file in dist/. scripts/stamp-version.mjs writes it.
const VERSION = 'c931e036dd12';
const cacheName = `dhikr-${VERSION}`;
const assets = [
  './index.html', './app.js', './state.js', './api/adhkar.json',
  './manifest.webmanifest', './icon-192.png', './icon-512.png',
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) =>
    cache.addAll(assets.map((asset) => new Request(asset, { cache: 'reload' })))));
});
self.addEventListener('message', (event) => {
  if (event.data === 'activate-update') self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('dhikr-') && key !== cacheName).map((key) => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(cacheName).then(async (cache) => {
    const cached = await cache.match(request.mode === 'navigate' ? './index.html' : request);
    return cached || fetch(request);
  }));
});
