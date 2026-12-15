/* Reflection service worker. It only speeds up and steadies the app shell (pages, styles, fonts, icons).
   It never touches /api (pairing, video signalling and feedback always go to the network) and never stores anything the camera sees.
   To ship a new version of the shell, change VERSION. */
const VERSION = 'reflection-v3';
const SHELL = ['/', '/phone.html', '/tv.html', '/ui.css', '/steam.js', '/qr.js', '/fonts/bricolage-800.woff2', '/fonts/bricolage-600.woff2', '/icons/icon-192.png', '/manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/healthz' || url.pathname === '/admin.html') return;   // always live
  if (req.mode === 'navigate') {   // pages: the network first so updates arrive, the saved copy if the network is down
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; })
      .catch(() => caches.match(req).then((m) => m || caches.match('/'))));
    return;
  }
  e.respondWith(caches.match(req).then((m) => {   // files: show the saved copy at once, refresh it in the background
    const net = fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; }).catch(() => m);
    return m || net;
  }));
});
