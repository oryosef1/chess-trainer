// Structure of the week (docs/specs/2026-12-22-structures.md): the pure part. One pawn structure, seven days.
// The content of a structure is data/struct-<id>.json; the words of the screens are js/structtext.js.
import { Chess } from '../lib/chess.js';

export const STRUCTS = [{ id: 'sicilian', file: 'data/struct-sicilian.json' }];
export const CURRENT = STRUCTS[0].id;
export const DAYS = 7;
export const MINUTES = 25;

export const stateOf = (meta, id = CURRENT) => ((meta && meta.struct) || {})[id] || {};
export const dayDone = (meta, day, id = CURRENT) => !!stateOf(meta, id)['d' + day];
export const doneCount = (meta, id = CURRENT) => { let n = 0; for (let d = 1; d <= DAYS; d++) if (dayDone(meta, d, id)) n++; return n; };
// the next day to do: the first one not done (0: all seven are done)
export const nextDay = (meta, id = CURRENT) => { for (let d = 1; d <= DAYS; d++) if (!dayDone(meta, d, id)) return d; return 0; };

// A finished day. Every field merges between two devices on its own: dates only get set, counts only grow.
export function finishDay(meta, day, today, score = null, id = CURRENT) {
  const was = stateOf(meta, id), st = { ...was, n: (was.n || 0) + 1, last: today };
  if (!st['d' + day]) st['d' + day] = today;
  if (score != null) st.best = Math.max(was.best || 0, score);
  meta.struct = { ...(meta.struct || {}), [id]: st };
  return st;
}

// check misses live in the review deck, scheduled like every other item (js/srs.js)
export const reviewId = (key, id = CURRENT) => `st-${id}-${key}`;
export const newReview = (key, today, id = CURRENT) => ({ id: reviewId(key, id), kind: 'struct', struct: id, key, due: today, step: -1, reps: 0, lapses: 0 });
export const dueReviews = (deck, today, id = CURRENT) => Object.values(deck || {})
  .filter(x => x && x.kind === 'struct' && x.struct === id && x.due <= today)
  .sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id));

// What today's structure task is, for the Today screen to call: reviews first, else the next day, one new day per calendar day.
// Returns null when there is nothing to do today.
export function structTask(meta, deck, today, id = CURRENT) {
  const due = dueReviews(deck, today, id);
  if (due.length) return { id, kind: 'review', n: due.length, minutes: Math.max(2, due.length * 2), href: '#structure-review' };
  const day = nextDay(meta, id);
  if (!day || stateOf(meta, id).last === today) return null;
  return { id, kind: 'day', day, minutes: MINUTES, href: '#structure-d' + day };
}

/* ---- days 5 and 6: has the goal of the play-out been reached? ---- */
// goal: { type: 'outpost', square, hold, max } : a knight of his colour stands on `square` and no enemy knight, bishop or pawn can take it,
//         at `hold` + 1 of his turns in a row
//       { type: 'break', from, to, hold, max } : his pawn has left `from` and stood on `to`, and `hold` moves later he is not worse
// at: { fens: every position of the game so far (his turn last), win: his winning chances, moves: moves he has made }
// Returns null (play on) or { won, why }. It reads the history only, so Undo and Restart need nothing.
export function judgeGoal(goal, color, at) {
  const { fens, win, moves } = at;
  if (win < (goal.floor || 30)) return { won: false, why: 'worse' };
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
  }
  if (moves >= (goal.max || 25)) return { won: false, why: 'slow' };
  return null;
}
// a knight of `color` on `square` that no enemy knight, bishop or pawn attacks
export function outpost(chess, square, color) {
  const p = chess.get(square), his = color === 'w' ? 'b' : 'w';
  return !!p && p.type === 'n' && p.color === color && !chess.attackers(square, his).some(sq => ['n', 'b', 'p'].includes(chess.get(sq).type));
}
