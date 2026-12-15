const scope = self.registration.scope;
const prefix = 'mgua:' + scope + ':';
const version = prefix + 'b23987a7ae17bb4d';
const paths = ["./index.html", "./MGUA.scriptable", "./MGUA3.scriptable", "./iphone.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
const assets = paths.map(path => new URL(path, scope).href);

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  await cache.addAll(assets.map(url => new Request(url, {cache:'reload'})));
  await self.skipWaiting();
})()));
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
    const cached = await (await caches.open(version)).match(target);
    return cached || fetch(event.request);
  })());
});
