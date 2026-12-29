const CACHE = 'aee-v1.20.0';
const SHELL = ['./index.html', './manifest.json', './icon.svg', './plc-selector.js', './plc-remote-selector.js', './motor-selector.js', './soft-starter-selector.js', './plc-schneider-selector.js', './plc-omron-selector.js', './general-protection.js', './auxiliary-selector.js', './power-selector.js', './hmi-selector.js', './safety-selector.js', './switch-selector.js', './cabinet-selector.js', './terminal-selector.js', './bom-export.js'];
const scope = new URL(self.registration.scope);
const shellURLs = SHELL.map(path => new URL(path, scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL.map(path => new Request(new URL(path, scope), {cache:'reload'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    // Only delete cache names owned by this app.
    await caches.delete('aee-v1');
    await caches.delete('aee-v1.2');
    await caches.delete('aee-v1.3');
    await caches.delete('aee-v1.3.1');
    await caches.delete('aee-v1.3.2');
    await caches.delete('aee-v1.4.0');
    await caches.delete('aee-v1.5.0');
    await caches.delete('aee-v1.6.0');
    await caches.delete('aee-v1.7.0');
    await caches.delete('aee-v1.8.0');
    await caches.delete('aee-v1.9.0');
    await caches.delete('aee-v1.10.0');
    await caches.delete('aee-v1.11.0');
    await caches.delete('aee-v1.12.0');
    await caches.delete('aee-v1.13.0');
    await caches.delete('aee-v1.13.1');
    await caches.delete('aee-v1.14.0');
    await caches.delete('aee-v1.15.0');
    await caches.delete('aee-v1.16.0');
    await caches.delete('aee-v1.16.1');
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const navigation = request.mode === 'navigate';
  const catalogue = url.pathname.startsWith(new URL('catalog/', scope).pathname) && url.pathname.endsWith('.json');
  const shell = shellURLs.includes(url.href);
  if (!navigation && !catalogue && !shell) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, {cache:'no-cache'});
      if (response.ok && response.type === 'basic') {
        try {
          await cache.put(navigation ? new URL('index.html', scope) : request, response.clone());
        } catch (_) { /* A full cache must not break online use. */ }
      }
      return response;
    } catch (error) {
      const saved = await cache.match(navigation ? new URL('index.html', scope) : request);
      if (saved) return saved;
      throw error;
    }
  })());
});
