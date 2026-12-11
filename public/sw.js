// Service worker: mở app được cả khi mất mạng (dữ liệu vẫn nằm trong máy, có mạng lại thì tự đồng bộ).
const CACHE = 'pthanh-hub-v7.1.1';
// Các app học nằm trong thư mục con có service worker riêng: hub không đụng tới.
const SUB_APPS = ['toeic/', 'av2/', 'code/', 'learn/'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icons/icon-192.png']))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('pthanh-hub-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.endsWith('/config.json')) return;
  const base = new URL(self.registration.scope).pathname;
  if (SUB_APPS.some((d) => url.pathname.startsWith(base + d))) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
