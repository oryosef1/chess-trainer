// One truth about him (docs/specs/2026-12-19-one-truth.md): every number the screens show about Or, each label with one window and one
// definition, and the one name of each weak spot. Pure: no DOM, no store. The screens format what snapshot() returns and count nothing themselves.
// save = { games (newest first or any order), cls (id -> classifyGame), labels (id -> labelCounts), voided (Set of ids whose result is left out,
// js/fairplay.js), reviews (id -> { done }), imported (Set of ids), now (ms) }.
import { spotKey } from './core.js';
import { tally } from './fairplay.js';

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
export const focusNote = n => `From your last ${n} games · new ones on Sunday`;
// "Lv 8" and what Lv and Must mean: one place for Today's chip, Me and the Level page
export const lvText = lv => `Lv ${lv}`;
export const LV_NOTE = 'Lv is your level: XP from first-try solves, clean reviews and blunder-free games.';
export const MUST_NOTE = 'Must on Today marks a task from your focus. Do these before your rated games.';

/* ---------- the rating (Chess.com's, written in the game: the rating after it) ---------- */
const countsOf = (save, g) => !(save.voided && save.voided.has(g.id));
// the rating after the newest counted game that ended before t (ms); null when there is none
export function ratingAt(games, t, voided = null) {
  let best = null;
  for (const g of games) if (g.myElo && g.end * 1000 < t && !(voided && voided.has(g.id)) && (!best || g.end > best.end)) best = g;
  return best ? best.myElo : null;
}
// "rating A → B" over [from, to): A = after the last counted game before the window (else after its first game), B = after its last game.
// -> { from, to, diff } (nulls when no counted game has a rating in the window)
export function ratingSpan(games, from, to, voided = null) {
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
  const all = [...save.games].sort((a, b) => b.end - a.end), gs = all.slice(0, n);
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
    rating: w ? ratingSpan(save.games, w.from, w.to, save.voided) : { from: null, to: null, diff: null },
  };
}
export const weekStats = (save, w) => statsOf(save, save.games.filter(g => inWin(g, w)), w);
// "blunders a game" as every screen writes it (the roast's trend card rounds the same value to one decimal)
export const perGameText = v => (v == null ? '–' : v.toFixed(2));

/* ---------- the villains: each kind this week against usually ---------- */
// -> [{ k, name, you, total, rec (this week), rate (a game this week), base (usually: a game before this week), trend, last, retired, games }],
// the worst rate first
export function villains(save) {
  const now = save.now ?? Date.now(), W = rollingWeek(now, 0), all = save.games, recent = all.filter(g => inWin(g, W)), older = all.length - recent.length;
  const by = Object.fromEntries(KINDS.map(k => [k, { total: 0, rec: 0, last: 0 }]));
  for (const g of all) {
    const now7 = inWin(g, W);
    for (const e of (save.cls[g.id] || {}).events || []) { const k = kindOf(e); if (!k || !by[k]) continue; const x = by[k]; x.total++; if (now7) x.rec++; x.last = Math.max(x.last, g.end * 1000); }
  }
  return KINDS.map(k => {
    const { total, rec, last } = by[k];
    const base = older > 0 ? (total - rec) / older : all.length ? total / all.length : 0, rate = recent.length ? rec / recent.length : 0;
    const trend = base === 0 ? (rate > 0 ? 'worse' : 'steady') : rate > base * 1.15 ? 'worse' : rate < base * 0.85 ? 'better' : 'steady';
    return { k, name: NAMES[k].name, you: NAMES[k].you, total, rec, base, rate, trend, last, retired: total > 0 && last < W.from, games: recent.length };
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
export function pickFocus(spots, saved, weekKey) {
  if (saved && saved.week === weekKey && saved.keys.every(k => spots.some(x => x.key === k))) return saved;
  const picked = [];
  for (const x of spots) { if (picked.length >= 3) break; if (x.key.startsWith('op:') && picked.some(p => p.key.startsWith('op:'))) continue; picked.push(x); }
  return { week: weekKey, keys: picked.map(x => x.key) };
}

/* ---------- every label at once ---------- */
// -> { now, week, prev (window + numbers), recent (the rating line), villains, weeks (Past weeks) }; the screens format from this one object
export function snapshot(save) {
  const now = save.now ?? Date.now(), s = { ...save, now }, wk = rollingWeek(now, 0), pv = rollingWeek(now, 1);
  return { now, week: { ...wk, ...weekStats(s, wk) }, prev: { ...pv, ...weekStats(s, pv) }, recent: ratingRecent(s), villains: villains(s), weeks: calWeeks(s, 8) };
}
