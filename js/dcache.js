// Derived data kept across starts (the perf pass, docs/notes/2026-12-18-perf.md): the positions of his games (core.js fensOf) and the kept
// answers of js/memo.js, which every start otherwise works out again before Today can show (most of a warm start on a phone). They are pure:
// the same moves and the same code give the same answers. So they are kept in IndexedDB ('ct-derived') under a key made from the text of
// the code that computes them (CODE: lib/chess.js and the modules of the kept functions, read from the browser's cache): any change to that
// code starts it empty. A game's positions are taken only when its moves are the ones they were made from. No progress is kept here: it
// is a cache, and a failure anywhere leaves the app working it all out as before.
import { memoDump, memoFill } from './memo.js';
import { V } from './version.js';

export const CODE = ['js/version.js', 'lib/chess.js', 'js/core.js', 'js/see.js', 'js/conv.js', 'js/bc.js', 'js/trade.js', 'js/forcing.js', 'js/swap.js', 'js/memo.js', 'js/dcache.js'];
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

let codeKeyP = null;
// the key of the code as this page runs it (the modules' text from the HTTP cache: the bytes the page loaded)
export function codeKey(base = '') {
  return codeKeyP ||= Promise.all(CODE.map(f => fetch(base + f, { cache: 'force-cache' }).then(r => (r.ok ? r.text() : Promise.reject(new Error(f + ' ' + r.status))))))
    .then(ts => V + ':' + hash(ts.join('\n\u0000\n'))); // the running code's version (js/version.js), then the text: an older page's key never matches a newer one
}

// -> { fens: Map(gameId -> { sig, fens }) } after filling the memo caches, or null (nothing kept, another code, or no storage)
export async function dcLoad() {
  try {
    const [key, db] = await Promise.all([codeKey(), idb()]);
    const snap = await tx(db, 'readonly', s => s.get(KEY)); db.close();
    if (!snap || snap.key !== key) return null;
    memoFill(snap.memo || {});
    return { fens: new Map((snap.fens || []).map(([id, sig, fens]) => [id, { sig, fens }])) };
  } catch (e) { return null; }
}
// keep the positions of these games (those worked out) and the memo caches -> true when saved
export async function dcSave(games) {
  try {
    const key = await codeKey(), fens = [];
    for (const g of games) if (g && g._fens && g.id) fens.push([g.id, movesSig(g), g._fens]);
    const db = await idb();
    await tx(db, 'readwrite', s => s.put({ key, at: Date.now(), fens, memo: memoDump() }, KEY)); db.close();
    return true;
  } catch (e) { return false; }
}
