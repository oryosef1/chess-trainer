// One truth about him (docs/specs/2026-12-19-one-truth.md): every number the screens show about the player, each label with one window and one
// definition, and the one name of each weak spot. Pure: no DOM, no store. The screens format what snapshot() returns and count nothing themselves.
// save = { games (newest first or any order), cls (id -> classifyGame), labels (id -> labelCounts), voided (Set of ids whose result is left out,
// js/fairplay.js), reviews (id -> { done }), imported (Set of ids), now (ms) }.
import { spotKey } from './core.js';
import { tally } from './fairplay.js';
import * as SK from './skills.js';

export const DAY = 864e5;
export const RECENT = 40; // "your last 40 games": the focus, the weak spots and the rating line

/* ---------- the windows ---------- */
const pad = n => String(n).padStart(2, '0');
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const midnight = (t, n = 0) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
// A calendar week, Sunday 00:00 to Saturday 23:59 local time (the roast and Past weeks; always named by its dates):
// { key: 'yyyy-mm-dd' of its Sunday, start, end (the next Sunday 00:00, exclusive), last (its Saturday 00:00) } in ms.
export function weekOf(t = Date.now()) {
  const d = new Date(t), s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  return { key: keyOf(s), start: s.getTime(), end: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7).getTime(), last: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6).getTime() };
}
const parseKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
// the calendar week `n` weeks after (negative: before) the week with this key
export const weekAt = (key, n = 0) => { const d = parseKey(key); d.setDate(d.getDate() + 7 * n); return weekOf(d); };
export const argOfKey = key => key.replace(/-/g, '');                       // '2026-12-06' -> '20261206' (the route roast-20261206)
export const keyOfArg = a => (/^\d{8}$/.test(a || '') ? `${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6)}` : null);
export const weekGames = (games, key) => { const w = weekAt(key); return games.filter(g => g.end * 1000 >= w.start && g.end * 1000 < w.end); };
// "This week" (back 0) is today and the 6 days before it, local days; "Last week" (back 1) the 7 days before those.
// -> { id, from, to (exclusive), last (the midnight of its last day) }
export function rollingWeek(now, back = 0) {
  const to = midnight(now, 1 - 7 * back), from = midnight(to, -7);
  return { id: back ? 'prev' : 'week', from, to, last: midnight(to, -1) };
}
export const inWin = (g, w) => g.end * 1000 >= w.from && g.end * 1000 < w.to;
// a date, "Dec 15" ("15 בדצמ׳" in Hebrew), and a window as its dates, "Dec 11–Dec 17": one format for every week the app names
export const dateText = (t, lang = 'en') => new Date(t).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short' });
export const rangeText = (from, last, lang = 'en') => `${dateText(from, lang)}–${dateText(last, lang)}`;

/* ---------- the counts ---------- */
// The one blunder number of a game: a Blunder, or a Miss that lost 20% or more (review.js labelCounts). "blunders a game", blunder-free games,
// the review summary and Past weeks all read it.
export const blundersOf = (g, labels) => ((labels && labels[g.id]) || {}).blunders || 0;
// The weak-spot kind of a costly move: classifyGame's events of 15% or more ('blunder'), not 'deep' (no drill), by the key of the Today list.
// These are "times", never called blunders.
export const FIX_KEY = e => { const k = spotKey(e); return k === 'miscount' || k === 'trade' ? 'miscount' : k === 'missed' ? (e.oppJustBlundered ? 'punish' : 'missed') : k; };
export const counted = e => e.sev === 'blunder' && e.kind !== 'deep';
export const kindOf = e => (counted(e) ? FIX_KEY(e) : null);
export function kindCounts(games, cls) {
  const out = {};
  for (const g of games) for (const e of (cls[g.id] || {}).events || []) { const k = kindOf(e); if (k) out[k] = (out[k] || 0) + 1; }
  return out;
}

