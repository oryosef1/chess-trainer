// Games that arrive by themselves (docs/specs/2026-12-16-game-review.md, lane S): which months to fetch, which games are new, and the quick
// analysis pass that saves itself and resumes. Pure of the DOM and the store: app.js gives it what it needs.
import { Chess } from '../lib/chess.js';
import { fensOf } from './core.js';
import { ANAV } from './pv.js';

export const EVERY = 3 * 60 * 1000;  // while the app is open and in front: a fetch this often
export const BACK = 60 * 1000;       // when the app opens or comes back to the front: a fetch if this long has passed since this device last tried
export const RETRY_AT = [60000, 180000, 360000]; // after Check now (or an open soon after a game): asks again at 1, 3 and 6 minutes while the app is in front, then stops
export const RECENT_GAME = 15 * 60 * 1000;       // "soon after a game": the newest game here ended less than this long ago
export const SAVE_EVERY = 10;        // plies between saves of a game being analysed
export const due = (last, now = Date.now(), gap = BACK) => !last || now - last > gap || now < last;
// The line under Today's and Games' header (its keys are in js/i18n-he-sync.js): when this device last checked, and what went wrong.
export const SITE_NAME = { chesscom: 'Chess.com', lichess: 'Lichess', both: 'Chess.com and Lichess' };
export function checkedText(site, at, now = Date.now()) {
  if (!at) return 'Not checked yet';
  const min = Math.max(0, Math.floor((now - at) / 60000)), nm = SITE_NAME[site] || SITE_NAME.chesscom;
  if (min < 1) return `Checked ${nm} just now`;
  if (min === 1) return `Checked ${nm} a minute ago`;
  if (min < 60) return `Checked ${nm} ${min} min ago`;
  const h = Math.floor(min / 60);
  if (h === 1) return `Checked ${nm} an hour ago`;
  if (h < 48) return `Checked ${nm} ${h} h ago`;
  return `Checked ${nm} ${Math.floor(h / 24)} days ago`;
}
// What a failed check was: -> { site, kind: 'timeout' | 'offline' | 'status' | 'slow' | 'nouser' | 'page', code }
export function failInfo(site, e) {
  const c = e && e.code, m = /answered (\d+)/.exec((e && e.message) || '');
  const kind = (e && e.name === 'AbortError') || c === 'li-idle' ? 'timeout' : c === 'li-404' ? 'nouser' : c === 'li-429' ? 'slow' : c === 'web-page' ? 'page' : c === 'li-status' || m ? 'status' : 'offline';
  return { site, kind, code: c === 'li-status' ? e.status : m ? +m[1] : 0 };
}
export function failText(f) {
  const s = f.site;
  return f.kind === 'timeout' ? `${s} did not answer — tap to try again` : f.kind === 'status' ? `${s} answered ${f.code} — tap to try again`
    : f.kind === 'slow' ? `${s} asked the app to slow down — tap to try again` : f.kind === 'nouser' ? `${s} does not know your username — check it in Settings`
    : f.kind === 'page' ? `${s} did not send your games — tap to try again` : `Could not reach ${s} — tap to try again`;
}
const ym = d => `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
// this month, and last month too in a month's first 3 days
export const monthUrls = (user, now = new Date()) => (now.getDate() <= 3 ? [new Date(now.getFullYear(), now.getMonth() - 1, 15), now] : [now])
  .map(d => `https://api.chess.com/pub/player/${user}/games/${ym(d)}/pgn`);
// the two months before the ones monthUrls reads, the newer first (a first import that found nothing in those looks here)
export const olderUrls = (user, now = new Date(), count = 2) => Array.from({ length: count }, (_, i) => i + (now.getDate() <= 3 ? 2 : 1))
  .map(n => `https://api.chess.com/pub/player/${user}/games/${ym(new Date(now.getFullYear(), now.getMonth() - n, 15))}/pgn`);
