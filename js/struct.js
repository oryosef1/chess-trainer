// Structure of the week (docs/specs/2026-12-22-structures.md): the pure part. One pawn structure at a time, seven days each.
// The content of a structure is data/struct-<id>.json; the words of the screens are js/structtext.js.
import { Chess } from '../lib/chess.js';
import { structureOf } from './gamestruct.js';

// in the order they are taught; `sicilian`: only for someone with a Sicilian switched on
export const STRUCTS = [{ id: 'sicilian', file: 'data/struct-sicilian.json', sicilian: true }, { id: 'iqp', file: 'data/struct-iqp.json' }, { id: 'caro', file: 'data/struct-caro.json' }, { id: 'chain', file: 'data/struct-chain.json' }, { id: 'sicblack', file: 'data/struct-sicblack.json', sicilian: true }, { id: 'carlsbad', file: 'data/struct-carlsbad.json' }];
export const CURRENT = STRUCTS[0].id;   // the default id of the per-structure functions below
export const idsFor = sicilian => STRUCTS.filter(s => sicilian || !s.sicilian).map(s => s.id);
const ALL = STRUCTS.map(s => s.id);
export const DAYS = 7;
export const MINUTES = 25;

export const stateOf = (meta, id = CURRENT) => ((meta && meta.struct) || {})[id] || {};
export const dayDone = (meta, day, id = CURRENT) => !!stateOf(meta, id)['d' + day];
export const doneCount = (meta, id = CURRENT) => { let n = 0; for (let d = 1; d <= DAYS; d++) if (dayDone(meta, d, id)) n++; return n; };
// the next day to do: the first one not done (0: all seven are done)
export const nextDay = (meta, id = CURRENT) => { for (let d = 1; d <= DAYS; d++) if (!dayDone(meta, d, id)) return d; return 0; };

// the structure being taught: the first of `ids` that is not finished (null: all are)
export const currentId = (meta, ids = ALL) => ids.find(id => nextDay(meta, id)) || null;
// the last date any day of any structure was finished
export const lastDate = meta => ALL.map(id => stateOf(meta, id).last || '').sort().pop() || null;

// The finished ones of `ids`, the one finished last first. By the day it was finished (a day keeps the date of its first finish), so
// doing an old check again does not move it; finished on one date: the one taught later.
const finishedOn = (meta, id) => { const s = stateOf(meta, id); return [1, 2, 3, 4, 5, 6, 7].map(d => s['d' + d]).sort().pop(); };
export const finishedIds = (meta, ids = ALL) => ids.filter(id => !nextDay(meta, id)).reverse().sort((a, b) => finishedOn(meta, b).localeCompare(finishedOn(meta, a)));

/* ---------- the master games of a structure (data/models.json, played on #model-<index>) ---------- */
// The structures a master game of each kind may belong to. Every kind stands here; [] is a decision too (the big centre is not one of
// the structures). Opposite-side castling is about the kings: such a game counts only when the board shows the Sicilian pawns.
export const MODEL_STRUCTS = {
  'iqp-with': ['iqp'], 'iqp-against': ['iqp'], centre: [], carlsbad: ['carlsbad'],
  'chain-black': ['chain'], 'chain-white': ['chain'], oppcastle: ['sicilian', 'sicblack'],
  // the openings' games: a structure's page picks one up only where its pawns truly stood (mastersOf)
  caro: ['caro', 'chain'], dragon: ['sicblack'], najdorf: ['sicblack'], 'open-sicilian': ['sicilian'], italian: [], evans: [],
};
// A game marked `off` is not shown anywhere; it stays in the file because the played games are remembered by their place in it.
// The indices of the master games of one structure. The kind alone is not enough: the structure has to stand on that game's board, by the
// same definition and for the same stretch as in his own games (js/gamestruct.js). The moves guessed are the winner's.
export const mastersOf = (models, id) => models.flatMap((m, i) => (!m.off && (MODEL_STRUCTS[m.kind] || []).includes(id) && (structureOf(m, m.winner) || {}).id === id ? [i] : []));
// `of`: those indices, `done`: the games already played (S.meta.models). fresh: the next one not played (null: none); open: what a row opens
export function mastersState(of, done = {}) {
  const left = of.filter(i => done[i] == null), fresh = left.length ? left[0] : null;
  return { total: of.length, played: of.length - left.length, fresh, open: fresh ?? (of.length ? of[0] : null) };
}