/* ---------- the glossary: one name per idea (finding 15) ---------- */
// name: the one name on every screen (Me, Today, the villains, the report, the roast). you: what it is, one line. unit: what its drill counts.
export const KINDS = ['hung', 'ignored', 'miscount', 'tactic', 'missed', 'punish', 'slip', 'endgame'];
export const NAMES = {
  punish: { name: 'Unpunished mistakes', you: 'He made a mistake and you let it go', unit: ['position', 'positions'] },
  missed: { name: 'Missed wins', you: 'You miss a win of material', unit: ['position', 'positions'] },
  slip: { name: 'Won games that slipped', you: 'You let a winning position slip', unit: ['position', 'positions'] },
  tactic: { name: 'Walking into tactics', you: 'You walk into a fork, check or mating attack', unit: ['puzzle', 'puzzles'] },
  hung: { name: 'Hanging pieces', you: 'You leave a piece where it can be taken', unit: ['position', 'positions'] },
  ignored: { name: 'Ignored threats', you: "You don't see the threat on the board", unit: ['position', 'positions'] },
  miscount: { name: 'Miscounted trades', you: 'A capture or a trade costs you material or your edge', unit: ['position', 'positions'] },
  endgame: { name: 'Endgame errors', you: 'You go wrong in the endgame', unit: ['endgame', 'endgames'] },
  fast: { name: 'Moving too fast', you: 'You move fast where the position is sharp', unit: ['long line', 'long lines'] },
  clock: { name: 'Time trouble', you: 'You run short of time', unit: ['Puzzle Rush run', 'Puzzle Rush runs'] },
};
export const nameOf = key => (NAMES[key] ? NAMES[key].name : null);
// the name of an opening spot ("op:<tree>:<first two plies>"), from its moves: "Results after 1.e4 c5"
export const opName = k => `Results after ${k.split(' ').map((m, i) => (i % 2 ? m : `${i / 2 + 1}.${m}`)).join(' ')}`;
export const unitText = (key, n) => { const u = (NAMES[key] || {}).unit || ['position', 'positions']; return `${n} ${n === 1 ? u[0] : u[1]}`; };
// Today's Must chip of a weak spot: "Unpunished mistakes: 5 positions"
export const mustLabel = (key, n) => `${nameOf(key)}: ${unitText(key, n)}`;
// the focus (D4): its title wherever it is listed (Today, Me, the report) and where it comes from
export const FOCUS_TITLE = 'Your focus';
export const focusNote = n => `From your last ${n} games`;
// "Lv 8" and what Lv and Must mean: one place for Today's chip, Me and the Level page
export const lvText = lv => `Lv ${lv}`;
export const LV_NOTE = 'Lv is your level: XP from first-try solves, clean reviews and blunder-free games.';
export const MUST_NOTE = 'Must: a task from your focus.';

