// Stockfish in a worker, with a one-at-a-time queue.
import { pickLines, fillLines, exactFirst } from './pv.js';
import { LIMIT } from './retry.js';
// Two engines: 'lite' (2 MB, small evaluation net) and 'full' (100 MB, the strong net, downloaded once).
// Searches are node-limited; how many nodes each kind of search gets depends on this device's measured speed.
let worker = null, listeners = [], ready = null, kindNow = null;
// With cross-origin isolation (added by the service worker) the engine can use several cores.
// If the app died while the engine was starting (a phone out of memory closes the whole page), the next start
// uses the safe setup: one core and the small engine. The user can switch back in Settings.
const BOOT = 'engineBooting';
const lsRaw = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } };
// The marks made before 2026-12-25 are forgiven once: closing the app while the engine started made them too (now it does not: bootMark).
if (!lsRaw('engineMarks')) { lsSet('engineMarks', '2'); lsSet(BOOT, ''); lsSet('engineFail:full', ''); lsSet('engineNoMT', ''); lsSet('engineCrash', ''); }
if (lsRaw(BOOT)) { const b = lsRaw(BOOT); lsSet(BOOT, ''); lsSet('engineCrash', b + '@' + Date.now()); if (/full/.test(b)) lsSet('engineFail:full', String(Date.now())); if (/mt/.test(b)) lsSet('engineNoMT', '1'); }
// The note that an engine is starting stands only while the page is on screen: a page he leaves, closes or reloads has not crashed.
let booting = '';
const bootMark = v => { booting = v; lsSet(BOOT, typeof document !== 'undefined' && document.hidden ? '' : v); };
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => { if (booting) lsSet(BOOT, document.hidden ? '' : booting); });
  if (typeof addEventListener === 'function') { addEventListener('pagehide', () => { if (booting) lsSet(BOOT, ''); }); addEventListener('pageshow', () => { if (booting && !document.hidden) lsSet(BOOT, booting); }); }
}
export const crashed = () => !!lsRaw('engineCrash');
// What this page can run: threads when it is cross-origin isolated and SharedArrayBuffer works.
const MT = typeof self !== 'undefined' && !!self.crossOriginIsolated && typeof SharedArrayBuffer === 'function' && (navigator.hardwareConcurrency || 1) > 1 && !lsRaw('engineNoMT');
// a service worker controls this page: its isolation is what every later start has (the first visit has none yet)
const SW_ON = typeof navigator !== 'undefined' && !!(navigator.serviceWorker && navigator.serviceWorker.controller);
const FILES = { lite: { mt: 'engine/sf19-lite-mt.js', single: 'engine/stockfish-19-lite-single.js' }, full: { mt: 'engine/sf19-full-mt.js', single: 'engine/sf19-full.js' } };
// The full engine's build (100 MB) is decided once on a device and kept (engineFullBuild): the threaded one where the page is isolated, else
// the one-thread one where isolation never comes though a service worker runs (or he chose Full himself). The first visit (no service worker
// yet, so no isolation) would download the one-thread build that later starts replace: it runs the lite engine until the full one is
// downloaded by a start that can keep it. A start that cannot run the kept build (threaded, but not isolated now) runs lite too: never both.
function fullBuild() {
  const b = lsRaw('engineFullBuild');
  if (b === 'mt') return MT ? 'mt' : null;
  if (b === 'single') return 'single';
  return MT ? 'mt' : SW_ON || lsRaw('engineKind') === 'full' ? 'single' : null;
}
const buildOf = k => (k === 'full' ? fullBuild() || 'single' : MT ? 'mt' : 'single');
// leave a core or two for the page; phones get fewer threads to stay cool
const MAX_THREADS = Math.max(1, Math.min(((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 2) - (isPhoneUA() ? 3 : 2), isPhoneUA() ? 6 : 8));
const threadsOf = k => (buildOf(k) === 'mt' ? MAX_THREADS : 1);
// the threads of the engine this start runs
export const threads = () => threadsOf(kind());
function isPhoneUA() { return /Android|iPhone|iPad|Mobile/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || ''); }
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* no storage */ } } };

