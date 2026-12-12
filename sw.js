const cachePrefix = `baseball-life-chronicle:${self.registration.scope}:`;
const cacheName = `${cachePrefix}v05`;
const files = [
  './', './index.html', './style-v05.css', './app-v05.mjs', './engine.mjs?v=05', './life-card.mjs?v=05',
  './cinema.mjs?v=05', './career-events.mjs?v=05', './sound.mjs?v=05', './schools.mjs', './ranking.mjs?v=05', './manifest.webmanifest?v=05',
  './icon-v02-192.png', './icon-v02-512.png', './icon-v02-maskable.png', './icon-v02-apple.png',
  './photo-sandlot.webp', './photo-junior.webp', './photo-summer.webp', './photo-ballpark.webp',
  './photo-continuation.webp', './photo-late-season.webp', './photo-draft.webp',
  './photo-pro-batter.webp', './photo-pro-pitcher.webp', './photo-farewell.webp'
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
