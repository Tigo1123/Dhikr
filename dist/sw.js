const cacheName = 'dhikr-v3';
const assets = ['./index.html','./app.js','./api/adhkar.json','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets.map((asset) => new Request(asset, { cache: "reload" })))));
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
