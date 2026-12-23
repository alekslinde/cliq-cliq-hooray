// Network first, so updates arrive; cache second, so the app survives without a network or this website.
const CACHE = 'cliq-cliq-hooray-v4';
const FILES = ['./', 'app.js', 'protocol.js', 'style.css', 'icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('cliq-cliq-hooray-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((r) => {
    if (!r.ok) return caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || r);
    const copy = r.clone();
    e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