function send(c) { worker.postMessage(c); }
function waitFor(pred) {
  return new Promise(res => { const f = l => { if (pred(l)) { listeners = listeners.filter(x => x !== f); res(l); } }; listeners.push(f); });
}
export const isPhone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
// A phone or a tablet, as far as a 100 MB download goes. The browser's name is not enough: an iPad calls itself a Mac (no Mac has a touch screen),
// and an Android tablet asks for the computer's pages (its main pointer is still a finger; a laptop with a touch screen has a mouse or a pad).
export function handheld() {
  const n = navigator, touch = (n.maxTouchPoints || 0) > 1;
  return isPhone() || (touch && (/Macintosh/.test(n.userAgent || '') || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)));
}
// which engine this device should use: the user's choice, else full on a computer and lite on a phone or tablet, however much memory it has: the
// full engine's 100 MB never comes to one unasked (tools/engine_quality.mjs measures how the two differ at the app's budgets: docs/notes/2026-12-18-perf.md)
export function wanted() { const p = ls.get('engineKind'); return p === 'full' || p === 'lite' ? p : handheld() ? 'lite' : 'full'; }
export function choose(k) { ls.set('engineKind', k); ls.set('engineFail:full', ''); ls.set('engineNoMT', ''); ls.set('engineCrash', ''); if (kindNow && kindNow !== k) reset(new Error('Switching engine')); }
export const kind = () => kindNow || (ls.get('engineFail:full') ? 'lite' : wanted() === 'full' && !fullBuild() ? 'lite' : wanted());
// this start runs the lite engine only until the full one can be downloaded (the first visit): Settings says so
export const fullLater = () => wanted() === 'full' && !ls.get('engineFail:full') && !fullBuild() && !MT && !SW_ON;
export const fullFailed = () => !!ls.get('engineFail:full');
// progress of the one-time download: a function that gets (done, total)
let onProgress = null;
export function onDownload(f) { onProgress = f; }

