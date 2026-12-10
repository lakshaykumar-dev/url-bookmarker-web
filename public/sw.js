// Service worker: lets the installed app open without a connection. Your links come from this
// device's saved copy (localStorage) and sync once you're back online.
const CACHE = 'bookmarks-v2';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['/', '/icon.png', '/icon-192.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (req, res) => { if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone())); return res; };

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  // Pages: newest from the network, the saved copy when offline.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => put('/', res)).catch(() => caches.match('/')));
    return;
  }
  // Built files have the hash in their name, so a saved copy is always right. Photos and site icons rarely change.
  // Cross-site photos and icons load as <img>, which gives "opaque" responses that put() skips, so in practice
  // only this site's own files are kept. ponytail: caching opaque ones needs a size cap (Chrome counts each as MBs).
  const keep = (url.origin === location.origin && (url.pathname.startsWith('/_next/static/') || /^\/(icon|apple-touch)/.test(url.pathname)))
    || url.hostname === 'images.unsplash.com' || (url.hostname === 'www.google.com' && url.pathname.startsWith('/s2/favicons'));
  if (keep) e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(req, res))));
  // Everything else (sign-in, sync, /api/title) always goes to the network.
});
