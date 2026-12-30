// VERSION is a hash of every file in dist/. scripts/stamp-version.mjs writes it.
const VERSION = '9c213e5c4767';
const cacheName = `dhikr-${VERSION}`;
const assets = [
  './index.html', './app.css', './app.js', './dom.js', './settings.js', './state.js', './groups.js', './sky.js',
  './prayer.js', './places.js', './compass.js', './declination.js',
  './vendor/adhan.js', './vendor/LICENSE-adhan.txt',
  './screens/home.js', './screens/more.js', './screens/reader.js', './screens/settings.js',
  './screens/alerts.js', './screens/place.js', './screens/qibla.js', './screens/times.js',
  './api/adhkar.json', './api/cities.json', './fonts/noto-naskh-arabic.woff2', './fonts/amiri.woff2',
  './fonts/OFL-noto-naskh-arabic.txt', './fonts/OFL-amiri.txt',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable.png', './icon-apple.png',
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
// Tapping an alert opens its screen in the app.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(`./${event.notification.data ?? ''}`, self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ([open]) => {
    if (!open) return self.clients.openWindow(url);
    open.postMessage({ open: event.notification.data });
    return open.focus();
  }));
});
