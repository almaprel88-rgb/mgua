const scope = self.registration.scope;
const prefix = 'mgua:' + scope + ':';
const version = prefix + 'ab80b62bda509a4a';
const paths = ["./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
const assets = paths.map(path => new URL(path, scope).href);

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
  if (!(await self.clients.matchAll({ type: 'window' })).length) {
    await self.skipWaiting();
  }
})()));
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== version) await caches.delete(name);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;
  const target = url.origin + url.pathname === scope ? assets[0] : url.href;
  if (!assets.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const isHtml = target === assets[0] || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
    if (isHtml) {
      try {
        const fresh = await fetch(new Request(target, { cache: 'no-cache' }));
        if (fresh && fresh.ok) {
          cache.put(target, fresh.clone()).catch(() => {});
          return fresh;
        }
      } catch (_) {}
      const cached = await cache.match(target);
      return cached || fetch(event.request);
    }
    const cached = await cache.match(target);
    return cached || fetch(event.request);
  })());
});