// A finished day. Every field merges between two devices on its own: dates only get set, counts only grow.
// `date` is the date the day was STARTED: one begun before midnight and finished after it leaves the new date's day free.
export function finishDay(meta, day, date, score = null, id = CURRENT) {
  const was = stateOf(meta, id), st = { ...was, n: (was.n || 0) + 1, last: was.last > date ? was.last : date };
  if (!st['d' + day]) st['d' + day] = date;
  if (score != null) st.best = Math.max(was.best || 0, score);
  meta.struct = { ...(meta.struct || {}), [id]: st };
  return st;
}

// The rule that picks his own positions (js/ownstruct.js): an item carries the number of the rule that picked it. Raise it when the rule changes
// so that older items are wrong: they are then no longer shown, in a day or in the review.
export const OWN_RULE = 2;
// check misses live in the review deck, scheduled like every other item (js/srs.js)
export const reviewId = (key, id = CURRENT) => `st-${id}-${key}`;
export const newReview = (key, today, id = CURRENT) => ({ id: reviewId(key, id), kind: 'struct', struct: id, key, due: today, step: -1, reps: 0, lapses: 0 });
// the check misses due today, of one structure or (id null) of all of them: a finished structure's misses still come up
export const dueReviews = (deck, today, id = null) => Object.values(deck || {})
  .filter(x => x && x.kind === 'struct' && ALL.includes(x.struct) && (id == null || x.struct === id) && x.due <= today && (!x.pos || x.pos.rv === OWN_RULE))
  .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));

// What today's structure task is, for the Today screen: reviews first, else the next day of the current structure. One new day per
// calendar day, across structures. Returns null when there is nothing to do today.
export function structTask(meta, deck, today, ids = ALL) {
  const due = dueReviews(deck, today);
  if (due.length) return { id: due[0].struct, kind: 'review', n: due.length, minutes: Math.max(2, due.length * 2), href: '#structure-review' };
  const id = currentId(meta, ids);
  if (!id || lastDate(meta) === today) return null;
  const day = nextDay(meta, id);
  return { id, kind: 'day', day, minutes: MINUTES, href: '#structure-d' + day };
}