/* ---------- the rating (the site's, written in the game: the rating after it) ---------- */
const countsOf = (save, g) => !(save.voided && save.voided.has(g.id));
// A rating belongs to its site: Chess.com's and Lichess's are different scales, so each site is its own series. Every rating number (Me, This week's
// A -> B, the rating line, the skills' anchor) reads one: the main site's (`site`; save.site, app.js mainSite(): the profile's only site, or for a
// player on both the one he picked, by default the one with the most rated games in the last 90 days, kept so that one game never switches it).
// No site given: every game. A game is Lichess's by its site (js/sites.js), else Chess.com's.
export const siteOf = g => (g && g.site === 'lichess' ? 'lichess' : 'chesscom');
export const onSite = (games, site) => (site ? games.filter(g => siteOf(g) === site) : games);
// the default main site of a player on both: the site with the most rated games in the 90 days before `now` (a tie, or none: Chess.com)
export function mainSiteOf(games, now = Date.now()) {
  const n = { chesscom: 0, lichess: 0 };
  for (const g of games) if (g.myElo && !g.pending && now - g.end * 1000 <= 90 * DAY) n[siteOf(g)]++;
  return n.lichess > n.chesscom ? 'lichess' : 'chesscom';
}
// a site's rating now (the rating after its newest counted game; Me's small figure for the other site), or null
export const siteRating = (games, site, voided = null) => ratingAt(games, Infinity, voided, site);
// the rating after the newest counted game that ended before t (ms); null when there is none
export function ratingAt(games, t, voided = null, site = null) {
  games = onSite(games, site);
  let best = null;
  for (const g of games) if (g.myElo && g.end * 1000 < t && !(voided && voided.has(g.id)) && (!best || g.end > best.end)) best = g;
  return best ? best.myElo : null;
}
// "rating A → B" over [from, to): A = after the last counted game before the window (else after its first game), B = after its last game.
// -> { from, to, diff } (nulls when no counted game has a rating in the window)
export function ratingSpan(games, from, to, voided = null, site = null) {
  games = onSite(games, site);
  let first = null, last = null;
  for (const g of games) {
    if (!g.myElo || g.end * 1000 < from || g.end * 1000 >= to || (voided && voided.has(g.id))) continue;
    if (!first || g.end < first.end) first = g; if (!last || g.end > last.end) last = g;
  }
  if (!last) return { from: null, to: null, diff: null };
  const a = ratingAt(games, from, voided) ?? first.myElo, b = last.myElo;
  return { from: a, to: b, diff: b - a };
}
// your last 40 games: the line of their ratings (counted games, oldest first), "rating now" and "+N in your last 40 games" (the A → B rule)
export function ratingRecent(save, n = RECENT) {
  const all = onSite(save.games.filter(g => !g.otb), save.site).sort((a, b) => b.end - a.end), gs = all.slice(0, n); // (a game typed by hand has no rating)
  const pts = gs.filter(g => g.myElo && countsOf(save, g)).reverse();
  if (!pts.length) return { n: gs.length, elo: [], now: null, from: null, diff: null, lo: null, hi: null };
  const elo = pts.map(g => g.myElo), oldest = gs[gs.length - 1];
  const from = ratingAt(all, oldest.end * 1000, save.voided) ?? elo[0], now = elo[elo.length - 1];
  return { n: gs.length, elo, now, from, diff: now - from, lo: Math.min(...elo), hi: Math.max(...elo) };
}

/* ---------- a window's numbers ---------- */
// games (every game, cheaters included), score, wins, draws and losses0 (all losses; games whose result counts), blunders a game, blunder-free games,
// losses reviewed (imported losses), rating A → B
export function statsOf(save, gs, w) {
  const { cls, labels, reviews = {}, imported = new Set() } = save;
  const t = tally(gs, g => cls[g.id].score, g => !countsOf(save, g));
  const bl = gs.reduce((a, g) => a + blundersOf(g, labels), 0);
  const losses = gs.filter(g => countsOf(save, g) && cls[g.id].score === 0 && imported.has(g.id));
  return {
    n: gs.length, pct: t.pct, wins: t.w, draws: t.d, losses0: t.l, perGame: gs.length ? bl / gs.length : null, clean: gs.filter(g => !blundersOf(g, labels)).length,
    losses: losses.length, reviewed: losses.filter(g => reviews[g.id] && reviews[g.id].done).length,
    rating: w ? ratingSpan(save.games, w.from, w.to, save.voided, save.site) : { from: null, to: null, diff: null },
  };
}
export const weekStats = (save, w) => statsOf(save, save.games.filter(g => inWin(g, w)), w);
// "blunders a game" as every screen writes it (the roast's trend card rounds the same value to one decimal)
export const perGameText = v => (v == null ? '–' : v.toFixed(2));

