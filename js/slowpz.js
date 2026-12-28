// Slow puzzles (docs/specs/2026-12-22-slow-puzzles.md): 5 positions a day, taken slowly, that end. Pure: no DOM, no store, no puzzle
// files. The state is S.meta.slow (objects, not arrays: js/merge.js unions arrays of two devices):
//   days: { 'YYYY-MM-DD': { round, set: { 0: entry, ... }, used: { id: 1 }, first: true once the day's first 5 are done } }
//   got:  { id: the date he last solved it here }
// An entry: { k: 'z' (a puzzle of the files) | 'p' (a position of his games), id, g?, ply?, line?, r: null | 1 | 0 (first try),
//   m?: what the move he missed was, done: bool }. A missed one returns by the app's deck ('z-' or 'p-' items), not from here.
import { Chess } from '../lib/chess.js';
import { winFor, goodMoves } from './core.js';
import { alreadyLost } from './review.js';
import { VILLAIN_THEMES, DRILL_THEMES } from './puzzles.js';
import { captureNet } from './core.js';
import { WEAK_UNDER } from './level.js'; // below it the puzzles stay near his games' level, and none turns on zugzwang

export const SIZE = 5, OWN_MAX = 2, REST_DAYS = 60, HREF = '#slow';
const CALM = ['quietMove', 'defensiveMove'];
// A position of his own game is worth asking only while the best move still leaves him something to play for (the review's limit).
export const playable = (g, ply) => { const l = g.ev?.[ply]?.l?.[0]; return !!l && !alreadyLost(winFor(l, g.color)); };
// ...and only when the stored lines show one clear best move: a second line was kept and every other is more than 5 win % under the best.
export const oneBest = (g, ply) => { const ev = g.ev?.[ply]; return !!ev?.l && ev.l.length > 1 && goodMoves(ev, g.color).length === 1; };
const THEMES = [...DRILL_THEMES, 'advancedPawn', 'promotion', 'queenEndgame', 'bishopEndgame', 'knightEndgame', 'xRayAttack', 'doubleCheck'];
// the skill of the week (js/skills.js) -> the themes that train it
const SKILL_THEMES = {
  tactics: ['fork', 'pin', 'skewer', 'discoveredAttack', 'deflection', 'attraction'],
  threats: ['defensiveMove', 'intermezzo', 'hangingPiece'],
  calculation: ['capturingDefender', 'xRayAttack', 'deflection', 'attraction'],
  positional: ['quietMove', 'trappedPiece'],
  endgames: ['pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame'],
};

const DAY = 864e5;
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / DAY);
// a number in (0, 1) from a string: the same day always draws the same (FNV-1a, then mixed)
export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return ((h >>> 0) + 0.5) / 4294967296;
}

/* ---------------- what Today asks ---------------- */
export const dayOf = (meta, date) => (meta && meta.slow && meta.slow.days && meta.slow.days[date]) || null;
export const entries = day => Object.keys((day && day.set) || {}).sort((a, b) => a - b).map(k => day.set[k]);
// Is today's set waiting, how many positions are left in the set he is on, and where it opens. A set not chosen yet counts as 5.
// Rounds after the first ("5 others") never make it waiting again.
export function slowStatus(meta, date) {
  const day = dayOf(meta, date);
  if (!day) return { waiting: true, left: SIZE, href: HREF };
  const left = entries(day).filter(e => !e.done).length;
  return { waiting: !day.first && left > 0, left, href: HREF };
}