// If the worker dies or stops answering (it can, on a phone short of memory), throw it away
// so the next search starts a fresh one instead of waiting forever.
let current = null, specNow = null;
// the engine that runs: its file, hash (MB) and threads, for checking from a distance (e2e/retry.mjs runs the same one beside it)
export const spec = () => specNow;
function reset(err) {
  try { worker && worker.terminate(); } catch (e) { /* already gone */ }
  worker = null; ready = null; listeners = []; kindNow = null;
  if (current) { const c = current; current = null; c(err || new Error('The engine stopped')); }
}
function terminate() { try { worker && worker.terminate(); } catch (e) { /* already gone */ } worker = null; listeners = []; kindNow = null; }
// Both engines are thrown away, whatever they are doing (starting, searching, stuck), so the next search starts fresh ones: the "Try again"
// of a screen whose engine is not running. A search that was waiting for them fails; the ones queued behind it go on.
let epoch = 0, bootAbort = null;
export function restart() {
  standOff();
  epoch++;
  const err = new Error('The engine was restarted');
  if (bootAbort) bootAbort(err);
  reset(err);
  if (qAbort) qAbort(err); else qKill();
}
// An engine that went silent is judged by what it says, never by how long a search takes: a slow phone keeps printing its lines. Counted
// in ticks of TICK ms, so a page whose timers were frozen or slowed is not taken for a silent engine, and a hidden page is not judged.
// Nothing at all for ASK ticks (3 s): asked isready; nothing for DEAD more (4 s): silent. It answers but no line of the search for STALL
// ticks (20 s; the longest gap measured in a search is 5.5 s, depth 29 on one thread of a computer, and a phone is slower): asked to stop, which a searching engine answers
// at once with its move; no move DEAD ticks later: silent. (Measured: all four builds answer `isready` during a search within 40 ms.)
const TICK = 500, ASK = 6, DEAD = 8, STALL = 40;
let said = 0, searched = 0; // the engine's messages: all of them; a search's lines and moves
const silent = () => Object.assign(new Error('The engine stopped answering'), { silent: true });
// the answer to a `go`. Fails (and the worker is thrown away) when the engine is silent, instead of waiting for ever; past `limit` ms it
// is asked to stop whatever it says, and 5 s later given up
function answer(done, limit) {
  return new Promise((resolve, reject) => {
    let t1 = null, t2 = null, tick = null, n = said, m = searched, mute = 0, still = 0, stopped = 0;
    const end = () => { clearTimeout(t1); clearTimeout(t2); clearInterval(tick); };
    const stop = () => { try { send('stop'); } catch (e) { /* gone */ } };
    current = err => { end(); reject(err); };
    t1 = setTimeout(stop, limit);
    t2 = setTimeout(() => reset(silent()), limit + 5000);
    tick = setInterval(() => {
      const hidden = typeof document !== 'undefined' && document.hidden;
      mute = hidden || said !== n ? 0 : mute + 1; n = said;
      still = hidden || searched !== m ? 0 : still + 1; m = searched;
      if (hidden) { stopped = 0; return; }
      if (mute >= ASK + DEAD || (stopped && ++stopped > DEAD + 1)) return reset(silent());
      if (mute === ASK) { try { send('isready'); } catch (e) { /* gone */ } }
      if (still >= STALL && !stopped) { stopped = 1; stop(); }
    }, TICK);
    done.then(l => { end(); current = null; resolve(l); });
  });
}
function boot(k) {
  return new Promise((resolve, reject) => {
    let up = false;
    const T = threadsOf(k);
    if (isPhoneUA()) bootMark(k + (T > 1 ? '-mt' : ''));
    try { worker = new Worker(FILES[k][buildOf(k)]); } catch (e) { bootMark(''); reject(e); return; }
    specNow = { file: FILES[k][buildOf(k)], hash: k === 'full' ? (T > 1 ? (isPhoneUA() ? 128 : 256) : 64) : 32, threads: T };
    // loaded: all its files arrived and it runs (the full engine says each part it got), or it answered. A start that fails before that is
    // the network's failure as far as anyone can tell, not the device's
    let loaded = false;
    if (k === 'full') bootAt = Date.now();
    worker.onmessage = e => { const l = String(e.data); said++; if (l.startsWith('info') || l.startsWith('bestmove')) searched++; const m = /^info string download (\d+)\/(\d+)/.exec(l); if (m && onProgress) onProgress(+m[1], +m[2]); if (l === 'uciok' || (m && +m[1] >= +m[2])) loaded = true; for (const f of [...listeners]) f(l); };
    let t = null;
    const fail = err => { clearTimeout(t); bootAbort = null; bootMark(''); err.loaded = loaded; reject(err); };
    bootAbort = fail;
    // before it is up, start() handles a failure; after, a crash throws the worker away
    worker.onerror = e => { if (e.preventDefault) e.preventDefault(); const err = new Error(e.message || 'engine error'); if (up) { bootMark(''); reset(err); } else fail(err); };
    // the full engine may have to download first: give it time
    t = setTimeout(() => fail(new Error('Engine did not start')), k === 'full' ? 240000 : 20000);
    waitFor(l => l === 'uciok').then(async () => {
      if (T > 1) send('setoption name Threads value ' + T);
      send('setoption name Hash value ' + specNow.hash);
      const r = waitFor(l => l === 'readyok'); send('isready'); await r;
      if (k === 'full' && !lsRaw('engineFullBuild')) ls.set('engineFullBuild', buildOf(k)); // kept: this device's one full build
      clearTimeout(t); bootAbort = null; up = true; kindNow = k; bootMark(''); standOff(); resolve();
    });
    send('uci');
  });
}
// An engine that takes long to start is said: f(true) once a screen has waited SLOW_MS for one, f(false) when it is up, gave up or is no longer wanted
const SLOW_MS = 9000;
let onSlowF = null, slow = false, asked = -1; // asked: the screen (gen) that called start() itself
export function onSlow(f) { onSlowF = f; }
const saySlow = on => { if (on !== slow) { slow = on; if (onSlowF) onSlowF(on); } };
const screenWaits = () => asked === gen || fgQ.some(j => j.gen === gen || j.keep) || !!(running && !running.bg && (running.gen === gen || running.keep));
function watchSlow(p) {
  const t0 = Date.now(), tick = setInterval(() => saySlow(Date.now() - t0 >= SLOW_MS && screenWaits()), 500);
  const end = () => { clearInterval(tick); saySlow(false); };
  p.then(end, end);
}
// background: started for background work, so nobody waits for it
export function start({ background = false } = {}) {
  if (!background) asked = gen;
  if (ready) return ready;
  if (!started) { started = true; setTimeout(() => { for (const f of bgWaiters.splice(0)) f(); kick(); }, 0); } // started (a screen): background work may use it now
  const k = kind(), e0 = epoch;
  const p = (async () => {
    try { await boot(k); }
    catch (err) {
      if (e0 !== epoch) throw err; // restart(): the worker is gone already, and a newer start may own `worker` now
      terminate();
      if (k !== 'full') throw err;
      // The strong engine didn't start: use the small one. It is noted as too much for this device only when it had loaded and then
      // crashed or hung (memory); a download that failed is tried again at the next start.
      if (err.loaded) ls.set('engineFail:full', String(Date.now()));
      try { await boot('lite'); } catch (e2) { if (e0 === epoch) terminate(); throw e2; }
    }
  })();
  ready = p;
  p.catch(() => { if (ready === p) ready = null; });
  watchSlow(p);
  return p;
}

