// Fair play: the Chess.com status of his opponents' accounts. A game against an account Chess.com closed for fair-play violations keeps his
// mistakes (weak spots, drills, His threats, the review) but not its result (win/draw/loss counts, rating trends, the roast's results lines).
// Pure: no DOM, no store. app.js gives it fetch, the cache (S.meta.fp: name -> { s: status, t: ms }) and the clock.
// A status is asked in the background after the sync, one request every few seconds; an account that was open ('basic', 'premium') in a
// game of the last 30 days is asked again at most once a day; a closed one never again; offline fails silently.

export const UA = 'chess-trainer/1.0 (personal study app)';
export const GAP_MS = 4000;                 // at most one request every few seconds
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
// a game of his on Chess.com: its link is Chess.com's, or it has none (a pasted game, found by his Chess.com username); a game from another site is never asked about
export const onChessCom = g => !!g && (!g.url || /(^|[/.])chess\.com\//i.test(String(g.url)));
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

// One account: -> { s: status } ('missing' for a 404 or 410), or null when there is no answer to keep (offline, refused, rate-limited, unreadable).
export async function fetchStatus(name, { fetch: f = globalThis.fetch, headers = headersFor(), timeout = 20000 } = {}) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), timeout) : null;
  try {
    const opts = {}; if (headers) opts.headers = headers; if (ac) opts.signal = ac.signal;
    const r = await f(playerUrl(name), opts);
    if (r.status === 404 || r.status === 410) return { s: 'missing' };
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j.status === 'string' && j.status ? { s: j.status } : null;
  } catch (e) { return null; } finally { if (t) clearTimeout(t); }
}

// A pass over `names`: one request at a time, at least `gap` ms after the one before (state.last, kept across passes), each answer written in
// the cache with its time, then onResult(name, entry, prev). It stops at the first request with no answer (offline: tried again next pass)
// or when stop() says so. -> { asked, stopped: null | 'offline' | 'stop' }
export async function runPass(names, { cache, fetch, headers, gap = GAP_MS, state = { last: 0 }, now = () => Date.now(), wait = ms => new Promise(r => setTimeout(r, ms)), stop = () => false, onResult = null } = {}) {
  let asked = 0;
  for (const name of names) {
    if (stop()) return { asked, stopped: 'stop' };
    const d = state.last + gap - now(); if (d > 0) await wait(d);
    if (stop()) return { asked, stopped: 'stop' };
    state.last = now();
    const r = await fetchStatus(name, { fetch, headers });
    asked++;
    if (!r) return { asked, stopped: 'offline' };
    const k = nameKey(name), prev = cache[k] || null, e = { s: r.s, t: now() };
    cache[k] = e;
    if (onResult) onResult(k, e, prev);
  }
  return { asked, stopped: null };
}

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

// The words (Hebrew in js/i18n-he-fp.js). `date` is a short date ("Dec 17", the app's shortDate), so the Hebrew walker writes it the Hebrew way.
export const T = {
  badge: 'Opponent closed for cheating',
  closed: "Opponent's account closed",
  notCounted: 'This result is left out of your stats. Your own mistakes in it stay in your training.',
  told: (n, date) => (n === 1 ? `Your opponent in the game on ${date} was closed for cheating; that result no longer counts.`
    : `Your opponent in ${n} games, the last on ${date}, was closed for cheating; those results no longer count.`),
  close: 'Close',
  setting: 'Count games against closed cheaters',
  settingSub: 'Off: a game against an account Chess.com closed for cheating is left out of your results. Your own mistakes in it stay in your training. For this profile.',
};
// every sentence the screens can show (for the Hebrew test)
export const allSamples = () => [T.badge, T.closed, T.notCounted, T.told(1, 'Dec 17'), T.told(3, 'Dec 17'), T.close, T.setting, T.settingSub];
