// Chess trainer service worker: makes the app open fast and work offline.
// The one rule: an installed app starts from one complete saved version, never from a mix of old and new files, never from the network.
// - The page and code (every SHELL file): from this version's cache, at once. The network is not asked: a new release arrives as a new worker.
// - An install is all or nothing: every SHELL file must arrive whole (a time limit on the whole body) and be byte for byte what the release
//   holds (shell.json, written by tools/stamp.mjs), else it fails, the old version goes on working, and the browser tries again later. Whole
//   also means: the Firebase code js/fb.js imports is saved (SDK). The data files an older version had saved come along, as this release has
//   them (never an older copy); one that does not arrive is left for the page to fetch again.
// - Every module is asked for as <file>?v=<release> (the pages' import map, tools/stamp.mjs), so a browser cannot hand one release's page the
//   copy of a module it still has in memory from another (WebKit does, on a reload, without asking here). Such a request gets that release's
//   file, or one that says it is not (MIXED): the page repairs itself (index.html).
// - A new worker waits. It takes over when a page that is just starting asks it to (index.html), or at the next page change (never in the
//   middle of an exercise or a game), and only while no other page is still loading (the page asks first, ct-alone below). A tab still open on
//   the older version keeps getting that version's files (pins, below).
// - Data files and images that are not in SHELL (the move-label badges, the set tiles): from the cache at once, refreshed in the background.
// - The Firebase code (gstatic, its version in the address, never changes): saved by the install, from the cache after that, in its own cache
//   kept across versions (SDK).
// - The piece sprites and board images of the sets (5.9 MB for both shapes of the 23 sets, 20-250 KB a sprite, not precached), and the roast stickers, opening crests and the coach (img/stickers, img/crests,
//   img/mascot, 160 KB, not precached either): cached when first used, from the cache after that (ART, kept across versions).
// - The engine files: from the cache only once downloaded (they never change; new versions get new names). The full engine keeps its own
//   cache (engine/sf19-full.js); the small one's four files are kept here (LITE).
// - What the core pages need offline and is not precached: the page fetches it through this worker once it is idle (js/warm.js).
const V = 'ct-v119';
const EXPL = 'explorer-ct'; // the opening explorer's shards (data/explorer/s*.json, 20-60 KB each, never change until a new month is built): cache-first, kept across versions, not precached
const ART = 'art-ct-4'; // bump when a sprite or a board image changes (cache-first: the cached copy is served until then)
const SHELL = ['./js/coachteach.js', './js/mailsign.js', './js/i18n-he-mail.js', './js/resume.js', './js/openfair.js', './js/reason.js', './', './game.html', './view.html', './js/gamepage.js', './css/game.css', './css/gameview.css', './js/day.js', './js/todayui.js', './css/today.css', './js/i18n-he-today.js', './js/rookc.js', './js/rookcui.js', './js/rookcdata.js', './js/rookccards.js', './js/rookctext.js', './js/i18n-he-rookc.js', './data/rookc-tb.json', './js/human.js', './js/maia.js', './js/maia-worker.js', './js/i18n-he-human.js', './js/repcat.js', './js/starter.js', './js/starter-make.js', './js/starter-white.js', './js/starter-black.js', './js/i18n-he-starter.js', './js/legacy.js', './js/profile.js', './js/stats.js', './js/i18n-he-stats.js', './js/skills.js', './js/skilltext.js', './js/skillui.js', './js/skillwork.js', './js/i18n-he-skills.js', './js/i18n-he-hebrew.js', './js/version.js', './js/memo.js', './js/idle.js', './js/dcache.js', './js/prep.js', './js/preptext.js', './js/i18n-he-prep.js', './js/fairplay.js', './js/i18n-he-fp.js', './js/threat.js', './js/kpk.js', './js/thrtext.js', './js/i18n-he-thr.js', './js/anahere.js', './js/anakeep.js', './js/anacoach.js', './js/retry.js', './js/rvlines.js', './js/rvlinestext.js', './js/linetree.js', './js/linekeep.js', './js/pageengine.js', './js/setup.js', './js/setupview.js', './css/setup.css', './js/i18n-he-setup.js', './js/i18n-he-rvlines.js', './js/pgn.js', './js/pgntext.js', './js/pgnshare.js', './js/openreset.js', './js/gamelink.js', './js/shareana.js', './js/sharetext.js', './js/i18n-he-pgn.js', './js/calcline.js', './css/set-skins.css', './js/keys.js', './js/desk.js', './js/i18n-he-fixux.js', './js/i18n-he-ends.js', './js/spar.js', './js/spartext.js', './js/i18n-he-spar.js', './js/pv.js', './index.html', './js/app.js', './js/looks.js', './js/motion.js', './js/pics.js', './css/pics.css', './js/i18n-he-looks.js', './css/base.css', './css/buttons.css', './css/look-classic.css', './css/look-club.css', './css/look-arcade.css', './css/look-study.css', './css/motion.css', './js/srs.js', './js/bc.js', './js/bctext.js', './js/forcing.js', './js/see.js', './js/review.js', './js/sync.js', './js/oppnames.js', './js/sites.js', './js/i18n-he-sync.js', './js/reviewtext.js', './js/voice.js', './js/i18n-he-review.js', './js/roast.js', './js/roasttext.js', './js/i18n-he-roast.js', './js/i18n-he-fxhe.js', './js/i18n-he-bini.js', './data/openings.json', './js/swap.js', './js/swaptext.js', './js/i18n-he-swap.js', './data/swaps.json', './js/conv.js', './js/punwin.js', './js/convtext.js', './js/convlesson.js', './js/i18n-he-conv.js', './data/conv-ok.json', './data/conv-pz.json', './data/conv-lesson.json', './js/board.js', './js/shape.js', './js/store.js', './js/cards.js', './js/plan.js', './js/fb.js', './js/firebase-config.js', './js/core.js', './js/truth.js', './js/i18n-he-truth.js', './js/engine.js', './js/explain.js', './js/facts.js', './js/endgames.js', './js/lessons.js', './js/courses.js', './js/puzzles.js', './js/i18n.js', './js/caro.js', './js/white.js', './js/dtree.js', './js/rep_bini.js', './js/tb.js', './js/scout.js', './js/i18n-he.js', './js/i18n-he-lessons.js', './js/i18n-he-caro.js', './js/i18n-he-dtree.js', './js/i18n-he-white.js', './js/dragon.js', './js/grunfeld.js', './js/najdorf.js', './js/i18n-he-najdorf.js', './js/evans.js', './js/vienna.js', './js/i18n-he-gambits.js', './js/i18n-he-scandi.js', './js/i18n-he-dragon.js', './js/i18n-he-caro2.js', './js/i18n-he-grunfeld.js', './js/i18n-he-dtree2.js', './js/i18n-he-white2.js', './js/i18n-he-ui.js', './js/i18n-he-cards.js', './js/i18n-he-fixa.js', './js/i18n-he-fixb.js', './js/i18n-he-explain.js', './js/i18n-he-plan.js', './js/i18n-he-calc.js', './js/i18n-he-fxlearn.js', './lib/chess.js', './manifest.json', './icon-192.png', './img/sets/sets.json', './img/sets/club.webp', './img/sets/arcade.webp', './img/sets/study.webp', './img/sets/neon.webp', './img/sets/marble.webp', './img/sets/lava.webp', './img/sets/metal.webp', './img/sets/ice.webp', './img/sets/glass.webp', './img/sets/candy.webp', './img/sets/pixel.webp', './img/sets/gameboy.webp', './img/sets/blueprint.webp', './img/sets/chalk.webp', './img/sets/comic.webp', './img/sets/bauhaus.webp', './img/sets/jade.webp', './img/sets/steam.webp', './img/sets/space.webp', './img/sets/ink.webp', './img/sets/cyber.webp', './img/sets/spooky.webp', './img/sets/ocean.webp', './img/marks/brilliant.webp', './img/marks/great.webp', './img/marks/best.webp', './img/marks/excellent.webp', './img/marks/good.webp', './img/marks/book.webp', './img/marks/forced.webp', './img/marks/inaccuracy.webp', './img/marks/mistake.webp', './img/marks/miss.webp', './img/marks/blunder.webp', './css/rank.css', './js/rank.js', './js/sounds.js', './js/i18n-he-rank.js', './js/opening.js', './js/i18n-he-opening.js', './js/trade.js', './js/i18n-he-facts.js', './img/ranks/pawn1.webp', './img/ranks/pawn2.webp', './img/ranks/pawn3.webp', './img/ranks/knight1.webp', './img/ranks/knight2.webp', './img/ranks/knight3.webp', './img/ranks/bishop1.webp', './img/ranks/bishop2.webp', './img/ranks/bishop3.webp', './img/ranks/rook1.webp', './img/ranks/rook2.webp', './img/ranks/rook3.webp', './img/ranks/queen1.webp', './img/ranks/queen2.webp', './img/ranks/queen3.webp', './img/ranks/king1.webp', './img/ranks/king2.webp', './img/ranks/king3.webp', './img/ranks/grandmaster.webp', './lib/cm-assets/extensions/markers/marks.svg', './lib/cm-assets/extensions/markers/marks-px.svg', './lib/cm-assets/extensions/arrows/heads.svg', './lib/cm-assets/extensions/arrows/heads-px.svg', './lib/cm-assets/extensions/arrows/heads-brush.svg', './css/review.css', './js/rvtime.js', './js/remind.js', './js/i18n-he-ready.js', './js/explorer.js', './js/i18n-he-explorer.js', './js/i18n-he-polish.js', './js/blind.js', './js/blindtext.js', './js/i18n-he-blind.js', './js/blindui.js', './css/blind.css', './js/persbot.js', './js/persbottext.js', './js/persbotui.js', './js/i18n-he-persbot.js', './js/reply.js', './js/replytext.js', './js/replyui.js', './js/i18n-he-reply.js', './css/reply.css', './css/bscreen.css', './js/bscreen.js', './js/i18n-he-bscreen.js', './js/merge.js', './js/own.js', './js/ownname.js', './js/ownui.js', './js/pgntree.js', './js/ownimport.js', './js/learnown.js', './js/keepmove.js', './js/ownpgn.js', './js/ownimportui.js', './js/pagesize.js', './js/startfetch.js', './js/struct.js', './js/structtext.js', './js/structui.js', './js/gamestruct.js', './js/ownstruct.js', './js/i18n-he-struct.js', './data/struct-sicilian.json', './js/slowpz.js', './js/slowpzui.js', './js/i18n-he-slowpz.js', './js/weekly.js', './js/weeklyui.js', './js/i18n-he-weekly.js', './js/i18n-he-own.js', './data/struct-iqp.json', './js/keyrev.js', './js/keyrevui.js', './css/keyrev.css', './js/i18n-he-keyrev.js', './js/gamesui.js', './js/gamesearch.js', './js/neterr.js', './js/learnui.js', './js/profileui.js', './js/i18n-he-pages.js', './css/pages.css', './js/openpage.js', './js/openui.js', './js/settingsui.js', './css/openings.css', './js/i18n-he-openings.js', './data/struct-caro.json', './data/struct-chain.json', './lib/cm-assets/chessboard.css', './lib/cm-assets/extensions/arrows/arrows.css', './lib/cm-assets/extensions/markers/markers.css', './lib/cm-assets/extensions/promotion-dialog/promotion-dialog.css', './lib/cm-chessboard-src/Chessboard.js', './lib/cm-chessboard-src/extensions/arrows/Arrows.js', './lib/cm-chessboard-src/extensions/markers/Markers.js', './lib/cm-chessboard-src/extensions/promotion-dialog/PromotionDialog.js', './lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js', './lib/cm-chessboard-src/lib/Svg.js', './lib/cm-chessboard-src/lib/Utils.js', './lib/cm-chessboard-src/model/ChessboardState.js', './lib/cm-chessboard-src/model/Extension.js', './lib/cm-chessboard-src/model/Position.js', './lib/cm-chessboard-src/view/ChessboardView.js', './lib/cm-chessboard-src/view/PositionAnimationsQueue.js', './lib/cm-chessboard-src/view/VisualMoveInput.js', './js/warm.js', './js/keepoff.js', './data/struct-sicblack.json', './data/struct-carlsbad.json', './js/i18n-he-gaps.js', './js/played.js', './js/replay.js', './js/todaywork.js', './js/words.js', './js/level.js', './js/i18n-he-level.js', './js/weakbot.js', './js/starter-qg.js', './js/starter-sic.js', './js/starter-kid.js', './js/i18n-he-pick.js', './js/i18n-he-openings2.js', './js/photoview.js', './js/photogrid.js', './js/photosquares.js', './js/photoread.js', './js/photonet.js', './js/photowork.js', './data/easy-swap.json', './data/easy-punish.json', './data/easy-threats.json', './js/otb.js', './js/otbui.js', './js/i18n-he-otb.js', './js/coachwords.js', './js/whois.js', './js/lessonlevel.js', './js/addgameui.js', './js/lite.js', './js/firstrunui.js', './js/i18n-he-first.js', './js/i18n-he-coach.js', './js/coachopen.js', './js/usual.js', './js/cause.js', './js/stepnotes.js', './js/i18n-he-stepnotes.js', './js/byopening.js', './js/openfix.js', './js/openfixcheck.js', './js/openfixwhy.js', './js/fixui.js', './js/fixer.js', './js/i18n-he-openfix.js'];
const LITE = 'engine-lite-1'; // bump when one of the small engine's files changes without a new name
const SDK = 'firebase-ct'; // the Firebase SDK files (www.gstatic.com/firebasejs/<version>/...): kept across versions; an older SDK's files go when no page runs an older version any more
const SDK_V = '10.12.2'; // the SDK js/fb.js imports (tests/swnet.test.mjs holds the two, index.html and js/warm.js to one list)
const SDK_FILES = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/${SDK_V}/firebase-${n}.js`);

// ---------- the version's files ----------
const LIST = './shell.json'; // what the release holds: { v, files: { <SHELL entry>: sha-256 }, data: { <data file outside SHELL>: sha-256 } }
const LENIENT = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); // work in a branch: the list is stamped only at release, so it is not asked for here
const STAGE = 'stage-' + V; // where an install gathers its files (not named ct-v*: nothing but this worker reads or deletes it)
const PINS = 'pins-ct'; // which open page still runs which older version
const HASHES = './__list'; // kept in a version's cache: that release's shell.json, so a file the cache has lost can be checked and put back
// limits, ms: STALL = no byte for this long, TOTAL = the whole answer
const PAGE_STALL = 20000, PAGE_TOTAL = 120000; // a page's own request
const FILE_STALL = 30000, FILE_TOTAL = 280000; // one file of an install
const DATA_TOTAL = Math.min(90000, FILE_TOTAL); // one data file of an install: not needed for it to count, so it may not use up the time

// fetch with the whole answer under a limit: a body that stops half way fails like no answer at all
async function fetchWhole(req, stall = PAGE_STALL, total = PAGE_TOTAL) {
  const ctl = new AbortController();
  let still = 0;
  const all = setTimeout(() => ctl.abort(), total);
  const tick = () => { clearTimeout(still); still = setTimeout(() => ctl.abort(), stall); };
  tick();
  try {
    const r = await fetch(req, { signal: ctl.signal });
    if (!r.body) return r;
    const rd = r.body.getReader(), parts = [];
    for (;;) { tick(); const { done, value } = await rd.read(); if (done) break; parts.push(value); }
    return new Response(new Blob(parts), { status: r.status, statusText: r.statusText, headers: r.headers });
  } finally { clearTimeout(still); clearTimeout(all); }
}
// an HTML page answered where code, a style or data was asked for (a portal, a broken server): never kept
const wrongKind = (url, r) => /\.(?:js|css|json|svg|png|webp)(?:\?|$)/.test(url) && /text\/html/.test(r.headers.get('content-type') || '');
const num = name => +(/v(\d+)$/.exec(name) || [0, 0])[1];
const sha = async r => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await r.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');

async function releaseList() {
  const r = await fetchWhole(new Request(LIST, { cache: 'no-cache' }), FILE_STALL, FILE_TOTAL);
  if (!r.ok) throw new Error(`shell.json: ${r.status}`);
  const j = await r.json();
  if (j.v !== V) throw new Error(`shell.json is of ${j.v}, this worker is ${V}`);
  const missing = SHELL.filter(u => !j.files[u]);
  if (missing.length) throw new Error(`shell.json misses ${missing[0]}`);
  return j;
}

// The sign-in and database code: without it the app cannot start, so a version is installed only when it is saved too.
async function installSdk() {
  const c = await caches.open(SDK);
  await Promise.all(SDK_FILES.map(async u => {
    if (await c.match(u, { ignoreVary: true })) return;
    const r = await fetchWhole(new Request(u), FILE_STALL, FILE_TOTAL);
    if (!r.ok || wrongKind(u, r)) throw new Error(`${u}: ${r.status}`);
    await c.put(u, r);
  }));
}

// Every file into STAGE first (a failed try leaves what it got for the next one), then into the version's cache: that cache exists only whole.
// A file an older cache already holds byte for byte is not downloaded again.
// Data files (js/warm.js fetches them for offline use) are dropped with their version's cache: each one an older cache holds comes into the new
// one, as this release has it (the list's hash: the kept copy when it matches, else downloaded), so a start right after an update has it
// offline too. One that fails does not fail the install: a big file on a bad link must not stop every update.
async function install() {
  await installSdk();
  const list = LENIENT ? null : await releaseList();
  const names = await caches.keys(), had = names.filter(k => k.startsWith('stage-') || k.startsWith('ct-v'));
  const stage = await caches.open(STAGE);
  const holds = async u => { for (const k of had) if (await (await caches.open(k)).match(u, { ignoreSearch: true, ignoreVary: true })) return true; return false; };
  const data = [];
  for (const u of Object.keys((list && list.data) || {})) if (await holds(u)) data.push(u);
  const one = async u => {
    const want = list && (list.files[u] || list.data[u]);
    if (want) {
      for (const k of had) {
        const hit = await (await caches.open(k)).match(u, { ignoreSearch: true, ignoreVary: true });
        if (hit && await sha(hit.clone()) === want) return stage.put(u, hit);
      }
    }
    const r = await fetchWhole(new Request(u, { cache: 'no-cache' }), FILE_STALL, data.includes(u) ? DATA_TOTAL : FILE_TOTAL);
    if (!r.ok || wrongKind(u, r)) throw new Error(`${u}: ${r.status}`);
    if (want && await sha(r.clone()) !== want) throw new Error(`${u} is not the release's file`);
    await stage.put(u, r);
  };
  const all = [...SHELL, ...data], queue = [...all];
  let failed = null;
  // (a data file that failed leaves STAGE too: activate fills the cache from it, and what an earlier try left there may be another release's)
  const next = async u => one(u).catch(async e => { if (data.includes(u)) await stage.delete(u); else failed = e; });
  await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length && !failed) await next(queue.shift()); }));
  if (failed) throw failed;
  const c = await caches.open(V);
  const kept = () => new Response(JSON.stringify(list));
  if (list) await stage.put(HASHES, kept()); // (activate fills the cache from here if it was deleted while this version waited)
  try { for (const u of all) { const got = await stage.match(u); if (got || !data.includes(u)) await c.put(u, got); } if (list) await c.put(HASHES, kept()); }
  catch (e) { if (!names.includes(V)) await caches.delete(V); throw e; }
}