// how fast this engine is on this device (nodes per second), measured once and kept
const CAL_FEN = 'r2q1rk1/1b1nbppp/p2ppn2/1p6/3NPP2/2N1B3/PPPQB1PP/R4RK1 w - - 0 12';
const spKey = k => 'enps2:' + k + (threadsOf(k) > 1 ? '-t' + threadsOf(k) : '');
export const speed = (k = kind()) => +(ls.get(spKey(k)) || 0) || null;
async function calibrate() {
  const k = kindNow; if (!k || speed(k)) return;
  const t0 = performance.now();
  const done = waitFor(l => l.startsWith('bestmove'));
  const N = threadsOf(k) > 1 ? 800000 : 150000, LIMIT = 40000;
  send('setoption name MultiPV value 1'); send('position fen ' + CAL_FEN); send('go nodes ' + N);
  await answer(done, LIMIT);
  if (performance.now() - t0 >= LIMIT) return; // stopped early: not this device's speed
  const nps = Math.round(N / Math.max(0.05, (performance.now() - t0) / 1000));
  ls.set(spKey(k), String(nps));
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, Math.round(x)));
// Node budgets by job, aimed at a time per position on this device.
//  first: the first pass over a whole game; quick: one short look (the extension of a short line, the analysis board, a repair); deep: the
//  re-check of a key moment; play: an opponent's reply
// The first pass stops growing with the device's speed here: from this many nodes a position the review asks about the same moments, and twice
// as many change it no further (measured, docs/notes/2026-12-26-first-pass.md). A person who pasted a game waits for this pass first.
export const FIRST_CAP = 500000;
export function budget(job) {
  const k = kind(), nps = speed(k) || (k === 'full' ? 150000 : 300000);
  // every position of a game, his and his opponent's alike (3 lines for his, 1 for the opponent's)
  if (job === 'first') return clamp(nps * 0.35, 80000, FIRST_CAP);
  if (job === 'quick') return clamp(nps * 0.35, 80000, 2500000);
  if (job === 'deep') return clamp(nps * (isPhone() ? 4 : 7), 700000, 30000000);
  // a second, closer look at a move the quick check didn't like: about 1.5 s per position on a phone, 2.5 s on a PC
  if (job === 'recheck') return clamp(nps * (isPhone() ? 1.5 : 2.5), 400000, 8000000);
  return clamp(nps * 0.3, 60000, 500000);
}
// The review's Retry: his move and the best one in one search (multipv 2, searchmoves), to this depth within movetime ms, and again to
// `floor` if that came back shallower. Measured with tools/retry_depth.mjs on 24 positions of the player's own mistakes (the private backup), one thread,
// fresh hash, on a loaded Mac (2026-12-18): the full engine finishes depth 14 in 160 ms median / 584 ms p90, depth 16 in 515 / 1339 ms;
// the lite engine depth 12 in 38 / 89 ms, depth 14 in 103 / 212 ms, depth 16 in 349 / 737 ms. So: full 16 (floor 14), lite 14 (floor 12),
// within 1.5 s; a recent phone (full, several threads) is faster than that one thread. Since 2026-12-24 lite searches to 16 too (floor 14):
// at 14 it took many good moves for wrong (the numbers: js/retry.js MARGIN). A slow phone that does not reach 16 in time is graded at 14+.
// total: every search of one grading ends this long after the engine is up (js/retry.js LIMIT); past it, "couldn't check".
export const retryDepth = () => ({ depth: 16, floor: 14, movetime: 1500, total: LIMIT });
export const label = () => (kind() === 'full' ? 'Stockfish 19 (full)' : 'Stockfish 19 lite') + (threads() > 1 ? `, ${threads()} cores` : '');

