const cachePrefix = `baseball-life-chronicle:${self.registration.scope}:`;
const cacheName = `${cachePrefix}v02`;
const files = [
  './', './index.html', './style-v02.css', './app-v02.mjs', './engine.mjs', './life-card.mjs',
  './cinema.mjs', './sound.mjs', './schools.mjs', './ranking.mjs', './manifest.webmanifest?v=02',
  './icon-v02-192.png', './icon-v02-512.png', './icon-v02-maskable.png', './icon-v02-apple.png',
  './assets/sandlot.webp', './assets/junior.webp', './assets/summer.webp', './assets/ballpark.webp',
  './assets/continuation.webp', './assets/late-season.webp', './assets/draft.webp',
  './assets/pro-batter.webp', './assets/pro-pitcher.webp', './assets/farewell.webp'
];

self.addEventListener('install', event => {
  const requests = files.map(file => new Request(new URL(file, self.registration.scope), { cache: 'reload' }));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(requests)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.open(cacheName).then(cache => cache.match('./index.html'))));
    return;
  }
  event.respondWith(caches.open(cacheName).then(cache => cache.match(event.request)).then(response => response || fetch(event.request)));
});
