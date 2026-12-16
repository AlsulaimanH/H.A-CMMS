/* H.A CMMS — offline support for the GitHub copy of the page.
 * The page itself: from the internet first (so updates show at once), else the copy saved on the phone.
 * Requests to the Apps Script server are never touched: what is sent without internet waits on the phone (the page's outbox). */
var CACHE = 'cmms-v1';
var SHELL = ['./', 'index.html', 'config.js', 'manifest.json', 'manifest-board.json', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () {}); }));      // a missing file does not stop the rest
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); })
    .then(function () { return self.clients.claim(); }));
});
function page() { return new URL('index.html', self.registration.scope).href; }
function timeout(ms, p) { return new Promise(function (ok, bad) { var h = setTimeout(function () { bad(new Error('timeout')); }, ms); p.then(function (r) { clearTimeout(h); ok(r); }, function (x) { clearTimeout(h); bad(x); }); }); }

self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url), same = u.origin === self.location.origin;
  if (r.mode === 'navigate' && same) {      // any address of the system (?wo=…, ?board=…): the same page
    e.respondWith(timeout(8000, fetch(r)).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(page(), copy); }); }
      return res;
    }).catch(function () { return caches.match(page()).then(function (c) { return c || caches.match(new URL('./', self.registration.scope).href); }); }));
    return;
  }
  if (same || /cdn\.jsdelivr\.net$/.test(u.hostname)) {      // files of the page: from the internet when there is, else the saved copy
    e.respondWith(fetch(r).then(function (res) {
      if (res && (res.ok || res.type === 'opaque')) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); }
      return res;
    }).catch(function () { return caches.match(r, { ignoreSearch: true }); }));
  }
});