// Lines come back in White's point of view, like the stored analysis.
// Priority: a screen's search runs before any queued background search (`bg: true`); a background search that is running when a screen
// search arrives (or when the engine is held) is stopped and run again later from the start. Searches queued for a screen that is gone
// are skipped (they answer with no lines), so they don't slow the next screen; background searches ignore cancelAll.
let gen = 0, held = 0, running = null;
const fgQ = [], bgQ = [];
export function cancelAll() { gen++; dropGrades(); standOff(); }
// The search a grade of his move asks (js/retry.js gradeMove), one for each move graded. up(): an engine runs (its start is no part of the
// grade's time). restart(): after a failed check, the engines afresh, unless background work has one. dropGrades() ends the grades under way
// (he asked to be shown the move, or left the screen): their searches answer { gone: true }. stub: a stand-in for search() (?dev).
let grades = 0;
export function dropGrades() { grades++; cancelOwner('grade'); }
export function grading(stub = null) {
  const born = grades, gone = () => born !== grades, GONE = () => ({ b: null, l: [], gone: true });
  const ask = async (fen, o) => {
    if (gone()) return GONE();
    try { const r = await (stub ? stub(fen, o) : search(fen, { ...o, owner: 'grade' })); return gone() ? GONE() : r; }
    catch (e) { if (gone()) return GONE(); throw e; }
  };
  ask.up = async () => { if (!stub) await start(); };
  ask.restart = () => { if (!stub && !running) restart(); };
  return ask;
}
// The searches of one owner only (the analysis board opened over a screen, when it closes): the queued ones answer with no lines at once,
// the running one is stopped and answers with no lines; everyone else's searches go on.
export function cancelOwner(owner) {
  if (!owner) return;
  if (lent && lent.owner === owner) standOff();
  for (const q of [fgQ, bgQ]) for (let i = q.length - 1; i >= 0; i--) if (q[i].owner === owner) { const [j] = q.splice(i, 1); j.resolve({ b: null, l: [] }); }
  if (running && running.owner === owner && !running.drop) { running.drop = true; if (running.sent) { try { send('stop'); } catch (e) { /* gone */ } } }
}
// A background search someone now waits for (drill D checks the next position ahead): it goes to the screen's queue, is kept when the screen
// changes, and is not stopped for other searches; a running one goes on.
export function promote(owner) {
  if (!owner) return;
  if (running && running.owner === owner) { running.bg = false; running.keep = true; }
  const i = bgQ.findIndex(j => j.owner === owner); if (i < 0) return;
  const [j] = bgQ.splice(i, 1); j.bg = false; j.keep = true; fgQ.push(j); stopBg(); kick();
}
// hold() keeps background searches out of the engine (a coach game, a timed drill); every hold() needs a release()
export function hold() { held++; stopBg(); }
// Background searches never start the engine at startup: they wait for allowBackground() (the app: once the first screen is up and the page
// is idle); then a full engine whose files are not in the browser's cache is downloaded for them only on a computer not saving data
// (mayFetchFull); a phone waits for a screen to start it (its 100 MB comes only when a screen needs the engine). Once the engine is up, or
// starting, background searches go as before.
let bgAllowed = false, fullHere = null;
const fullCached = () => fullHere || (fullHere = (async () => {
  const mt = buildOf('full') === 'mt';
  try { const c = await caches.open(mt ? 'sf19-full-mt-v1' : 'sf19-full-v1'); return !!(await c.match(new URL(`engine/sf19-full${mt ? '-mt' : ''}-3.wasm`, location.href).href)); } catch (e) { return false; }
})());
let bgReady = false, started = false; // started: the engine was started in this page (a restart after a crash keeps background work going)
const bgWaiters = [];
async function checkBg() {
  if (bgReady || !bgAllowed) return;
  if (kind() === 'full' && !(await fullCached()) && !mayFetchFull()) return;
  bgReady = true; for (const f of bgWaiters.splice(0)) f(); kick();
}
export function allowBackground() { bgAllowed = true; checkBg(); }
// a computer that is not saving data may download the full engine for background work (a phone, or a connection on mobile data or with
// Save-Data, waits for a screen)
function mayFetchFull() {
  const c = typeof navigator !== 'undefined' && navigator.connection;
  return !handheld() && !(c && (c.saveData || c.type === 'cellular'));
}
// -> a promise that is done when background work may start the engine (or it is up)
export const backgroundReady = () => (bgReady || started ? Promise.resolve() : new Promise(r => bgWaiters.push(r)));
// the engine for background work: started once allowed (above)
export async function startBackground() { await backgroundReady(); return start({ background: true }); }
export function release() { held = Math.max(0, held - 1); kick(); }
export const holds = () => held;
// For checking from a distance: resumes counts the background searches that went on after a stop (it only grows); resumed: the last of
// them once answered ({ fen, nodes, multipv, runs, first: the nodes of its first run, spent: of all its runs, asked: the nodes the last run was
// given, firstDepth: the depth the first run reached, depth: of the answer }); progress: the running search's nodes so far (at: by its last
// info line; est: that and its speed since).
let resumes = 0;
const resumed = [];
export const waiting = () => ({ screen: fgQ.length, background: bgQ.length, running: running ? (running.bg ? 'background' : 'screen') : null,
  progress: running ? { bg: running.bg, fen: running.fen, nodes: running.nodes, resume: running.resume, at: running.spent + (running.at || 0),
    est: Math.round(running.spent + (running.at || 0) + (running.nps || 0) * (Date.now() - (running.atT || Date.now())) / 1000) } : null, resumes, resumed: resumed.slice() });
