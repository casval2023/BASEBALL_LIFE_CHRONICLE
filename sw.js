const cachePrefix = `baseball-life-chronicle:${self.registration.scope}:`;
const cacheName = `${cachePrefix}v06`;
const files = [
  './', './index.html', './style-v06.css', './app-v06.mjs', './engine.mjs?v=06', './life-card.mjs?v=06',
  './cinema.mjs?v=06', './career-events.mjs?v=06', './record-room.mjs?v=06', './sound.mjs?v=06', './schools.mjs', './ranking.mjs?v=06', './manifest.webmanifest?v=06',
  './icon-v02-192.png', './icon-v02-512.png', './icon-v02-maskable.png', './icon-v02-apple.png',
  './photo-sandlot.webp', './photo-junior.webp', './photo-summer.webp', './photo-ballpark.webp',
  './photo-continuation.webp', './photo-late-season.webp', './photo-draft.webp',
  './photo-pro-batter.webp', './photo-pro-pitcher.webp', './photo-farewell.webp', './photo-dr-mirai.webp'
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
