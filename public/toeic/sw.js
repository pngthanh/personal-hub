// Service worker của app học "toeic": luôn lấy bản mới khi có mạng, mất mạng thì dùng bản đã lưu.
const CACHE = 'pthanh-learn-toeic-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  const shared = url.origin === self.location.origin && url.pathname.includes('/learn/');
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (req.method !== 'GET' || !(url.href.startsWith(self.registration.scope) || shared || fonts)) return;
  e.respondWith(fetch(req).then((r) => {
    if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});
