// Chess trainer service worker: makes the app open fast and work offline.
// - The page and code: from the network when it answers within 2.5 s (so updates show at once), else from the cache.
// - Data files, board pieces and the Firebase code: from the cache at once, refreshed in the background.
// - The engine files: from the cache only once downloaded (they never change; new versions get new names).
const V = 'ct-v2';
const SHELL = ['./', './index.html', './js/app.js', './js/board.js', './js/store.js', './js/fb.js', './js/firebase-config.js', './js/core.js',
  './js/engine.js', './js/explain.js', './js/endgames.js', './js/lessons.js', './js/courses.js', './js/puzzles.js', './js/i18n.js',
  './js/caro.js', './js/white.js', './js/dtree.js', './js/rep_bini.js', './lib/chess.js', './manifest.json', './icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('ct-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]);
async function networkFirst(req) {
  const c = await caches.open(V);
  try {
    const r = await timeout(fetch(req), 2500);
    if (r.ok) c.put(req, r.clone());
    return r;
  } catch (e) {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return fetch(req);
  }
}
async function staleWhileRevalidate(req) {
  const c = await caches.open(V);
  const hit = await c.match(req);
  const net = fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }).catch(() => null);
  return hit || (await net) || fetch(req);
}
async function cacheFirst(req) {
  const c = await caches.open(V);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Firebase's own traffic (sign-in, database) and Chess.com / Lichess always go to the network untouched
  if (url.origin !== location.origin) {
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) e.respondWith(cacheFirst(req));
    else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(staleWhileRevalidate(req));
    return;
  }
  const p = url.pathname;
  if (/\/engine\//.test(p)) return; // the engine keeps its own cache
  if (req.mode === 'navigate' || /\.(js|html|css|json)$/.test(p) && !/\/data\//.test(p)) e.respondWith(networkFirst(req));
  else if (/\/data\/|\/lib\/|\.(png|svg)$/.test(p)) e.respondWith(staleWhileRevalidate(req));
});