export const splitPgn = text => String(text || '').replace(/\r/g, '').split(/\n(?=\[Event )/).map(s => s.trim()).filter(Boolean);

// The games in `text` that are not in `games` (the list) or `queue`: -> { fresh (oldest first), dups (already in the list), read, skipped }.
// The same game seen once without its link and once with it counts once.
export const gameKey = g => g.san.join(' ');
// One game under two ids (pasted, and from chess.com): the same moves, the same opponent, and end times under an hour apart (a pasted
// copy's end differs by minutes). A rematch that repeats every move hours or days later is another game. A seed game carries no opponent's
// name (the files are public), so when a side has none the game must say more: both end times, his colour and the opponent's rating.
export const SAME_GAME_S = 3600;
const sameGame = (a, b) => {
  if (!a.otb !== !b.otb) return false; // (a game entered by hand, js/otb.js, is never taken for one a site brought: it would hide that one's clock and rating)
  const near = a.end && b.end ? Math.abs(a.end - b.end) < SAME_GAME_S : null;
  if (a.opp && b.opp) return a.opp === b.opp && near !== false;
  return near === true && a.color === b.color && (!a.oppElo || !b.oppElo || a.oppElo === b.oppElo);
};
export const keyIndex = games => { const m = new Map(); for (const g of games) addKey(m, g); return m; };
export function addKey(idx, g) { const k = gameKey(g); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(g); }
export const findSame = (idx, g) => (idx.get(gameKey(g)) || []).find(x => sameGame(x, g)) || null;
// A game that lacks the opponent's name takes it from another copy of itself
export function giveName(to, from) {
  if (to.opp || !from.opp) return false;
  to.opp = from.opp; if (from.term) to.term = from.term;
  return true;
}
// The seed games that are not in `have` yet, by id or as the same game (a pasted game has its own id: the same game under two ids
// would show twice in the list).
export function seedFresh(seed, have) {
  const ids = new Set(have.map(g => g.id)), idx = keyIndex(have);
  return seed.filter(g => !ids.has(g.id) && !findSame(idx, g));
}
// The seed games that a queued game stands for (by id, or as the same game under another id): -> Map(seed game -> its queued copy). A game a
// device queued before the seed had it (an older version's seed ended on the 13th) leaves the queue when the seed loads (js/app.js loadSeed).
export function seedQueued(seed, queue) {
  const out = new Map(); if (!queue.length) return out;
  const ids = new Map(queue.map(g => [g.id, g])), idx = keyIndex(queue);
  for (const g of seed) { const q = ids.get(g.id) || findSame(idx, g); if (q) out.set(g, q); }
  return out;
}
// What a queued game carries of its own, kept when the seed's analysed game takes its place: every field the seed's game lacks, but the ones
// the import and the analysis make (the seed has its own analysis; `pending` is the queue's mark).
export const QUEUE_KEYS = ['pending', 'ev', 'deep', 'anav', 'thr', 'cls', 'clsv', 'lab', 'labv', 'labm', 'skf', 'skfv', 'qp', 'engine', 'nodes', 'v'];
export const queuedOwn = (q, g) => Object.fromEntries(Object.entries(q).filter(([k]) => !QUEUE_KEYS.includes(k) && !(k in g)));
export function pickNew(text, parse, games, queue = []) {
  const list = [];
  let read = 0, skipped = 0;
  for (const b of splitPgn(text)) {
    let g = null; try { g = parse(b); } catch (e) { /* unreadable */ }
    if (!g) { if (/\[Event /.test(b)) skipped++; continue; }
    read++; list.push(g);
  }
  return { ...pickFresh(list, games, queue), read, skipped };
}
// The same for games already read (a Lichess export, js/sites.js): -> { fresh (oldest first), dups (already in the list) }. One game is one game
// by its id (each site has its own: Chess.com's digits, Lichess's li-<id>, a pasted game's p<hash>) or as the same game (findSame). A game the
// parser knew by its id alone ({ id }) is matched by the id.
export function pickFresh(list, games, queue = []) {
  const byId = new Map([...games, ...queue].map(g => [g.id, g])), inList = new Set(games), fresh = [], dups = [];
  const seen = keyIndex([...games, ...queue]);
  for (const g of list) {
    if (!g) continue;
    const same = byId.get(g.id) || (g.san ? findSame(seen, g) : null);
    if (same) { if (inList.has(same)) dups.push(same); continue; }
    byId.set(g.id, g); if (g.san) addKey(seen, g); fresh.push(g); // (an id-only game has no moves to index; asked with empty lists, it still counts)
  }
  fresh.sort((a, b) => a.end - b.end);
  return { fresh, dups };
}

// ---- many games at once (a new profile's first import is hundreds of games): newest first, the deep check for the newest N, a time left ----
// Only the newest DEEP_AUTO games (of the list and the queue together) get the deep check of their key moments by themselves; an older game
// keeps its quick pass and is deep-checked when it is opened (js/app.js review: games analysed before the deeper check). Measured on a phone
// stand-in (tools/phone_cost.mjs): the deep check is about 2/3 of a game's time.
export const DEEP_AUTO = 30;
export function deepAuto(g, games, queue, n = DEEP_AUTO) {
  let k = 0;
  for (const list of [games, queue]) for (const x of list) if (x !== g && !x.coach && x.id !== g.id && x.end > g.end && ++k >= n) return false; // (a game against the coach takes no game's place)
  return true;
}
// Many games waiting (a new profile, weeks away): the newest QUICK_FIRST of those that get the deep check get their quick pass first and join the
// games, so Today and the reviews have something soon; their deep checks follow before any older game (js/app.js pumpQueue). The games end the same.
// `queue` is newest first; `hand` (a game he brought alone and waits for) goes its own way. -> the ids, or null when not that many wait
export const QUICK_FIRST = 10;
export const quickBatch = (queue, games, hand = null, n = QUICK_FIRST) => { const real = queue.filter(g => !g.coach); return real.length > n ? new Set(real.slice(0, n).filter(g => g.id !== hand && deepAuto(g, games, queue)).map(g => g.id)) : null; };
// A long import: the newest FIRST_RUN games are checked first. The older ones are checked afterwards, at low priority: the threat searches go
// before each of them, and the checks over his games (lines, surprises) do not wait for them. Nothing is dropped: they stay in the queue.
export const FIRST_RUN = 50;
export const pastFirstRun = (g, games, queue) => !deepAuto(g, games, queue, FIRST_RUN);
// The threat searches of the newest QUICK_FIRST games go before any older game: `g` (next in the queue) is not one of them, and no deeper check of
// theirs still waits (`owed`: a game has no threat search before that).
export const threatsFirst = (g, games, queue, owed = []) => !owed.length && !deepAuto(g, games, queue, QUICK_FIRST);
// What of a long run is ready and what waits: -> { ready: games in that are as new as the newest one waiting, later: games waiting }, or null
// (nothing waits, or none is in yet: a game just played is waiting, say)
export function runState(games, all) {
  const queue = all.filter(g => !g.coach); // (games against the coach are no part of an import's "ready" and "more later")
  if (!queue.length) return null;
  const next = queue.reduce((a, g) => Math.max(a, g.end || 0), 0), ready = games.reduce((n, g) => n + ((g.end || 0) >= next ? 1 : 0), 0);
  return ready ? { ready, later: queue.length } : null;
}
// the queue newest first, the game being analysed (`cur`) stays where it is (first); stable
export function newestFirst(queue, cur = null, hand = null) { return queue.sort((a, b) => (b === cur) - (a === cur) || (b.id === hand) - (a.id === hand) || b.end - a.end); }
// A game's time (ms), by kind ('deep': quick pass and deep check; 'quick': the quick pass alone): the mean of the last 5 of this session; a kind
// not seen yet is guessed from the other (a quick-only game takes about 0.4 of a deep one), and none seen is null.
export const QUICK_SHARE = 0.4;
export function perGame(times, kind) {
  if (kind === 'check') { const d = perGame(times, 'deep'); return d == null ? null : d * (1 - QUICK_SHARE); } // (the deep check alone: quickBatch)
  const mean = a => (a && a.length ? a.slice(-5).reduce((x, y) => x + y, 0) / Math.min(5, a.length) : null);
  const m = mean(times && times[kind]);
  if (m != null) return m;
  const o = mean(times && times[kind === 'deep' ? 'quick' : 'deep']);
  return o == null ? null : kind === 'quick' ? o * QUICK_SHARE : o / QUICK_SHARE;
}
// The time left for the games waiting (`kinds`: 'deep' | 'quick' for each) and the one being analysed (`curKind`, `frac` of it done): ms, or null
export function etaMs(times, curKind, frac, kinds) {
  const c = perGame(times, curKind); if (c == null) return null;
  let t = c * (1 - Math.min(1, Math.max(0, frac)));
  for (const k of kinds) { const p = perGame(times, k); if (p == null) return null; t += p; }
  return t;
}
// The words of a time left (the keys of js/i18n-he-sync.js)
export function etaText(ms) {
  if (ms == null || !isFinite(ms)) return '';
  const min = ms / 60000;
  if (min < 0.75) return 'less than a minute left';
  if (min < 1.5) return 'about a minute left';
  if (min < 90) return `about ${min < 10 ? Math.round(min) : Math.round(min / 5) * 5} min left`;
  return `about ${Math.round(min / 30) / 2} h left`;
}

// The first, quick pass over a game: one search per position, from where `g.ev` ends (a game saved at ply 20 goes on at 20).
// Every position gets the same budget ('first'), his and his opponent's, so both sides' moves are judged from lines of the same kind;
// his positions get 3 lines, his opponent's 1. Lines are made long enough to read (`full`, js/pv.js). A game started here is stamped
// with ANAV; a game resumed from an older pass keeps what it had (the repair in app.js looks at it).
// deps: search(fen, opts), budget(job), save(g) (every SAVE_EVERY plies and at the end), progress(done, total), stale() -> true to stop.
// -> true when every position has its evaluation, false when stopped.
export async function analyseQuick(g, { search, budget, save, progress, stale }) {
  const fens = fensOf(g), total = fens.length;
  if (!g.ev.length) g.anav = ANAV;
  while (g.ev.length < total) {
    if (stale && stale()) return false;
    const i = g.ev.length, c = new Chess(fens[i]);
    if (c.isGameOver()) g.ev.push(null);
    else {
      const mine = c.turn() === g.color;
      const r = await search(fens[i], { nodes: budget('first'), multipv: mine ? 3 : 1, bg: true, full: true });
      if (stale && stale()) return false;
      g.ev.push(r);
    }
    if (progress) progress(g.ev.length, total);
    if (save && g.ev.length % SAVE_EVERY === 0) save(g);
  }
  if (save) save(g);
  return true;
}

// Work through `items` in small slices when the page is idle (at most `size` items and about `ms` milliseconds per slice), so a start does
// not wait for it. Returns at once. `schedule(fn)` is for tests.
const idle = f => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 500 }) : setTimeout(f, 25));
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export function relabelInChunks(items, each, { size = 10, ms = 12, schedule = idle, onDone = null } = {}) {
  let i = 0;
  const slice = () => {
    const t0 = clock(); let n = 0;
    while (i < items.length && n < size && (n === 0 || clock() - t0 < ms)) { try { each(items[i]); } catch (e) { /* one bad game must not stop the rest */ } i++; n++; }
    if (i < items.length) schedule(slice); else if (onDone) onDone();
  };
  if (items.length) schedule(slice); else if (onDone) schedule(onDone);
}