function stopBg() { if (running && running.bg && !running.preempt) { running.preempt = true; if (running.sent) { try { send('stop'); } catch (e) { /* gone */ } } } }
function kick() {
  if (running) return;
  const job = fgQ.shift() || (held || !(bgReady || started) ? null : bgQ.shift());
  if (!job) return;
  running = job;
  run(job).then(() => { running = null; kick(); });
}
// `full` (the stored analysis: analyseQuick, deepCheck): a first line that is only a bound is searched again, twice at most (exactFirst),
// and every line is made long enough to read (js/pv.js lineOk: 6+ plies, or it ends the game): a line still short is extended from
// where it ends by a one-line search (budget 'quick', at most the search's own nodes). Both are queued ahead of the others; when one of
// them fails, the search answers with what it had.
// only: [uci, ...] searches those moves alone (UCI searchmoves); depth (with movetime, its cap in ms) searches to that depth instead of a node
// count: the review's Retry grades his move and the best one in one search, both to the same depth.
// resume (a background search): stopped for a screen's search, it goes on later with the engine's hash and its lines so far instead of
// starting over (requeue); the review's deep check asks for it, so a Retry never sends it back to the start. Without it it starts over.
// how many searches screens asked for (not the background ones): the analysis board's Engine switch says it asks for none (e2e/anaopts.mjs)
let reqs = 0; export const requests = () => reqs;
export function search(fen, { nodes = 60000, multipv = 1, keep = false, bg = false, full = false, front = false, owner = null, only = null, depth = 0, movetime = 0, resume = false } = {}) {
  if (typeof fen !== 'string' || fen.split(' ').length < 4) return Promise.reject(new Error('No position to analyse'));
  if (!bg) reqs++;
  const p = new Promise((resolve, reject) => {
    const q = bg ? bgQ : fgQ, job = { fen, nodes, multipv, keep, bg, gen, resolve, reject, preempt: false, sent: false, owner, drop: false, only: Array.isArray(only) && only.length ? only : null, depth, movetime, resume: !!(bg && resume), spent: 0, runs: 0, prev: null };
    if (front) q.unshift(job); else q.push(job);
    if (!bg) stopBg();
    kick();
  });
  if (!full) return p;
  const ext = Math.min(nodes, budget('quick'));
  const again = () => search(fen, { nodes, multipv, keep, bg, front: true, resume, owner });
  const more = f => search(f, { nodes: ext, multipv: 1, keep, bg, front: true, resume, owner }).then(r => r.l[0] || null);
  return p.then(async r0 => {
    if (!r0.l.length) return r0;
    const r = await exactFirst(r0, again);
    try { return { ...r, l: await fillLines(fen, r.l, more) }; } catch (e) { return r; }
  });
}
// A background search stopped for a screen (or a hold) goes back to the front of its queue. With `resume` it goes on later: its deepest lines
// so far are kept (deeper()) and the engine's hash still holds its work, so a Retry never sends the review's deep check back to the start
// (2026-12-18, the Retry review). Without it, its half answer is thrown away and it starts over.
// The hash does not stand in for all the nodes searched before the stop: Stockfish deepens from depth 1 again and redoes some of them.
// Measured (lite, one thread, 30 positions, 1.5M nodes, stopped at 35-78 %), against the same search run once: giving only what was left
// (90 % of the first run counted) ended 0.7 ply shallower on average; giving all its nodes again, at most RESUME_TOTAL x in all, 0.3 ply.
// (One search with 15 % more or fewer nodes differs by about 0.5 ply on average, by up to 3 on one position.)
const RESUME_TOTAL = 1.25; // (a little under 1.3x: the engine runs past a node limit by some)
const requeue = (job, infos = null, nodesDone = 0) => {
  job.preempt = false; job.sent = false;
  if (!job.spent) { job.first = nodesDone; job.firstDepth = infoDepth(infos); }
  job.spent += nodesDone;
  if (job.resume && infos && infos.length) job.prev = deeper(job.prev, infos);
  (job.bg ? bgQ : fgQ).unshift(job);
};
// the depth of a run's info lines: its last exact first line
export const infoDepth = xs => { let m = -1; for (const s of xs || []) { const mm = / depth (\d+) /.exec(s); if (mm && !/ (lower|upper)bound /.test(s) && !/ multipv [2-9]/.test(s)) m = Math.max(m, +mm[1]); } return m; };
// the deeper of two runs' info lines
export function deeper(a, b) { return !a || !a.length ? b : !b || !b.length ? a : infoDepth(b) >= infoDepth(a) ? b : a; }
async function run(job) {
  const { fen, nodes, multipv } = job;
  let k = null; // the engine this run searches with
  try {
    if (job.drop || (!job.bg && job.gen !== gen && !job.keep)) return job.resolve({ b: null, l: [] });
    await start({ background: true }); // (a screen's job is seen waiting by itself: screenWaits)
    k = kindNow;
    // (the fresh engine after a silent one is the small one because the full one did not start: this search may be one side of a comparison
    // whose other side the full engine searched, so it is not repeated with another engine)
    if (job.retried && k !== job.retried) throw new Error('The engine stopped answering');
    if (job.preempt) return requeue(job);
    await calibrate();
    if (job.preempt) return requeue(job);
    if (job.drop) return job.resolve({ b: null, l: [] });
    const infos = []; // every info line with a PV, in order: pickLines chooses (a bound line's short PV is not kept)
    const f = l => { if (l.startsWith('info') && l.includes(' pv ') && l.includes(' score ')) { infos.push(l); const m = / nodes (\d+) /.exec(l), v = / nps (\d+) /.exec(l); if (m) { job.at = +m[1]; job.nps = v ? +v[1] : 0; job.atT = Date.now(); } } };
    listeners.push(f);
    const done = waitFor(l => l.startsWith('bestmove'));
    send('setoption name MultiPV value ' + multipv);
    const again = job.resume && job.spent > 0; // (a resumed background search: all its nodes, within RESUME_TOTAL; at least a fifth of them)
    const left = again ? Math.round(Math.max(nodes * 0.2, Math.min(nodes, nodes * RESUME_TOTAL - job.spent))) : nodes;
    if (again) resumes++;
    job.runs++; job.at = 0; job.nps = 0; job.atT = Date.now(); job.asked = left;
    send('position fen ' + fen); send((job.depth ? 'go depth ' + job.depth + (job.movetime ? ' movetime ' + job.movetime : '') : 'go nodes ' + left) + (job.only ? ' searchmoves ' + job.only.join(' ') : ''));
    job.sent = true;
    if (job.preempt || job.drop) send('stop');
    // a node-limited search takes seconds; long past its expected time, ask it to stop, then give up on the worker
    const limit = job.depth ? Math.max(40000, (job.movetime || 10000) * 3) : Math.max(40000, left / ((speed() || 100000) / 1000) * 4);
    let bm;
    try { bm = await answer(done, limit); } finally { listeners = listeners.filter(x => x !== f); }
    if (job.preempt) { const nm = / nodes (\d+) /.exec(infos[infos.length - 1] || ''); return requeue(job, infos, nm ? +nm[1] : 0); } // stopped for a screen (or a hold): it goes on later
    if (job.drop) return job.resolve({ b: null, l: [] }); // its owner is gone (cancelOwner)
    const use = job.prev ? deeper(job.prev, infos) : infos; // (a resumed search: the deeper of its runs)
    if (job.runs > 1 && job.resume) { resumed.push({ fen, nodes, multipv, runs: job.runs, first: job.first, spent: job.spent + (job.at || 0), asked: job.asked, firstDepth: job.firstDepth, depth: infoDepth(use) }); if (resumed.length > 10) resumed.shift(); }
    job.resolve({ b: use === infos ? bm.split(' ')[1] : (pickLines(use, fen, 1)[0] || {}).pv?.[0] || bm.split(' ')[1], l: pickLines(use, fen, multipv) });
  } catch (e) {
    // a silent engine was thrown away: the search is run once more, first, on a fresh one; silent again, whoever asked is told
    if (e.silent && !job.retried) { job.retried = k || kind(); job.preempt = job.sent = false; (job.bg ? bgQ : fgQ).unshift(job); return; }
    job.reject(e);
  }
}

