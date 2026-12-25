// Chess trainer service worker: makes the app open fast and work offline.
// - The page and code: from the network when it answers within 2.5 s (so updates show at once), else from the cache.
// - Data files and images (the move-label badges, the set tiles): from the cache at once, refreshed in the background. The data files are not
//   copied into a new version's cache: an old copy served from there to newer code could be in an older form.
// - The Firebase code (gstatic, its version in the address, never changes): cached when first used, from the cache after that, in its own cache
//   kept across versions (SDK).
// - The piece sprites and board images of the sets (5.9 MB for both shapes of the 23 sets, 20-250 KB a sprite, not precached), and the roast stickers, opening crests and the coach (img/stickers, img/crests,
//   img/mascot, 160 KB, not precached either): cached when first used, from the cache after that (ART, kept across versions).
// - The engine files: from the cache only once downloaded (they never change; new versions get new names). The full engine keeps its own
//   cache (engine/sf19-full.js); the small one's four files are kept here (LITE).
// - What the core pages need offline and is not precached: the page fetches it through this worker once it is idle (js/warm.js).
const V = 'ct-v72';
const EXPL = 'explorer-ct'; // the opening explorer's shards (data/explorer/s*.json, 20-60 KB each, never change until a new month is built): cache-first, kept across versions, not precached
const ART = 'art-ct-4'; // bump when a sprite or a board image changes (cache-first: the cached copy is served until then)
const SHELL = ['./js/resume.js', './js/openfair.js', './js/reason.js', './', './game.html', './js/gamepage.js', './css/game.css', './js/day.js', './js/todayui.js', './css/today.css', './js/i18n-he-today.js', './js/rookc.js', './js/rookcui.js', './js/rookcdata.js', './js/rookccards.js', './js/rookctext.js', './js/i18n-he-rookc.js', './data/rookc-tb.json', './js/human.js', './js/maia.js', './js/maia-worker.js', './js/i18n-he-human.js', './js/repcat.js', './js/starter.js', './js/starter-make.js', './js/starter-white.js', './js/starter-black.js', './js/i18n-he-starter.js', './js/legacy.js', './js/profile.js', './js/stats.js', './js/i18n-he-stats.js', './js/skills.js', './js/skilltext.js', './js/skillui.js', './js/skillwork.js', './js/i18n-he-skills.js', './js/i18n-he-hebrew.js', './js/version.js', './js/memo.js', './js/idle.js', './js/dcache.js', './js/prep.js', './js/preptext.js', './js/i18n-he-prep.js', './js/fairplay.js', './js/i18n-he-fp.js', './js/threat.js', './js/thrtext.js', './js/i18n-he-thr.js', './js/anahere.js', './js/anakeep.js', './js/anacoach.js', './js/retry.js', './js/rvlines.js', './js/rvlinestext.js', './js/setup.js', './js/setupview.js', './css/setup.css', './js/i18n-he-setup.js', './js/i18n-he-rvlines.js', './js/pgn.js', './js/pgntext.js', './js/pgnshare.js', './js/openreset.js', './js/gamelink.js', './js/i18n-he-pgn.js', './js/calcline.js', './css/set-skins.css', './js/keys.js', './js/desk.js', './js/i18n-he-fixux.js', './js/i18n-he-ends.js', './js/spar.js', './js/spartext.js', './js/i18n-he-spar.js', './js/pv.js', './index.html', './js/app.js', './js/looks.js', './js/motion.js', './js/pics.js', './css/pics.css', './js/i18n-he-looks.js', './css/base.css', './css/buttons.css', './css/look-classic.css', './css/look-club.css', './css/look-arcade.css', './css/look-study.css', './css/motion.css', './js/srs.js', './js/bc.js', './js/bctext.js', './js/forcing.js', './js/see.js', './js/review.js', './js/sync.js', './js/oppnames.js', './js/sites.js', './js/i18n-he-sync.js', './js/reviewtext.js', './js/voice.js', './js/i18n-he-review.js', './js/roast.js', './js/roasttext.js', './js/i18n-he-roast.js', './js/i18n-he-fxhe.js', './js/i18n-he-bini.js', './data/openings.json', './js/swap.js', './js/swaptext.js', './js/i18n-he-swap.js', './data/swaps.json', './js/conv.js', './js/punwin.js', './js/convtext.js', './js/convlesson.js', './js/i18n-he-conv.js', './data/conv-ok.json', './data/conv-lesson.json', './js/board.js', './js/store.js', './js/cards.js', './js/plan.js', './js/fb.js', './js/firebase-config.js', './js/core.js', './js/truth.js', './js/i18n-he-truth.js', './js/engine.js', './js/explain.js', './js/facts.js', './js/endgames.js', './js/lessons.js', './js/courses.js', './js/puzzles.js', './js/i18n.js', './js/caro.js', './js/white.js', './js/dtree.js', './js/rep_bini.js', './js/tb.js', './js/scout.js', './js/i18n-he.js', './js/i18n-he-lessons.js', './js/i18n-he-caro.js', './js/i18n-he-dtree.js', './js/i18n-he-white.js', './js/dragon.js', './js/grunfeld.js', './js/najdorf.js', './js/i18n-he-najdorf.js', './js/evans.js', './js/vienna.js', './js/i18n-he-gambits.js', './js/i18n-he-scandi.js', './js/i18n-he-dragon.js', './js/i18n-he-caro2.js', './js/i18n-he-grunfeld.js', './js/i18n-he-dtree2.js', './js/i18n-he-white2.js', './js/i18n-he-ui.js', './js/i18n-he-cards.js', './js/i18n-he-fixa.js', './js/i18n-he-fixb.js', './js/i18n-he-explain.js', './js/i18n-he-plan.js', './js/i18n-he-calc.js', './js/i18n-he-fxlearn.js', './lib/chess.js', './manifest.json', './icon-192.png', './img/sets/sets.json', './img/sets/club.webp', './img/sets/arcade.webp', './img/sets/study.webp', './img/sets/neon.webp', './img/sets/marble.webp', './img/sets/lava.webp', './img/sets/metal.webp', './img/sets/ice.webp', './img/sets/glass.webp', './img/sets/candy.webp', './img/sets/pixel.webp', './img/sets/gameboy.webp', './img/sets/blueprint.webp', './img/sets/chalk.webp', './img/sets/comic.webp', './img/sets/bauhaus.webp', './img/sets/jade.webp', './img/sets/steam.webp', './img/sets/space.webp', './img/sets/ink.webp', './img/sets/cyber.webp', './img/sets/spooky.webp', './img/sets/ocean.webp', './img/marks/brilliant.webp', './img/marks/great.webp', './img/marks/best.webp', './img/marks/excellent.webp', './img/marks/good.webp', './img/marks/book.webp', './img/marks/forced.webp', './img/marks/inaccuracy.webp', './img/marks/mistake.webp', './img/marks/miss.webp', './img/marks/blunder.webp', './css/rank.css', './js/rank.js', './js/sounds.js', './js/i18n-he-rank.js', './js/opening.js', './js/i18n-he-opening.js', './js/trade.js', './js/i18n-he-facts.js', './img/ranks/pawn1.webp', './img/ranks/pawn2.webp', './img/ranks/pawn3.webp', './img/ranks/knight1.webp', './img/ranks/knight2.webp', './img/ranks/knight3.webp', './img/ranks/bishop1.webp', './img/ranks/bishop2.webp', './img/ranks/bishop3.webp', './img/ranks/rook1.webp', './img/ranks/rook2.webp', './img/ranks/rook3.webp', './img/ranks/queen1.webp', './img/ranks/queen2.webp', './img/ranks/queen3.webp', './img/ranks/king1.webp', './img/ranks/king2.webp', './img/ranks/king3.webp', './img/ranks/grandmaster.webp', './lib/cm-assets/extensions/markers/marks.svg', './lib/cm-assets/extensions/markers/marks-px.svg', './lib/cm-assets/extensions/arrows/heads.svg', './lib/cm-assets/extensions/arrows/heads-px.svg', './lib/cm-assets/extensions/arrows/heads-brush.svg', './css/review.css', './js/rvtime.js', './js/remind.js', './js/i18n-he-ready.js', './js/explorer.js', './js/i18n-he-explorer.js', './js/i18n-he-polish.js', './js/blind.js', './js/blindtext.js', './js/i18n-he-blind.js', './js/blindui.js', './css/blind.css', './js/persbot.js', './js/persbottext.js', './js/persbotui.js', './js/i18n-he-persbot.js', './js/reply.js', './js/replytext.js', './js/replyui.js', './js/i18n-he-reply.js', './css/reply.css', './css/bscreen.css', './js/bscreen.js', './js/i18n-he-bscreen.js', './js/merge.js', './js/pagesize.js', './js/startfetch.js', './js/struct.js', './js/structtext.js', './js/structui.js', './js/gamestruct.js', './js/ownstruct.js', './js/i18n-he-struct.js', './data/struct-sicilian.json', './js/slowpz.js', './js/slowpzui.js', './js/i18n-he-slowpz.js', './js/weekly.js', './js/weeklyui.js', './js/i18n-he-weekly.js', './data/struct-iqp.json', './js/keyrev.js', './js/keyrevui.js', './css/keyrev.css', './js/i18n-he-keyrev.js', './js/gamesui.js', './js/gamesearch.js', './js/neterr.js', './js/learnui.js', './js/profileui.js', './js/i18n-he-pages.js', './css/pages.css', './js/openpage.js', './js/openui.js', './js/settingsui.js', './css/openings.css', './js/i18n-he-openings.js', './data/struct-caro.json', './data/struct-chain.json', './lib/cm-assets/chessboard.css', './lib/cm-assets/extensions/arrows/arrows.css', './lib/cm-assets/extensions/markers/markers.css', './lib/cm-assets/extensions/promotion-dialog/promotion-dialog.css', './lib/cm-chessboard-src/Chessboard.js', './lib/cm-chessboard-src/extensions/arrows/Arrows.js', './lib/cm-chessboard-src/extensions/markers/Markers.js', './lib/cm-chessboard-src/extensions/promotion-dialog/PromotionDialog.js', './lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js', './lib/cm-chessboard-src/lib/Svg.js', './lib/cm-chessboard-src/lib/Utils.js', './lib/cm-chessboard-src/model/ChessboardState.js', './lib/cm-chessboard-src/model/Extension.js', './lib/cm-chessboard-src/model/Position.js', './lib/cm-chessboard-src/view/ChessboardView.js', './lib/cm-chessboard-src/view/PositionAnimationsQueue.js', './lib/cm-chessboard-src/view/VisualMoveInput.js', './js/warm.js', './js/keepoff.js', './data/struct-sicblack.json', './data/struct-carlsbad.json', './js/i18n-he-gaps.js', './js/played.js', './js/replay.js', './js/todaywork.js'];
const LITE = 'engine-lite-1'; // bump when one of the small engine's files changes without a new name
const SDK = 'firebase-ct'; // the Firebase SDK files (www.gstatic.com/firebasejs/<version>/...): kept across versions; an older SDK's files go when a newer one's arrive