// Can a stored game be played through from where it starts? One saved from a set-up position (an arena's) before the import left those out cannot:
// its analysis failed at the first move every time, and every older game waited behind it. It stays stored and is
// passed over when its turn comes (pumpQueue in app.js, the cloud's run).
export function playable(g) {
  try { fensOf(g); return true; } catch (e) { return false; }
}
// What a load of the stored games means for the queue: -> { queue, finished }.
// `finished` are the stored games with their analysis done (not on `byId` yet is the caller's check). The queue is the one in memory plus the
// stored pending games, by id: a game already in it keeps its in-memory copy (it is further along than the stored one); the game being analysed
// (`cur`) is never dropped; a game stored as finished, or already in `byId`, leaves the queue.
export function splitSaved(docs, { queue = [], cur = null, byId = {} } = {}) {
  const done = new Set(docs.filter(g => !g.pending).map(g => g.id)), out = [], seen = new Set();
  const keep = g => { if (g && !seen.has(g.id)) { seen.add(g.id); out.push(g); } };
  for (const q of queue) if (q === cur || (!done.has(q.id) && !byId[q.id])) keep(q);
  for (const g of docs) if (g.pending && !done.has(g.id) && !byId[g.id]) keep(g);
  return { queue: out, finished: docs.filter(g => !g.pending) };
}
// the games of the export: his imported games that are done
export const exportable = (games, imported) => games.filter(g => imported.has(g.id) && !g.pending);

// Save a game being analysed unless it is done: on `byId` here, or stored as finished by another device or the cloud job (then it goes in `skip`,
// id -> stored doc, and the caller stops analysing it). The check and the write are one step, `putPending(coll, id, doc)` (store.putPending: a
// transaction online; offline the checkpoint stays on this device until it can be written the same way), so a finished document is never replaced.
// deps: putPending -> { finished } | { saved } | { deferred }; byId; skip (a Map).
export async function savePendingGame(g, { putPending, byId, skip }) {
  if (byId[g.id] || skip.has(g.id)) return false;
  const r = await putPending('games', g.id, { ...g, pending: true });
  if (r && r.finished) { skip.set(g.id, r.finished); return false; }
  return true;
}