/* ---------- a stand-in while the full engine starts: for what is only shown ---------- */
// The full engine takes a second or more to start, and its first download much longer. standIn answers with the small one (one thread,
// Hash 16 MB) for what a screen shows and then replaces (the analysis board's bar and lines). search() never answers with it, so no
// verdict, comparison or stored value holds a small engine's number beside a full one's. The small worker is made only when the full
// engine is not up LEND ms after its start, and ends as soon as an engine is up. A device that runs the small engine only never makes one.
const LEND = 1000, STAND_GO = 'go depth 16 movetime 1500';
let bootAt = 0, lent = null; // lent: the one position asked for: { owner, w, timer, done }
function standOff(res = null) {
  const h = lent; if (!h) return;
  lent = null; clearTimeout(h.timer);
  try { h.w && h.w.terminate(); } catch (e) { /* gone */ }
  h.done(res);
}
// -> { b, l } like search(), or null: the engine is up (or not a full one, or not starting), a newer position was asked, or nothing came
export function standIn(fen, { multipv = 3, owner = null } = {}) {
  standOff();
  if (!ready || kindNow || kind() !== 'full') return Promise.resolve(null);
  return new Promise(done => {
    const h = lent = { owner, w: null, timer: 0, done };
    h.timer = setTimeout(() => {
      const infos = [];
      try { h.w = new Worker(FILES.lite.single); } catch (e) { standOff(); return; }
      h.w.onerror = e => { if (e.preventDefault) e.preventDefault(); if (lent === h) standOff(); };
      h.w.onmessage = e => {
        if (lent !== h) return;
        const l = String(e.data);
        if (l === 'uciok') { for (const c of ['setoption name Hash value 16', 'setoption name MultiPV value ' + multipv, 'position fen ' + fen, STAND_GO]) h.w.postMessage(c); }
        else if (l.startsWith('info') && l.includes(' pv ') && l.includes(' score ')) infos.push(l);
        else if (l.startsWith('bestmove')) standOff({ b: l.split(' ')[1], l: pickLines(infos, fen, multipv) });
      };
      h.w.postMessage('uci');
    }, Math.max(0, bootAt + LEND - Date.now()));
  });
}
// what this device can do, for the settings screen and for checking from a distance
export function deviceInfo() {
  return { phone: isPhone(), cores: navigator.hardwareConcurrency || null, mem: navigator.deviceMemory || null, isolated: !!self.crossOriginIsolated,
    kind: kind(), threads: threads(), fullFailed: fullFailed(), npsLite: speed('lite'), npsFull: speed('full') };
}