/* ---------------- his level and his weak themes ---------------- */
// the puzzle rating once it has 10 answers, else the higher of it and his game rating
export function levelOf(puz, gameLevel) {
  if (puz && puz.games >= 10) return puz.rating;
  if (gameLevel && gameLevel < WEAK_UNDER) return gameLevel;   // a beginner: a new puzzle rating starts at 700, whatever he is
  return Math.max((puz && puz.rating) || 0, gameLevel || 0) || 1500;
}
// theme -> weight. Every theme has 1 (variety); his missed puzzles, his games' weak spots and the skill of the week add to it.
// missed: [{ themes, lapses }] (the deck's puzzles), villains: js/stats.js villains(), skill: the pick of S.meta.skillWeek.
export function themeWeights({ missed = [], villains = [], skill = null } = {}) {
  const w = {}; for (const t of THEMES) w[t] = 1;
  const add = (t, n) => { if (t in w) w[t] += n; };
  for (const m of missed) for (const t of m.themes) add(t, 1.5 * Math.min(3, m.lapses || 1));
  const total = villains.reduce((s, v) => s + (v.retired ? 0 : v.total || 0), 0);
  for (const v of villains) if (total && !v.retired && v.total) for (const t of VILLAIN_THEMES[v.k] || []) add(t, 12 * v.total / total);
  for (const t of SKILL_THEMES[skill] || []) add(t, 3);
  return w;
}

/* ---------------- choosing the 5 ---------------- */
// a calm move: it takes nothing, gives no check and promotes nothing
export function moveKind(fen, uci) {
  const c = new Chess(fen); let mv = null;
  try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { mv = null; }
  if (!mv) return 'quiet';
  return c.inCheck() ? 'check' : mv.captured ? 'take' : mv.promotion ? 'promote' : 'quiet';
}
// the position he is asked about: after the opponent's setup move
export function startFen(p) {
  const c = new Chess(p.fen), u = p.moves[0];
  c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  return c.fen();
}
const calmFirst = p => { try { return moveKind(startFen(p), p.moves[1]) === 'quiet'; } catch (e) { return false; } };
// rating bands around his level, tried in order: slightly above first, then wider (more above than below)
const BANDS = [[0, 200], [-100, 300], [-250, 450], [-500, 800], [-4000, 4000]];
const slowEnough = p => !p.themes.includes('mateIn1') && !p.themes.includes('veryLong') && p.moves.length <= 10;
// Someone who gave no rating (welcome, "I don't play online") starts at NEW_LEVEL; while still under BEGINNER_UNDER a mate in 1 is welcome,
// short lines are not put last and there is no mate in 3.
export const NEW_LEVEL = 600, BEGINNER_UNDER = 900;

// The rating the site itself has for him, for someone who typed none: chess.com's /stats or Lichess's user -> rapid, else the first of the
// others that has one, held to the range the welcome takes (300..3200); 0 when the site has none.
export function siteRating(data, li = false) {
  const all = li
    ? ['rapid', 'blitz', 'bullet', 'classical', 'correspondence'].map(k => { const p = data && data.perfs && data.perfs[k]; return p && p.games > 0 ? p.rating : 0; })
    : ['chess_rapid', 'chess_blitz', 'chess_bullet', 'chess_daily'].map(k => { const p = data && data[k]; return p && p.last ? p.last.rating : 0; });
  const r = all.find(x => x > 0);
  return r ? Math.max(300, Math.min(3200, r)) : 0;
}
const firstSteps = p => !p.themes.includes('mateIn3') && !p.themes.includes('veryLong') && p.moves.length <= 6;
// The warm-up of a beginner (js/level.js easyWarm): a mate in 1 or 2, or a piece that hangs (won in two moves of his at most).
const EASY_THEMES = ['mateIn1', 'mateIn2', 'hangingPiece'];
export const easyPuzzle = p => !p.themes.includes('mateIn3') && !p.themes.includes('veryLong') &&
  (p.themes.includes('mateIn1') || p.themes.includes('mateIn2') || (p.themes.includes('hangingPiece') && p.moves.length <= 4));