// A version's cache can lose a file, or all of them (a full disk, a cleaner, an older page's repair). The browser installs the same worker only
// once, so what is lost goes back here, and only what is byte for byte that release's: by the list its install kept; when that is gone too, by
// the server's, while the server still has this version. (Else the file is used once, from the server, and the next release makes it whole.)
let asking = null; // one question to the server, however many files wait for the answer
async function listFor(name, c) {
  const kept = await c.match(HASHES);
  if (kept) return kept.json();
  if (name !== V || LENIENT) return null;
  return asking || (asking = releaseList().then(async j => { await c.put(HASHES, new Response(JSON.stringify(j))); return j; }).finally(() => { asking = null; }));
}
async function putBack(name, c, path, r) {
  const list = await listFor(name, c);
  const entry = list && Object.keys(list.files).find(u => new URL(u, location.href).pathname === path);
  if (entry && await sha(r.clone()) === list.files[entry]) await c.put(entry, r);
}
// Once a first screen is up: every file this version should hold and does not is fetched, also one no page has asked for yet.
let mending = null;
const mend = () => mending || (mending = (async () => {
  if (LENIENT) return;
  const c = await caches.open(V), have = new Set((await c.keys()).map(r => r.url));
  const lost = SHELL.filter(u => !have.has(new URL(u, location.href).href));
  if (!lost.length) return;
  if (!await listFor(V, c)) return; // (offline, or the server has moved on to the next version)
  for (const u of lost) {
    const r = await fetchWhole(new Request(u, { cache: 'no-cache' }), FILE_STALL, FILE_TOTAL);
    if (r.ok) await putBack(V, c, new URL(u, location.href).pathname, r);
  }
})().finally(() => { mending = null; }));