/* ---------- the quick search of the labels (js/review.js QUICK_DEPTH, "a glance"): an engine of its own ---------- */
// One small worker of the lite single-thread build (Threads 1, Hash 16 MB), made when first needed and ended after QUICK_IDLE ms without work.
// Every search clears its hash first (ucinewgame) and goes to a fixed depth, so the same position gives the same move on every device and in
// tools/ (tools/quicklib.mjs runs the same build in node). The main engine, its queue and its hash are never touched.
const QFILE = 'engine/stockfish-19-lite-single.js', QUICK_IDLE = 30000, QUICK_LIMIT = 15000;
let qw = null, qLs = [], qUp = null, qChain = Promise.resolve(), qIdle = null, qAbort = null;
const qSend = c => qw.postMessage(c);
const qWait = pred => new Promise(res => { const f = l => { if (pred(l)) { qLs = qLs.filter(x => x !== f); res(l); } }; qLs.push(f); });
function qKill() { try { qw && qw.terminate(); } catch (e) { /* gone */ } qw = null; qLs = []; qUp = null; }
function qStart() {
  if (qUp) return qUp;
  return qUp = new Promise((resolve, reject) => {
    try { qw = new Worker(QFILE); } catch (e) { qUp = null; reject(e); return; }
    qw.onmessage = e => { const l = String(e.data); for (const f of [...qLs]) f(l); };
    let t = null;
    const fail = err => { clearTimeout(t); qAbort = null; qKill(); reject(err); };
    qAbort = fail;
    qw.onerror = e => { if (e.preventDefault) e.preventDefault(); fail(new Error(e.message || 'quick engine error')); };
    t = setTimeout(() => fail(new Error('The quick engine did not start')), 20000);
    qWait(l => l === 'uciok').then(async () => {
      qSend('setoption name Threads value 1'); qSend('setoption name Hash value 16');
      const r = qWait(l => l === 'readyok'); qSend('isready'); await r; clearTimeout(t); qAbort = null; resolve();
    });
    qSend('uci');
  });
}
// -> the move (uci) the quick search chooses in `fen` at `depth`; rejects when the engine fails or takes longer than QUICK_LIMIT ms (a
// depth-limited search: a fixed limit, not the node-based one of search()).
export function quickMove(fen, depth) {
  reqs++;
  const run = async () => {
    clearTimeout(qIdle);
    await qStart();
    let t = null;
    try {
      // (the limit covers the readyok too: a worker that dies there answers nothing, and the chain would wait for ever)
      const asked = (async () => {
        const ok = qWait(l => l === 'readyok'); qSend('ucinewgame'); qSend('isready'); await ok;
        const done = qWait(l => l.startsWith('bestmove'));
        qSend('position fen ' + fen); qSend('go depth ' + depth);
        return done;
      })();
      const bm = await Promise.race([asked, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('The quick search took too long')), QUICK_LIMIT); })]);
      const m = bm.split(' ')[1];
      if (!m || m === '(none)') throw new Error('No move from the quick search');
      return m;
    } catch (e) { qKill(); throw e; } // a stuck or broken worker is thrown away; the next search starts a fresh one
    finally { clearTimeout(t); clearTimeout(qIdle); qIdle = setTimeout(qKill, QUICK_IDLE); }
  };
  const p = qChain.then(run, run); qChain = p.catch(() => {});
  return p;
}
