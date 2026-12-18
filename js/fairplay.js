// Fair play: the Chess.com status of his opponents' accounts. A game against an account Chess.com closed for fair-play violations keeps his
// mistakes (weak spots, drills, His threats, the review) but not its result (win/draw/loss counts, rating trends, the roast's results lines).
// Pure: no DOM, no store. app.js gives it fetch, the cache (S.meta.fp: name -> { s: status, t: ms }) and the clock.
// A status is asked in the background after the sync, one request every few seconds; an account that was open ('basic', 'premium') in a
// game of the last 30 days is asked again at most once a day; a closed one never again; offline fails silently.

export const UA = 'chess-trainer/1.0 (personal study app)';
export const GAP_MS = 4000;                 // at most one request every few seconds
export const FIRST_CAP = 200;               // at most this many never-asked accounts a day (the first pass over his history takes a few days)
export const BACKOFF_MS = 60000, BACKOFF_MAX = 10 * 60000; // a refusal (429) or a server error: wait 1, 2, 4, 8, then 10 minutes
export const RECHECK_MS = 24 * 3600 * 1000; // an open account is asked again at most once a day ...
export const RECENT_DAYS = 30;              // ... and only while it was his opponent in the last 30 days
export const OPEN = ['basic', 'premium'];
const DAY = 86400000;

export const nameKey = n => String(n || '').trim().toLowerCase();
// a status as Chess.com writes it -> 'cheat' (closed for fair-play violations), 'closed' (any other closure: 'closed', 'closed:abuse', ...),
// 'open' (any other status: 'basic', 'premium', 'staff', a 404's 'missing'), or null (none)
export function kindOf(status) {
  const s = String(status || '').trim().toLowerCase();
  if (!s) return null;
  if (s === 'closed:fair_play_violations') return 'cheat';
  return s === 'closed' || s.startsWith('closed:') ? 'closed' : 'open';
}
export const entryOf = (cache, name) => (cache && cache[nameKey(name)]) || null;
// A game of his on Chess.com: one with a Chess.com marker, its Link (g.url), its ECOUrl (g.eco, a Chess.com header: Lichess writes ECO) or a Chess.com
// Site (g.site, set by the import). A game without one (a pasted game with no marker, say) is never asked about and never left out, nor is a
// Lichess game (site 'lichess', js/sites.js), whatever else it carries.
const CC = /(^|[/.\s])chess\.com\b/i;
export const onChessCom = g => !!g && g.site !== 'lichess' && (CC.test(String(g.url || '')) || !!g.eco || g.site === 'chess.com');
// a PGN's own marker, for the import: its Link, ECOUrl or Site names Chess.com
export const pgnOnChessCom = pgn => /\[(?:Link|ECOUrl|Site) "[^"]*chess\.com[^"]*"\]/i.test(String(pgn || ''));
export const statusOf = (cache, name) => kindOf((entryOf(cache, name) || {}).s);
export const isCheat = (cache, name) => statusOf(cache, name) === 'cheat';
// does this game's result stay out? Yes when his opponent was closed for fair-play violations, unless he counts those games (Settings)
export const voided = (g, cache, countThem = false) => !countThem && onChessCom(g) && isCheat(cache, g.opp);
// the games whose result counts
export const counted = (games, cache, countThem = false) => games.filter(g => !voided(g, cache, countThem));

// Win, draw and loss over the games whose result counts. score(g) -> 1, 0.5 or 0; out(g) -> true for a game left out.
// -> { n, w, d, l, pts, pct (0-100, null with no game), out (how many were left out) }
export function tally(games, score, out = () => false) {
  let n = 0, w = 0, d = 0, l = 0, pts = 0, left = 0;
  for (const g of games) {
    if (out(g)) { left++; continue; }
    const s = score(g); n++; pts += s;
    if (s === 1) w++; else if (s === 0) l++; else d++;
  }
  return { n, w, d, l, pts, pct: n ? Math.round(pts / n * 100) : null, out: left };
}

// The accounts to ask now, the opponent of his newest game first: one never asked, or one that was open in a game of the last 30 days and was
// asked a day ago or more. A closed account is never asked again; any other answer (staff, mod, a 404) is asked once.
export function toCheck(games, cache = {}, now = Date.now()) {
  const order = games.slice().sort((a, b) => b.end - a.end), seen = new Set(), out = [];
  for (const g of order) {
    if (!onChessCom(g)) continue;
    const k = nameKey(g.opp); if (!k || seen.has(k)) continue;
    seen.add(k); // (his newest game against this account decides: the list is newest first)
    const e = cache[k];
    if (!e) { out.push(k); continue; }
    const recent = now - g.end * 1000 < RECENT_DAYS * DAY, age = now - (e.t || 0);
    if (recent && OPEN.includes(e.s) && (age >= RECHECK_MS || age < 0)) out.push(k);
  }
  return out;
}

// The headers of a request: none in a browser (it sends its own User-Agent, and User-Agent is a header a page may not set: a custom one would
// be dropped or turn the request into a preflighted one), the plain one elsewhere (node tools). Never a browser's User-Agent made up.
export const headersFor = (inBrowser = typeof window !== 'undefined') => (inBrowser ? null : { 'User-Agent': UA });
export const playerUrl = name => `https://api.chess.com/pub/player/${encodeURIComponent(nameKey(name))}`;

// One account: -> { s: status } ('missing' for a 404 or 410), { busy: http status } for a 429 or a server error (back off), or null when there is no
// answer to keep (offline, another refusal, unreadable).
export async function fetchStatus(name, { fetch: f = globalThis.fetch, headers = headersFor(), timeout = 20000 } = {}) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), timeout) : null;
  try {
    const opts = {}; if (headers) opts.headers = headers; if (ac) opts.signal = ac.signal;
    const r = await f(playerUrl(name), opts);
    if (r.status === 404 || r.status === 410) return { s: 'missing' };
    if (r.status === 429 || r.status >= 500) return { busy: r.status };
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.status === 'string' && j.status ? { s: j.status } : null;
  } catch (e) { return null; } finally { if (t) clearTimeout(t); }
}