// Pins: the worker under a page changes only when that page asks for it, or when another tab asked. Such another tab goes on getting the files
// of the version it started with, and that version's cache stays until no page uses it.
let pinsRead = null;
const pinState = () => pinsRead || (pinsRead = caches.open(PINS).then(c => c.match('./__pins')).then(r => (r ? r.json() : null)).catch(() => null).then(s => s || { active: null, pins: {} }));
const savePins = s => caches.open(PINS).then(c => c.put('./__pins', new Response(JSON.stringify(s)))).catch(() => {});

const oldCache = k => (k.startsWith('ct-') && k !== V && k !== 'fonts-ct' && k !== 'sounds-ct' && k !== 'models-ct' && !(k.startsWith('ct-v') && num(k) > num(V))) || (k.startsWith('art-ct') && k !== ART);
async function dropOld(s) {
  const pinned = new Set(Object.values(s.pins));
  for (const k of await caches.keys()) if (oldCache(k) && !pinned.has(k)) await caches.delete(k);
  if (!pinned.size && (await caches.keys()).includes(SDK)) await dropOldSdk(); // (no page runs an older version: nor its SDK)
}
async function dropOldSdk() {
  const c = await caches.open(SDK);
  for (const r of await c.keys()) { const v = /\/firebasejs\/([\d.]+)\//.exec(r.url); if (v && v[1].localeCompare(SDK_V, 'en', { numeric: true }) < 0) await c.delete(r); }
}

async function activate() {
  const names = await caches.keys();
  // (a page of the older version may have deleted this version's cache while it waited: what STAGE holds goes back)
  if (names.includes(STAGE)) {
    const stage = await caches.open(STAGE), c = await caches.open(V), have = new Set((await c.keys()).map(r => r.url));
    for (const r of await stage.keys()) if (!have.has(r.url)) await c.put(r, await stage.match(r));
  }
  const s = await pinState();
  const before = s.active && s.active !== V && names.includes(s.active) ? s.active : names.filter(k => k.startsWith('ct-v') && num(k) < num(V)).sort((a, b) => num(a) - num(b)).pop();
  const pins = {};
  for (const w of await self.clients.matchAll({ type: 'window' })) { const k = s.pins[w.id] || before; if (k && k !== V) pins[w.id] = k; }
  Object.assign(s, { active: V, pins });
  await savePins(s);
  await dropOld(s);
  for (const k of names) if (k.startsWith('stage-') && num(k) <= num(V)) await caches.delete(k);
  await self.clients.claim();
}
// a new page, or one that has drawn its first screen (the page a reload replaced is still listed while the new one is asked for): forget the pins
// of pages that are gone, and the caches nobody uses any more
async function prune() {
  const s = await pinState();
  if (!Object.keys(s.pins).length) return;
  const alive = new Set((await self.clients.matchAll({ type: 'all', includeUncontrolled: true })).map(c => c.id));
  let gone = false;
  for (const id of Object.keys(s.pins)) if (!alive.has(id)) { delete s.pins[id]; gone = true; }
  if (!gone) return;
  await savePins(s);
  await dropOld(s);
}
// Which pages are still loading. A newer worker that takes over under one leaves it with files of both versions (the browser asks the network
// for what that page was waiting for: two tabs restored together did this), so a page asks here, in the worker that sees every page being asked
// for, before it lets one take over. The answer waits a moment for a page that is being opened right now. A worker the browser stopped has no
// page loading.
const starting = new Map(); // client id -> when its page was asked for, until it says its first screen is up (ct-prune)
const LOADING = 15000, QUIET = 300; // ms: a page that never says so counts this long (its code comes from the cache: it is all asked for by then)
async function alone(e) {
  await new Promise(r => setTimeout(r, QUIET));
  const me = e.source && e.source.id;
  for (const [id, at] of starting) if (id !== me && Date.now() - at >= LOADING) starting.delete(id);
  e.ports[0].postMessage([...starting.keys()].every(id => id === me));
}

// the cache this request's page runs from
async function versionOf(e) {
  if (e.request.mode === 'navigate') return V;
  const s = await pinState(), pin = s.pins[e.clientId];
  // (a worker a pinned page starts is its own client: it gets the same version)
  if (pin && e.resultingClientId && /worker$/.test(e.request.destination)) { s.pins[e.resultingClientId] = pin; savePins(s); }
  return pin || V;
}

self.addEventListener('install', e => { e.waitUntil(install()); });
self.addEventListener('activate', e => { e.waitUntil(activate()); });
self.addEventListener('message', e => {
  if (e.data === 'ct-skip') self.skipWaiting();
  if (e.data === 'ct-prune') { if (e.source) starting.delete(e.source.id); e.waitUntil(prune().then(mend).catch(() => {})); }
  if (e.data === 'ct-alone') e.waitUntil(alone(e));
});

let listed = null; // the paths of the SHELL files: only an install writes them
const inShell = path => (listed || (listed = new Set(SHELL.map(u => new URL(u, location.href).pathname)))).has(path);

// From the network, whole and under a limit; a copy kept under the same path beats an answer that shows the server is in trouble.
function fromNet(req, c, keep) {
  const p = new URL(req.url).pathname;
  return fetchWhole(req).then(r => {
    const bad = wrongKind(p, r);
    if (r.ok && keep && !bad) c.put(req, r.clone());
    // the server is in trouble (or refuses for now, or answers with a page instead): a copy kept here is better than its answer
    return r.status >= 500 || r.status === 429 || bad ? c.match(req, { ignoreSearch: true, ignoreVary: true }).then(k => k || r) : r;
  });
}
// data files and images outside SHELL: a kept copy at once, refreshed in the background
async function staleWhileRevalidate(req, c, keep) {
  const old = await c.match(req, { ignoreSearch: true, ignoreVary: true }), net = fromNet(req, c, keep);
  if (!old) return net;
  net.catch(() => {});
  return old;
}

// The app's own files: the page's version has them; what it does not hold comes from the network.
async function appFile(e) {
  const req = e.request, url = new URL(req.url), p = url.pathname, nav = req.mode === 'navigate';
  const name = await versionOf(e), c = await caches.open(name);
  const hit = await c.match(req, { ignoreSearch: nav, ignoreVary: true });
  // (a page on an older version is served all that its cache holds: the release after it may have dropped a file it still needs)
  if (hit && (nav || name !== V || inShell(p))) return hit;
  const code = nav || (/\.(js|html|css|json)$/.test(p) && !/\/data\//.test(p));
  const keep = !nav && !url.search && name === V && !inShell(p);
  const answer = () => {
    if (!code) return /\/data\/|\/lib\/|\.(png|svg|webp)$/.test(p) ? staleWhileRevalidate(req, c, keep) : fetch(req);
    return fromNet(req, c, keep).catch(async err => { const k = await c.match(req, { ignoreSearch: true, ignoreVary: true }); if (k) return k; throw err; });
  };
  // a file of the version that its cache should hold and does not (a query on a file is a question to the server, not a lost file)
  if (hit || (url.search && !nav) || (name === V && !inShell(p))) return answer();
  const r = await answer();
  if (r.ok) { const back = putBack(name, c, p, r.clone()).catch(() => {}); if (e.waitUntil) e.waitUntil(back); }
  return r;
}

// A module asked for under a release (?v=ct-vN): that release's file, byte for byte. The version's cache holds nothing else. What it does not
// hold (files lost, or a release this worker does not keep) comes from the server and is held against that release's list; a file of another
// release gets one line in front that tells the page (and stops the module), so two releases never run together unnoticed.
const askedFor = url => { const v = url.searchParams.get('v'); return v && /^ct-v\d+$/.test(v) && url.pathname.endsWith('.js') ? v : null; };
const MIXED = 'self.__ctMix&&self.__ctMix();';
async function listOfRelease(name, c) {
  const kept = c && await c.match(HASHES);
  if (kept) return kept.json();
  const r = await fetchWhole(new Request(LIST, { cache: 'no-cache' }));
  if (!r.ok) throw new Error(`shell.json: ${r.status}`);
  const j = await r.json();
  if (j.v !== name) return null; // (the server has moved on)
  if (c) await c.put(HASHES, new Response(JSON.stringify(j)));
  return j;
}
async function releaseFile(e, want) {
  // (by its address without the query: with ignoreSearch, Chromium walks the whole cache for every module, 100 ms on a start)
  const req = e.request, hit = await caches.match(req.url.split('?')[0], { cacheName: want, ignoreVary: true }).catch(() => undefined); // (no such cache)
  if (hit) return hit;
  const c = (await caches.has(want)) ? await caches.open(want) : null;
  const r = await fetchWhole(req);
  if (!r.ok || wrongKind(new URL(req.url).pathname, r) || LENIENT) return r;
  const list = await listOfRelease(want, c), path = new URL(req.url).pathname;
  const entry = list && Object.keys(list.files).find(u => new URL(u, location.href).pathname === path);
  if (list && (!entry || await sha(r.clone()) === list.files[entry])) {
    if (entry && c) { const back = c.put(entry, r.clone()).catch(() => {}); if (e.waitUntil) e.waitUntil(back); }
    return r;
  }
  return new Response(MIXED + await r.text(), { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' } });
}

// The Firebase SDK: cache-first into SDK, whole and under a limit. Only a whole ok answer that is not a page is stored.
async function cacheFirstSdk(req) {
  const c = await caches.open(SDK);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetchWhole(req);
  if (r.ok && !wrongKind(req.url, r)) await c.put(req, r.clone()).catch(() => {});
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

// The Human opponent's nets (models/maia1/maia-<rating>.pb.gz, 1.3 MB each) and the board reader of "From a photo" (models/photo/squares-v<n>.bin): a file never
// changes under its name, so not precached, cached the first time one is asked for, cache-first, in models-ct (kept across versions).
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
  if (url.origin === location.origin && url.searchParams.has('ct-net')) return; // (index.html asks whether the server really answers)
  if (url.origin === location.origin) {
    const own = req.mode === 'navigate' ? /[?&](signin|noiso)\b/.test(url.search) : null;
    const p = url.pathname;
    const pick = () => /\/engine\/(?:sf19-lite-mt|stockfish-19-lite-single)\.(?:js|wasm)$/.test(p) ? cacheFirstLite(req) : /\/engine\//.test(p) ? fetch(req) : /\/data\/explorer\/s[0-9a-f]+\.json$/.test(p) ? cacheFirstExplorer(req) : /\/models\/(?:maia1\/.+\.pb\.gz|photo\/.+\.bin)$/.test(p) ? cacheFirstModels(req) : /\/lib\/cm-assets\/pieces\/|\/img\/boards\/|\/img\/(?:stickers|crests|mascot)\//.test(p) ? cacheFirstArt(req) : /\/sounds\/.+\.wav$/.test(p) ? cacheFirstSounds(req) : askedFor(url) && req.mode !== 'navigate' ? releaseFile(e, askedFor(url)) : appFile(e);
    e.respondWith((own !== null ? Promise.resolve(own) : clientNoIso(e)).then(no => isolate(pick(), no)));
    if (req.mode === 'navigate') { if (e.resultingClientId) starting.set(e.resultingClientId, Date.now()); e.waitUntil(prune().catch(() => {})); }
    return;
  }
  // Firebase's own traffic (sign-in, database) and Chess.com / Lichess always go to the network untouched
  if (url.origin !== location.origin) {
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(cacheFirstFonts(req)); return; }
    if (url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/')) e.respondWith(cacheFirstSdk(req));
    return;
  }
});
