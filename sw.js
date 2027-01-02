// Offline support: use the network when it answers, otherwise the last saved copy.
// Updates to the app show up on the next online load, with no version number to change.
const CACHE = 'finance-tracker-v1';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('finance-tracker-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if(request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  const network = fetch(request.url, {cache: 'no-cache'}).then(async response => {
    if(response.ok){
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  });
  const saved = () => caches.match(request, {cacheName: CACHE, ignoreSearch: true});
  // On a very weak connection, don't wait more than 3 seconds if a saved copy exists.
  const slow = new Promise(resolve => setTimeout(resolve, 3000)).then(saved);

  event.waitUntil(network.catch(() => {}));
  event.respondWith(
    Promise.race([network, slow.then(copy => copy || network)])
      .catch(async () => (await saved()) || Response.error())
  );
});
