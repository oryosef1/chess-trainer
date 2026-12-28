// Derived data kept across starts (the perf pass, docs/notes/2026-12-18-perf.md): the positions of his games (core.js fensOf) and the kept
// answers of js/memo.js, which every start otherwise works out again before Today can show (most of a warm start on a phone). They are pure:
// the same moves and the same code give the same answers. So they are kept in IndexedDB ('ct-derived') under a key made from the text of
// the code that computes them (CODE: lib/chess.js, the modules of the kept functions and of what they call, read from the browser's cache):
// any change to that code starts it empty, a release that changes none of it (only js/version.js V) keeps it. A game's positions are taken
// only when its moves are the ones they were made from. No progress is kept here: it is a cache, and a failure anywhere leaves the app
// working it all out as before.
// A page can run a mix of releases, and what it saved would outlast the next release. An installed app runs one version, from its service
// worker's cache (sw.js). A page with no worker (a first visit, a reload past it) reads the server, and the host lets the browser keep a file
// for 10 minutes, so just after a release a new js/version.js may sit beside an old module. So a page saves only when it was loaded SETTLE
// after this device first ran its V (every module has been asked for again since; kept in localStorage, and without it nothing is saved) and
// it was not served by another release's worker (the worker keeps an older cache for a tab still on it, and a newer one waiting has its own:
// neither of those saves). Also: nothing is taken or saved unless the text of js/version.js names the version this page runs; before the first
// save the server's js/version.js must name it too (the time rule does not see a newer release whose files reach the browser's cache while
// this older page starts); and a snapshot saved by a newer version is never taken by an older page.
import { memoDump, memoFill } from './memo.js';
import { V } from './version.js';

export const CODE = ['lib/chess.js', 'js/core.js', 'js/replay.js', 'js/see.js', 'js/conv.js', 'js/bc.js', 'js/trade.js', 'js/forcing.js', 'js/swap.js', 'js/punwin.js', 'js/facts.js', 'js/retry.js', 'js/memo.js', 'js/dcache.js'];
const VERSION = 'js/version.js';
const DB = 'ct-derived', STORE = 'kv', KEY = 'snap';
// FNV-1a over a string, as base 36, and its length (the key of the code)
export function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36) + ':' + s.length; }
// what a game's positions depend on, written out: its start and its moves (compared whole, so two games never share one by chance)
export const movesSig = g => (g.startFen || '') + '|' + (g.uci || []).join(' ') + '|' + (g.san || []).join(' ');

function idb() {
  return new Promise((ok, no) => {
    if (typeof indexedDB === 'undefined') { no(new Error('no IndexedDB')); return; }
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
const tx = (db, mode, f) => new Promise((ok, no) => { const t = db.transaction(STORE, mode), s = t.objectStore(STORE), q = f(s); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error); });

const versionIn = text => (/export const V = '([^']*)'/.exec(text) || [])[1];
const versionNo = v => +(/\d+$/.exec(v || '') || [0])[0]; // 'ct-v62' -> 62
const text = (url, cache) => fetch(url, { cache }).then(r => (r.ok ? r.text() : Promise.reject(new Error(url + ' ' + r.status))));

let codeKeyP = null;
// the key of the code as this page runs it (the modules' text as the page loaded it: from the version's cache, or the browser's). Rejects when its
// js/version.js is another version's than the one running: the other texts may then not be this page's code.
export function codeKey(base = '') {
  return codeKeyP ||= Promise.all([...CODE, VERSION].map(f => text(`${base}${f}?v=${V}`, 'force-cache'))).then(ts => {
    if (versionIn(ts.pop()) !== V) throw new Error('another version of the code');
    return hash(ts.join('\n\u0000\n'));
  });
}
let latestP = null;
// no newer release is out: the server's js/version.js names this page's version. The query takes the request past the version's cache (sw.js
// answers it from the network, and offline with the kept copy). Asked once, at the first save (in the background, never while the app starts);
// a failed request is asked again at the next save.
function latest(base = '') {
  return latestP ||= text(base + VERSION + '?latest', 'no-cache').then(t => versionIn(t) === V, e => { latestP = null; throw e; });
}

export const SETTLE = 15 * 60 * 1000;
const RUN = 'ct-dc-run';
// when this device first ran this V -> ms; a time ahead of the clock (it was set back) starts again from now
function firstRan() {
  try {
    const now = Date.now(); let r = JSON.parse(localStorage.getItem(RUN) || 'null');
    if (!r || r.v !== V || !(r.at <= now)) { r = { v: V, at: now }; localStorage.setItem(RUN, JSON.stringify(r)); }
    return r.at;
  } catch (e) { return Infinity; }
}
let ownP = null;
// No worker served this page, or this release's did and only V's code cache is there (no older one kept for another tab, no newer one
// waiting). Asked once, as the page starts (index.html registers a newer worker later).
function ownWorker() {
  return ownP ||= (async () => {
    if (!globalThis.navigator?.serviceWorker?.controller) return true;
    const code = (await caches.keys()).filter(k => /^ct-v\d+$/.test(k));
    return code.length === 1 && code[0] === V;
  })().catch(() => false);
}

// -> { fens: Map(gameId -> { sig, fens }) } after filling the memo caches, or null (nothing kept, another code, or no storage)
export async function dcLoad() {
  firstRan(); ownWorker(); // (noted as the page starts, for dcSave; not waited for)
  try {
    const [key, db] = await Promise.all([codeKey(), idb()]);
    const snap = await tx(db, 'readonly', s => s.get(KEY)); db.close();
    if (!snap || snap.key !== key || versionNo(snap.v) > versionNo(V)) return null;
    memoFill(snap.memo || {});
    return { fens: new Map((snap.fens || []).map(([id, sig, fens]) => [id, { sig, fens }])) };
  } catch (e) { return null; }
}
// keep the positions of these games (those worked out) and the memo caches -> true when saved
export async function dcSave(games) {
  try {
    if (!(firstRan() <= performance.timeOrigin - SETTLE) || !(await ownWorker())) return false;
    const key = await codeKey(), fens = [];
    if (!(await latest())) return false;
    for (const g of games) if (g && g._fens && g.id) fens.push([g.id, movesSig(g), g._fens]);
    const db = await idb();
    await tx(db, 'readwrite', s => s.put({ key, v: V, at: Date.now(), fens, memo: memoDump() }, KEY)); db.close();
    return true;
  } catch (e) { return false; }
}