// A position of his own for that warm-up: null unless the best move there mates in 2 or less, or takes a piece that hangs.
// -> 'mate' | 'take'. fen: the position before his move; top: the engine's best line there ({ t, v, pv }), its v from White's side.
export function easyOwn(fen, best, top) {
  const white = fen.split(' ')[1] === 'w';
  if (top && top.t === 'm' && top.pv && top.pv[0] === best && (top.v > 0) === white && Math.abs(top.v) <= 2) return 'mate';
  return captureNet(fen, best) >= 2 ? 'take' : null;
}
// The set of one round. own: his positions that are due or never retried, the most wanted first ({ id, g, ply, line? }).
// easy: only what easyPuzzle allows (the own ones are the caller's to filter).
// skip: ids that must not come (solved in the last 60 days, seen, waiting in the deck, used earlier today). -> entries, in the order shown.
export function chooseSet({ date, round = 0, puzzles, level, weights, skip = new Set(), own = [], size = SIZE, beginner = false, easy = false }) {
  const seed = `${date}|${round}`, taken = new Set(skip), out = [];
  for (const o of own) {
    if (out.length >= Math.min(OWN_MAX, size) || taken.has(o.id)) continue;
    taken.add(o.id); out.push({ k: 'p', id: o.id, g: o.g, ply: o.ply, ...(o.line && { line: o.line }), r: null, done: false });
  }
  const usable = puzzles.filter(p => !taken.has(p.id) && !(level < WEAK_UNDER && p.themes.includes('zugzwang')) && (easy ? easyPuzzle(p) : beginner ? firstSteps(p) : slowEnough(p)));
  // two moves of his or more, unless the files have none left
  const long = beginner || easy ? usable : usable.filter(p => p.moves.length >= 4);
  // the themes in today's order: a heavier weight comes first more often
  const themes = (easy ? EASY_THEMES : Object.keys(weights)).map(t => [t, hash(`${seed}|theme|${t}`) ** (1 / (weights[t] || 1))]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const rank = list => list.map(p => [p, hash(`${seed}|${p.id}`)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  const find = (theme, test = null) => {
    for (const [lo, hi] of BANDS) for (const pool of [long, usable]) {
      const c = pool.filter(p => !taken.has(p.id) && p.rating >= level + lo && p.rating <= level + hi && (!theme || theme.some(t => p.themes.includes(t))));
      // (the first that passes the test; only as many are played through as it takes)
      const hit = c.length ? (test ? rank(c).find(test) : rank(c)[0]) : null;
      if (hit) return hit;
    }
    return null;
  };
  const push = p => { taken.add(p.id); out.push({ k: 'z', id: p.id, r: null, done: false }); };
  // one quiet or defensive position whose first move is calm, when the files hold one
  if (out.length < size && !easy) {
    const calm = themes.filter(t => CALM.includes(t));
    const p = find([calm[0] || CALM[0]], calmFirst) || find(CALM, calmFirst);
    if (p) push(p);
  }
  // the rest: one theme each, in today's order
  for (const t of themes) {
    if (out.length >= size) break;
    const p = find([t]);
    if (p) push(p);
  }
  while (out.length < size) { const p = find(null); if (!p) break; push(p); }
  return out.map(e => [e, hash(`${seed}|order|${e.id}`)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}

/* ---------------- the day's state ---------------- */
// ids the files must not give again: solved here within 60 days, and used earlier today
export function restingIds(meta, date) {
  const st = (meta && meta.slow) || {}, out = new Set();
  for (const [id, d] of Object.entries(st.got || {})) if (daysBetween(d, date) < REST_DAYS) out.add(id);
  const day = dayOf(meta, date);
  if (day) { for (const id of Object.keys(day.used || {})) out.add(id); for (const e of entries(day)) out.add(e.id); }
  return out;
}
// old days go (yesterday stays: a set left just before midnight), and solves too old to matter
export function prune(meta, date) {
  const st = meta.slow; if (!st) return;
  for (const d of Object.keys(st.days || {})) if (daysBetween(d, date) > 1) delete st.days[d];
  for (const [id, d] of Object.entries(st.got || {})) if (daysBetween(d, date) >= REST_DAYS) delete st.got[id];
}
// put a new set on the day (the first one, or a later round: "5 others")
export function setDay(meta, date, set) {
  meta.slow ||= {}; meta.slow.days ||= {}; meta.slow.got ||= {};
  const was = meta.slow.days[date], used = { ...((was && was.used) || {}) };
  for (const e of entries(was)) used[e.id] = 1;
  const day = { round: was ? was.round + 1 : 0, set: Object.fromEntries(set.map((e, i) => [i, e])), used, first: !!(was && was.first) };
  meta.slow.days[date] = day;
  prune(meta, date);
  return day;
}
// the position he is on: the key of the first not done; -1 when the set is finished
export function nextIndex(day) {
  const k = Object.keys((day && day.set) || {}).sort((a, b) => a - b).find(x => !day.set[x].done);
  return k === undefined ? -1 : +k;
}
// the first answer of a position: right, or missed with what the missed move was. Only the first one counts; -> true when it was that one
export function record(meta, date, i, ok, kind = '') {
  const day = dayOf(meta, date), e = day && day.set[i];
  if (!e || e.r !== null) return false;
  e.r = ok ? 1 : 0;
  if (!ok && kind) e.m = kind;
  if (ok) (meta.slow.got ||= {})[e.id] = date;
  return true;
}
// a position is over (solved in the end, or shown)
export function finish(meta, date, i) {
  const day = dayOf(meta, date), e = day && day.set[i];
  if (!e) return;
  e.done = true;
  if (nextIndex(day) < 0) day.first = true;
}
export const score = day => ({ right: entries(day).filter(e => e.r === 1).length, total: entries(day).length });

/* ---------------- the end ---------------- */
// one sentence on what to look for next time, true for every position he missed
export function endSentence(list) {
  const missed = list.filter(e => e.r === 0), kinds = new Set(missed.map(e => e.m || 'quiet'));
  if (!missed.length) return 'Next time, find the whole line again before you move.';
  const one = missed.length === 1, only = k => kinds.size === 1 && kinds.has(k);
  if (only('check')) return one ? 'The move you missed was a check: look at every check first.' : 'The moves you missed were checks: look at every check first.';
  if (only('take')) return one ? 'The move you missed was a capture: look at every capture first.' : 'The moves you missed were captures: look at every capture first.';
  if (only('quiet')) return one ? 'The move you missed gave no check and took nothing: look past checks and captures.' : 'The moves you missed gave no check and took nothing: look past checks and captures.';
  return kinds.has('quiet') || kinds.has('promote')
    ? 'Look at every check and capture, then at the other moves.'
    : 'Look at every check and capture before you choose your move.';
}

/* ---------------- a line for a position of his games ---------------- */
// the move to ask for next, or null: only when it takes or checks and every other move is clearly worse (engine lines, two of them)
export function onlyMove(fen, lines) {
  if (!lines || !lines.length || !lines[0].pv || !lines[0].pv.length) return null;
  const me = fen.split(' ')[1], u = lines[0].pv[0], kind = moveKind(fen, u);
  if (kind !== 'check' && kind !== 'take') return null;
  if (lines.length < 2) return u; // one legal move
  return winFor(lines[0], me) - winFor(lines[1], me) >= 15 ? u : null;
}
// His move `best` and, while his next move is the only one (above), the line after it, 3 moves of his at most.
// search(fen, opts) -> { l: [{ t, v, pv }] } (js/engine.js). -> the uci moves, best first
export async function ownLine(fen, best, search) {
  const line = [best], c = new Chess(fen);
  const play = u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
  try {
    play(best);
    while (line.length < 5 && !c.isGameOver()) {
      const r = await search(c.fen(), { nodes: 200000, multipv: 1 });
      const reply = r.l[0] && r.l[0].pv[0]; if (!reply) break;
      play(reply); if (c.isGameOver()) break;
      const s = await search(c.fen(), { nodes: 300000, multipv: 2 });
      const next = onlyMove(c.fen(), s.l); if (!next) break;
      play(next); line.push(reply, next);
    }
  } catch (e) { /* no engine: the first move is the line */ }
  return line;
}