/* ---- days 5 and 6: has the goal of the play-out been reached? ---- */
// goal: { type: 'outpost', square, hold, max } : a knight of his colour stands on `square` and no enemy knight, bishop or pawn can take it,
//         at `hold` + 1 of his turns in a row
//       { type: 'break', from, to, hold, max } : his pawn has left `from` and stood on `to`, and `hold` moves later he is not worse
//       { type: 'blockade', square, pawn, hold, max } : a piece of his (not a pawn or the king) stands on `square` in front of the enemy pawn on
//         `pawn` at `hold` + 1 of his turns in a row; or he has taken that pawn on its square and `hold` moves later he is clearly fine
// at: { fens: every position of the game so far (his turn last), win: his winning chances, moves: moves he has made }
// Returns null (play on) or { won, why }. It reads the history only, so Undo and Restart need nothing. A goal is reached or missed only
// in a quiet position (`settled`); 'worse' needs no wait, the engine's chances already see the exchange through.
export function judgeGoal(goal, color, at) {
  const { fens, win, moves } = at;
  if (win < (goal.floor || 30)) return { won: false, why: 'worse' };
  if (!settled(fens)) return null;
  if (goal.type === 'outpost') {
    let safe = 0;
    for (let i = fens.length - 1; i >= 0; i--) {
      const c = new Chess(fens[i]); if (c.turn() !== color) continue;
      if (!outpost(c, goal.square, color)) break;
      safe++;
    }
    if (safe > (goal.hold || 2) && win >= (goal.ok || 50)) return { won: true, why: 'outpost' };
  } else if (goal.type === 'break') {
    let at0 = null, n = 0;
    for (const f of fens) {
      const c = new Chess(f), to = c.get(goal.to), from = c.get(goal.from);
      if (to && to.type === 'p' && to.color === color && !(from && from.type === 'p' && from.color === color)) { at0 = n; break; }
      if (c.turn() === color) n++;
    }
    if (at0 != null && moves - at0 >= (goal.hold || 2) && win >= (goal.ok || 45)) return { won: true, why: 'break' };
  } else if (goal.type === 'blockade') {
    const hold = goal.hold || 2;
    let held = 0;
    for (let i = fens.length - 1; i >= 0; i--) {
      const c = new Chess(fens[i]); if (c.turn() !== color) continue;
      if (!blocks(c, goal, color)) break;
      held++;
    }
    if (held > hold && win >= (goal.ok || 50)) return { won: true, why: 'blockade' };
    const took = takenAt(fens, goal.pawn, color);
    if (took != null && moves - took >= hold && win >= Math.max(goal.ok || 50, 60)) return { won: true, why: 'taken' };
  }
  if (moves >= (goal.max || 25)) return { won: false, why: 'slow' };
  return null;
}
// No exchange is under way: he (to move in the last position) is not in check, and if the other side has just taken something, taking
// back on that square would lose material or cannot be done.
export function settled(fens) {
  const now = new Chess(fens[fens.length - 1]);
  if (now.inCheck()) return false;
  if (fens.length < 2) return true;
  const square = tookOn(new Chess(fens[fens.length - 2]), now);
  return !square || !now.moves({ verbose: true }).some(m => m.to === square && m.captured && trade(now, m) >= 0);
}
// the square of the capture that led from `was` to `now` (also en passant), or null
function tookOn(was, now) {
  const his = c => c.board().flat().filter(p => p && p.color === now.turn()).length;
  if (his(now) >= his(was)) return null;
  const by = now.board().flat().find(p => p && p.color === was.turn() && (was.get(p.square) || {}).color !== p.color);
  return by ? by.square : null;
}
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 10 };
// the material won by the capture m when both sides go on taking back on that square, cheapest piece first and only while it pays
function trade(c, m) {
  c.move(m);
  const next = c.moves({ verbose: true }).filter(x => x.to === m.to && x.captured).sort((a, b) => WORTH[a.piece] - WORTH[b.piece])[0];
  const value = WORTH[m.captured] - (next ? Math.max(0, trade(c, next)) : 0);
  c.undo();
  return value;
}
// a knight of `color` on `square` that no enemy knight, bishop or pawn attacks
export function outpost(chess, square, color) {
  const p = chess.get(square), his = color === 'w' ? 'b' : 'w';
  return !!p && p.type === 'n' && p.color === color && !chess.attackers(square, his).some(sq => ['n', 'b', 'p'].includes(chess.get(sq).type));
}
// The enemy knight, bishop or pawn (the cheapest) that keeps his knight on `square` from counting for an outpost goal, so the screen can
// name it; null: none, or no knight of his there. legal: it can capture at once (a pinned one only looks at the square).
export function takerOf(fen, square, color) {
  const chess = new Chess(fen), p = chess.get(square), his = color === 'w' ? 'b' : 'w';
  if (!p || p.type !== 'n' || p.color !== color) return null;
  const f = fen.split(' '); f[1] = his; f[3] = '-';
  let takes = [];
  try { takes = new Chess(f.join(' ')).moves({ verbose: true }).filter(m => m.to === square).map(m => m.from); } catch (e) { /* he is in check: nothing of the other side can be listed */ }
  const all = chess.attackers(square, his).map(sq => ({ type: chess.get(sq).type, square: sq, legal: takes.includes(sq) })).filter(x => ['p', 'n', 'b'].includes(x.type));
  return all.sort((a, b) => b.legal - a.legal || WORTH[a.type] - WORTH[b.type])[0] || null;
}
// which sentence ends a missed goal: out of time in a clearly better position is not the same news as out of time (win: his chances)
export const lostKey = (why, win) => (why !== 'slow' || win < 60 ? why : win >= 80 ? 'slowWinning' : 'slowBetter');
// a piece of `color` (not a pawn, not the king) on `square`, with the enemy pawn still on `pawn`
export function blocks(chess, goal, color) {
  const p = chess.get(goal.square), q = chess.get(goal.pawn);
  return !!p && p.color === color && !['p', 'k'].includes(p.type) && !!q && q.type === 'p' && q.color !== color;
}
// the number of his moves made before he took the enemy pawn that stood on `square` (null: he has not)
function takenAt(fens, square, color) {
  let moves = 0;
  for (let i = 1; i < fens.length; i++) {
    const was = new Chess(fens[i - 1]), now = new Chess(fens[i]), before = was.get(square), after = now.get(square);
    if (was.turn() === color) {
      if (before && before.type === 'p' && before.color !== color && after && after.color === color) return moves;
      moves++;
    }
  }
  return null;
}