/* ---------- the villains: each kind this week against usually ---------- */
export const VILLAIN_MIN = 5; // under this many games this week nothing is called better, worse or beaten: a week off is not progress
// -> [{ k, name, you, total, rec (this week), rate (a game this week), base (usually: a game before this week), trend, last, retired, games, few }],
// the worst rate first
export function villains(save) {
  const now = save.now ?? Date.now(), W = rollingWeek(now, 0), all = save.games, recent = all.filter(g => inWin(g, W)), older = all.length - recent.length, few = recent.length < VILLAIN_MIN;
  const by = Object.fromEntries(KINDS.map(k => [k, { total: 0, rec: 0, last: 0 }]));
  for (const g of all) {
    const now7 = inWin(g, W);
    for (const e of (save.cls[g.id] || {}).events || []) { const k = kindOf(e); if (!k || !by[k]) continue; const x = by[k]; x.total++; if (now7) x.rec++; x.last = Math.max(x.last, g.end * 1000); }
  }
  return KINDS.map(k => {
    const { total, rec, last } = by[k];
    const base = older > 0 ? (total - rec) / older : all.length ? total / all.length : 0, rate = recent.length ? rec / recent.length : 0;
    const trend = few ? 'steady' : base === 0 ? (rate > 0 ? 'worse' : 'steady') : rate > base * 1.15 ? 'worse' : rate < base * 0.85 ? 'better' : 'steady';
    return { k, name: NAMES[k].name, you: NAMES[k].you, total, rec, base, rate, trend, last, retired: !few && total > 0 && last < W.from, games: recent.length, few };
  }).sort((a, b) => b.rate - a.rate || b.total - a.total);
}

/* ---------- Past weeks: calendar weeks, named by their dates (the roast's cover and trend read the same rows) ---------- */
// -> [{ key, start, end, last, n, wins, bl, perGame, blPerGame }] newest first, the last `max` weeks with analysed games
export function calWeeks(save, max = 8) {
  const by = new Map();
  for (const g of save.games) {
    if (!g.ev || g.pending || !save.cls[g.id]) continue;
    const W = weekOf(g.end * 1000), x = by.get(W.key) || { key: W.key, start: W.start, end: W.end, last: W.last, n: 0, wins: 0, bl: 0 };
    x.n++; if (save.cls[g.id].score === 1 && countsOf(save, g)) x.wins++; x.bl += blundersOf(g, save.labels); by.set(W.key, x);
  }
  return [...by.values()].sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, max).map(x => ({ ...x, perGame: x.n ? x.bl / x.n : 0, blPerGame: x.n ? x.bl / x.n : 0 }));
}

/* ---------- the focus: 3 weak spots, picked on Sunday and kept all week ---------- */
// spots: the weak spots ranked (app.js weakSpots, with the material they need); saved: S.meta.focus. At most one opening spot.
// -> { week, keys } (the same object when nothing changes)
// A pick of this week stands. So does one of a later week (another device's clock is ahead). A spot of it that this device has nothing for is
// replaced in the answer, the others keep their places; only the week's first pick is saved (app.js focusSpots).
export function pickFocus(spots, saved, weekKey) {
  const mine = !!saved && saved.week >= weekKey, has = k => spots.some(x => x.key === k);
  if (mine && saved.keys.length <= 3 && saved.keys.every(has)) return saved;
  const keys = mine ? saved.keys.filter(has).slice(0, 3) : [];
  for (const x of spots) { if (keys.length >= 3) break; if (keys.includes(x.key) || (x.key.startsWith('op:') && keys.some(k => k.startsWith('op:')))) continue; keys.push(x.key); }
  return { week: mine ? saved.week : weekKey, keys };
}

/* ---------- every label at once ---------- */
// -> { now, week, prev (window + numbers), recent (the rating line), villains, weeks (Past weeks) }; the screens format from this one object
export function snapshot(save) {
  const now = save.now ?? Date.now(), s = { ...save, now }, wk = rollingWeek(now, 0), pv = rollingWeek(now, 1);
  return { now, week: { ...wk, ...weekStats(s, wk) }, prev: { ...pv, ...weekStats(s, pv) }, recent: ratingRecent(s), villains: villains(s), weeks: calWeeks(s, 8) };
}