// A pass over `names`: one request at a time, at least `gap` ms after the one before (state.last, kept across passes), each answer written in
// the cache with its time, then onResult(name, entry, prev); onAsk(name, first) before each request. It stops at the first request with no
// answer (offline: tried again next pass; busy, a 429 or a server error: the caller backs off) or when stop() says so.
// -> { asked, stopped: null | 'offline' | 'busy' | 'stop', status? }
export async function runPass(names, { cache, fetch, headers, gap = GAP_MS, state = { last: 0 }, now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), stop = () => false, onResult = null, onAsk = null } = {}) {
  let asked = 0;
  for (const name of names) {
    if (stop()) return { asked, stopped: 'stop' };
    const d = state.last + gap - now(); if (d > 0) await wait(d);
    if (stop()) return { asked, stopped: 'stop' };
    state.last = now();
    if (onAsk) onAsk(nameKey(name), !cache[nameKey(name)]);
    const r = await fetchStatus(name, { fetch, headers });
    asked++;
    if (!r) return { asked, stopped: 'offline' };
    if (r.busy) return { asked, stopped: 'busy', status: r.busy };
    const k = nameKey(name), prev = cache[k] || null, e = { s: r.s, t: now() };
    cache[k] = e;
    if (onResult) onResult(k, e, prev);
  }
  return { asked, stopped: null };
}

// The accounts of a pass under the day's cap: never-asked ones only while `left` (of FIRST_CAP) lasts; rechecks are not capped
export function capFirst(names, cache = {}, left = FIRST_CAP) {
  let n = 0;
  return names.filter(k => !!cache[nameKey(k)] || n++ < left);
}
// the wait after the k-th refusal in a row (k = 1, 2, ...): 1, 2, 4, 8 minutes, then 10
export const backoffMs = (k, base = BACKOFF_MS) => Math.min(BACKOFF_MAX, base * 2 ** Math.max(0, k - 1));

// games by opponent: -> [{ name, games (newest first) }], the newest game first
export function byOpponent(games) {
  const by = new Map();
  for (const g of games) { const k = nameKey(g.opp); if (!by.has(k)) by.set(k, { name: g.opp, games: [] }); by.get(k).games.push(g); }
  const out = [...by.values()];
  for (const x of out) x.games.sort((a, b) => b.end - a.end);
  return out.sort((a, b) => b.games[0].end - a.games[0].end);
}
// The games left out that he has not been told about (seen: game id -> when he was told), by opponent
export const untold = (games, cache, seen = {}, countThem = false) => byOpponent(games.filter(g => voided(g, cache, countThem) && !(seen && seen[g.id])));
// The line on Today: the games left out that he was told about in the last `days` days, or not yet, by opponent
export const todayList = (games, cache, seen = {}, { now = Date.now(), days = 7, countThem = false } = {}) =>
  byOpponent(games.filter(g => voided(g, cache, countThem) && (!(seen && seen[g.id]) || (now - seen[g.id] >= 0 && now - seen[g.id] < days * DAY))));
// The row on Today (one compact line, S.meta.fpRow: game id -> the days it was shown on, or 'x' once he dismissed it). A game stays in the row
// until he dismisses it or it was shown on two days (the second day included); a game closed later brings the row back for itself.
export const rowPending = (v, today) => v !== 'x' && (!Array.isArray(v) || v.length < 2 || v.includes(today));
export const rowList = (games, cache, seen, row = {}, today, opts = {}) =>
  byOpponent(todayList(games, cache, seen, opts).flatMap(x => x.games).filter(g => rowPending(row && row[g.id], today)));
// the row was shown today: its games remember the day. -> true when something changed
export function rowShown(row, list, today) {
  let ch = false;
  for (const x of list) for (const g of x.games) { const v = row[g.id]; if (v === 'x') continue; const a = Array.isArray(v) ? v : []; if (!a.includes(today)) { row[g.id] = [...a, today]; ch = true; } }
  return ch;
}
export function rowDismiss(row, list) { for (const x of list) for (const g of x.games) row[g.id] = 'x'; }

// The words (Hebrew in js/i18n-he-fp.js). `date` is a short date ("Dec 17", the app's shortDate), so the Hebrew walker writes it the Hebrew way.
export const T = {
  badge: 'Opponent closed for cheating',
  closed: "Opponent's account closed",
  notCounted: 'This result is left out of your stats. Your own mistakes in it stay in your training.',
  told: (n, date) => (n === 1 ? `Your opponent in the game on ${date} was closed for cheating; that result no longer counts.`
    : `Your opponent in ${n} games, the last on ${date}, was closed for cheating; those results no longer count.`),
  close: 'Close',
  rowOne: date => `Opponent closed for cheating on ${date}`,
  rowMany: n => `${n} opponents were closed for cheating`,
  rowDismiss: 'Dismiss',
  rowNote: 'Their games stay in your list, but those results no longer count.',
  setting: 'Count games against closed cheaters',
  settingSub: 'Off: a game against an account Chess.com closed for cheating is left out of your results. Your own mistakes in it stay in your training. For this profile.',
};
// every sentence the screens can show (for the Hebrew test)
export const allSamples = () => [T.badge, T.closed, T.notCounted, T.told(1, 'Dec 17'), T.told(3, 'Dec 17'), T.close, T.rowOne('Dec 17'), T.rowMany(2), T.rowDismiss, T.rowNote, T.setting, T.settingSub];