// (the install asks the server about every file: a copy the browser still keeps from before the release must not enter the new version's cache)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => (k.startsWith('ct-') && k !== V && k !== 'fonts-ct' && k !== 'sounds-ct' && k !== 'models-ct') || (k.startsWith('art-ct') && k !== ART)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]);
async function networkFirst(req) {
  const c = await caches.open(V);
  try {
    const r = await timeout(fetch(req), 2500);
    if (r.ok) c.put(req, r.clone());
    // the server is in trouble (or refuses for now): a copy kept here is better than its error
    return (r.status >= 500 || r.status === 429) && (await c.match(req, { ignoreSearch: true })) || r;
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
// The Firebase SDK: cache-first into SDK. Only ok responses are stored; storing one removes the files of older SDK versions.
const sdkVersion = url => new URL(url).pathname.split('/')[2];
async function cacheFirstSdk(req) {
  const c = await caches.open(SDK);
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) {
    c.put(req, r.clone());
    const v = sdkVersion(req.url);
    c.keys().then(ks => ks.forEach(k => { if (sdkVersion(k.url).localeCompare(v, 'en', { numeric: true }) < 0) c.delete(k); }));
  }
  return r;
}

// The sets' piece sprites and board images, and the stickers, crests and the coach: cache-first into ART, which activate keeps until ART is bumped. Only ok responses are stored.
async function cacheFirstArt(req) {
  const c = await caches.open(ART);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// Google Fonts (the look's font link and its font files): cache-first into fonts-ct, which activate keeps. Only ok responses are stored.
async function cacheFirstFonts(req) {
  const c = await caches.open('fonts-ct');
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// The opening explorer's shards: cache-first into EXPL, so a position seen once is there offline. Only ok responses are stored.
async function cacheFirstExplorer(req) {
  const c = await caches.open(EXPL);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// The sound packs (sounds/<pack>/<cue>.wav): not precached, cached the first time they play, cache-first, in sounds-ct (kept across versions like fonts-ct).
async function cacheFirstSounds(req) {
  const c = await caches.open('sounds-ct');
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// The Human opponent's nets (models/maia1/maia-<rating>.pb.gz, 1.3 MB each, never change): not precached, cached the first time one is asked for, cache-first, in models-ct (kept across versions).
async function cacheFirstModels(req) {
  const c = await caches.open('models-ct');
  const hit = await c.match(req);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// The small engine (threaded and one-thread builds): cache-first into LITE, kept across versions, so the board has its engine offline.
async function cacheFirstLite(req) {
  const c = await caches.open(LITE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req, r.clone());
  return r;
}

// Cross-origin isolation lets the engine use every core (SharedArrayBuffer). GitHub Pages can't send the
// headers, so this worker adds them. The sign-in page (?signin) stays without them: Google's sign-in
// popup needs to talk back to the page, which isolation forbids.
const ISO = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'Cross-Origin-Resource-Policy': 'same-origin' };
async function isolate(p, noIso) {
  const r = await p;
  if (noIso || !r || r.type === 'opaque' || r.status === 0) return r;
  const h = new Headers(r.headers); for (const k in ISO) h.set(k, ISO[k]);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}
async function clientNoIso(e) {
  try { const c = e.clientId ? await self.clients.get(e.clientId) : null; return !!(c && /[?&](signin|noiso)\b/.test(c.url)); } catch (err) { return false; }
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    const own = req.mode === 'navigate' ? /[?&](signin|noiso)\b/.test(url.search) : null;
    const p = url.pathname;
    const pick = () => /\/engine\/(?:sf19-lite-mt|stockfish-19-lite-single)\.(?:js|wasm)$/.test(p) ? cacheFirstLite(req) : /\/engine\//.test(p) ? fetch(req) : /\/data\/explorer\/s[0-9a-f]+\.json$/.test(p) ? cacheFirstExplorer(req) : /\/models\/maia1\/.+\.pb\.gz$/.test(p) ? cacheFirstModels(req) : /\/lib\/cm-assets\/pieces\/|\/img\/boards\/|\/img\/(?:stickers|crests|mascot)\//.test(p) ? cacheFirstArt(req) : /\/sounds\/.+\.wav$/.test(p) ? cacheFirstSounds(req) : (req.mode === 'navigate' || /\.(js|html|css|json)$/.test(p) && !/\/data\//.test(p)) ? networkFirst(req) : /\/data\/|\/lib\/|\.(png|svg|webp)$/.test(p) ? staleWhileRevalidate(req) : fetch(req);
    e.respondWith((own !== null ? Promise.resolve(own) : clientNoIso(e)).then(no => isolate(pick(), no)));
    return;
  }
  // Firebase's own traffic (sign-in, database) and Chess.com / Lichess always go to the network untouched
  if (url.origin !== location.origin) {
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirstFonts(req)); return; }
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) e.respondWith(cacheFirstSdk(req));
    return;
  }
});