/* ---------- skills (docs/specs/2026-12-18-skills.md): their windows and names here; the computations are js/skills.js's (SK) ---------- */
export { SK };
export const SKILL_DAYS = 28;  // "your last 4 weeks": one window for every skill
export const SKILL_HALF = 14;  // the two halves the fell / rose insights compare
export const SKILL_WEEKS = 8;  // the week ends of the trend
export const SKILL_KEEP = 12;  // the week ends whose z is kept (S.meta.skillWeeks), for Measure
export const SKILL_BOOK_ON = 30; // the book insight reads a tree switched on (its first learned card) this many days before the week end
export const SKILL_TITLE = 'Your skills', SKILL_WINDOW = 'last 4 weeks';
// the one name of each skill (the card, its details, the plan's entry, the sentences)
export const SKILL_NAMES = { all: 'All moves', openings: 'Openings', tactics: 'Tactics', threats: 'His threats', calculation: 'Calculation', positional: 'Positional play', endgames: 'Endgames', converting: 'Converting', time: 'Time use' };
export const skillName = id => SKILL_NAMES[id] || id;
// the last n week ends up to `now`, oldest first: each a Sunday 00:00, the end of the calendar week before it (weekOf)
export function weekEnds(now, n = SKILL_WEEKS) {
  const out = []; for (let w = weekOf(now); out.length < n; w = weekAt(w.key, -1)) out.unshift(w.start);
  return out;
}
// the profile's main time control: the most common among his last 60 games with clocks (the rule of the clock card); rating now: the rating
// after his latest counted game of it (fair play: a voided game's rating is left out)
export function mainTc(games, clocks = true) {   // clocks false: games without clock times count too
  const n = {}; for (const g of [...games].sort((a, b) => b.end - a.end).filter(g => (!clocks || (g.clk && g.clk.length > 20)) && /^\d+(\+\d+)?$/.test(g.tc || '')).slice(0, 60)) n[g.tc] = (n[g.tc] || 0) + 1;
  const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; return top ? top[0] : null;
}
export function skillRating(games, voided = null, site = null) {
  games = onSite(games, site);
  const tc = mainTc(games); let best = null;
  for (const g of games) if (g.myElo && (!tc || g.tc === tc) && !(voided && voided.has(g.id)) && (!best || g.end > best.end)) best = g;
  return best ? best.myElo : null;
}
const factsOf = save => g => (save.skf && save.skf[g.id]) || null;
// The card and the details: every row over your last 4 weeks, the trend at the week ends that have games, rating now, and how many games
// still wait for their facts (the first pass: "Reading your games: k of n"). save as for snapshot, plus skf (id -> facts).
export function skillsNow(save) {
  const now = save.now ?? Date.now(), fo = factsOf(save), gs = save.games.filter(g => SK.skillGame(g, save.voided));
  const cur = SK.skillsAt(gs, fo, { at: now, DAYS: SKILL_DAYS, voided: save.voided });
  const trend = SK.skillTrend(gs, fo, { ends: weekEnds(now), DAYS: SKILL_DAYS, voided: save.voided }).filter(p => p.n > 0);
  return { ...cur, trend, rating: skillRating(gs, save.voided, save.site), total: gs.length, read: gs.filter(g => fo(g)).length };
}
// a skill's duels of your last 4 weeks, his worst first (the games of its detail); Converting: the thrown wins
export function skillDuels(save, id) {
  const now = save.now ?? Date.now(), { W } = SK.windowOf(save.games, factsOf(save), now - SKILL_DAYS * DAY, now, save.voided);
  if (id === 'converting') return SK.convOf(W).thrown.sort((a, b) => b.g.end - a.g.end);
  return SK.duelsIn(W, id).sort((a, b) => (b.a - b.b) - (a.a - a.b));
}
// The weekly points of the Skills page's trend (js/skillui.js reads them): the same 4-week window (SKILL_DAYS) ending now and each week before,
// oldest first, with his rating at each point. A row under SKILL_TREND_MIN duels is null (the page says so); Converting is its win rate.
// -> [{ at, rating, rows: { id: { D, se, n } | null }, conv: { n, rate (0-100), se } | null }]
export const SKILL_TREND_MIN = 10;
export function skillWeekly(save, weeks = 8) {
  const now = save.now ?? Date.now(), fo = factsOf(save), gs = save.games.filter(g => SK.skillGame(g, save.voided)), out = [];
  for (let k = weeks - 1; k >= 0; k--) {
    const at = now - k * 7 * DAY, r = SK.skillsAt(gs, fo, { at, DAYS: SKILL_DAYS, voided: save.voided }), rows = {};
    for (const id of SK.TRACK) { const x = r.rows[id]; rows[id] = x.n >= SKILL_TREND_MIN ? { D: x.D, se: x.se, n: x.n } : null; }
    const c = r.conv, p = c.n ? c.won / c.n : 0;
    out.push({ at, rating: skillRating(gs.filter(g => g.end * 1000 <= at), save.voided, save.site), rows, conv: c.n >= SKILL_TREND_MIN ? { n: c.n, rate: Math.round(p * 100), se: Math.round(Math.sqrt(Math.max(p * (1 - p), 0.04) / c.n) * 100) } : null });
  }
  return out;
}
// a skill's moments of your last 4 weeks that cost you most, worst first, at most n (one per game, each with a ply to open): [{ g, ply, a, b, kind? }]
export function skillMoments(save, id, n = 3) {
  return skillDuels(save, id).filter(x => x.ply != null && (id === 'converting' || x.s === 0)).slice(0, n);
}
const z2 = z => (z == null ? null : Math.round(z * 100) / 100);
// The week change (Sunday 00:00): once a week, with the games up to the week end, the skill of the week (SK.weeklyPick) and the insights; kept all
// week, nothing recomputes it mid-week. saved: S.meta.skillWeek. book({ from, to, onBy }): his trees switched on by onBy and their games of
// [from, to) for the book insight (js/skills.js insights).
// -> saved when it is this week's, else { week, at, pick, z, prevZ, insights, fresh (the insight keys not in last week's set), zs (z of every row) }
export function skillWeek(save, saved, { book = null } = {}) {
  const now = save.now ?? Date.now(), W = weekOf(now);
  if (saved && saved.week === W.key) return saved;
  const at = W.start, prevAt = weekAt(W.key, -1).start, fo = factsOf(save), gs = save.games.filter(g => SK.skillGame(g, save.voided)), o = { DAYS: SKILL_DAYS, voided: save.voided };
  const cur = SK.skillsAt(gs, fo, { at, ...o }), prev = SK.skillsAt(gs, fo, { at: prevAt, ...o }), pk = SK.weeklyPick(cur, prev);
  const ins = SK.insights({ games: gs, factsOf: fo, at, prevAt, HALF: SKILL_HALF, pick: pk, cur, prev, book: book ? book({ from: at - SKILL_DAYS * DAY, to: at, onBy: at - SKILL_BOOK_ON * DAY }) : [], ...o });
  const had = new Set(((saved && saved.insights) || []).map(x => x.key));
  return { week: W.key, at, pick: pk.pick, z: z2(pk.z), prevZ: z2(pk.prevZ), insights: ins.map(x => ({ ...x, z: z2(x.z) })), fresh: ins.filter(x => !had.has(x.key)).map(x => x.key),
    zs: Object.fromEntries(SK.TRACK.map(id => [id, cur.rows[id].n >= SK.MIN_DUELS ? z2(cur.rows[id].z) : null])) };
}
// The z of every row at the last SKILL_KEEP week ends with games, and the pick each week change would have made (S.meta.skillWeeks, backfilled
// from his games on the first run): -> [{ week (the key of the week that starts at that week end), zs, pick }] oldest first
export function skillHistory(save, n = SKILL_KEEP) {
  const now = save.now ?? Date.now(), fo = factsOf(save), gs = save.games.filter(g => SK.skillGame(g, save.voided)), o = { DAYS: SKILL_DAYS, voided: save.voided }, out = [];
  let prev = null;
  for (const t of weekEnds(now, n + 1)) {
    const cur = SK.skillsAt(gs, fo, { at: t, ...o });
    if (cur.n && prev) out.push({ week: weekOf(t).key, zs: Object.fromEntries(SK.TRACK.map(id => [id, cur.rows[id].n >= SK.MIN_DUELS ? z2(cur.rows[id].z) : null])), pick: SK.weeklyPick(cur, prev).pick });
    prev = cur;
  }
  return out;
}
