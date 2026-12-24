// Fairness while learning an opening line. No DOM; the engine is given (`search`).
// 1. A move from memory that is not the line's is not a miss when it is as good (alsoGood), for learning and for the spaced review alike.
// 2. What comes after a run from memory (nextRun). 3. The place he left a line at (placeState, placeMidway).
// 4. How a surprise's answer is called (surVerdict). 5. The trees one Openings row counts (rowTrees).
import { Chess } from '../lib/chess.js';
import { gradeMove } from './retry.js';
import { posKey } from './cards.js';

export const ALSO_TOL = 3;    // at most this much win chance below the line's move
export const TRANS_TOL = 7;   // his move order swap (the same position two moves later): anything that is not a mistake (the app's rule)
export const ALSO_MS = 1500;  // never wait longer than this for the engine

// Does his move lead back into one of his lines? 'now': the position after it is one of theirs. 'later': it is, after the opponent's
// move and his next one (the same moves in another order; the opponent has to go along). null: neither.
// lines: the move strings of his lines; moves: the line being asked (SAN); ply: the move asked.
export function transposes({ lines, moves, ply, san }) {
  const known = new Set();
  for (const line of lines) {
    const c = new Chess(), ms = line.split(' ');
    for (let i = 0; i < ms.length; i++) {
      try { c.move(ms[i]); } catch (e) { break; }
      if (i >= ply) known.add(posKey(c));
    }
  }
  const c = new Chess();
  try { for (let i = 0; i < ply; i++) c.move(moves[i]); c.move(san); } catch (e) { return null; }
  if (known.has(posKey(c))) return 'now';
  const replies = [moves[ply + 1], moves[ply + 3]].filter(Boolean), mine = [moves[ply], moves[ply + 2], moves[ply + 4]].filter(Boolean);
  for (const r of replies) for (const m of mine) {
    const d = new Chess(c.fen());
    try { d.move(r); d.move(m); } catch (e) { continue; }
    if (known.has(posKey(d))) return 'later';
  }
  return null;
}

// -> true only when `san` is known to be as good as the line's move moves[ply]; false for a worse move, and whenever it cannot be
// told in time (engine off, not loaded, too slow), so it is then a miss as before
export async function alsoGood({ lines, side, moves, ply, san, search = null, ms = ALSO_MS }) {
  const c = new Chess();
  let fen, his, theirs, mate;
  try {
    for (let i = 0; i < ply; i++) c.move(moves[i]);
    fen = c.fen();
    theirs = c.move(moves[ply]); c.undo();
    his = c.move(san); mate = c.isCheckmate();
  } catch (e) { return false; }
  if (his.lan === theirs.lan) return false;
  const t = transposes({ lines, moves, ply, san: his.san });
  if (t === 'now') return true;
  if (!search) return false;
  try {
    const g = await gradeMove({ fen, uci: his.lan, me: side, lines: [{ pv: [theirs.lan] }], end: mate ? 'mate' : null, search,
      depth: 16, floor: 14, movetime: Math.max(200, ms - 400), total: ms, tol: t ? TRANS_TOL : ALSO_TOL });
    return g.right === true;
  } catch (e) { return false; }
}

// After a run from memory. redo: the plies that run asked again (null: a whole run); last: it was the one last run;
// errors: its slips; missed: the plies still wrong; streak: clean runs so far; knew: he said he remembers the line.
// -> { do: 'plan' | 'last' | 'relearn' | 'redo' (plies) | 'again' (streak) }
// One missed move is asked again alone and that is all; two or more: those, then one last run.
export function nextRun({ redo = null, last = false, errors = 0, missed = [], streak = 0, knew = false, need = 2 }) {
  if (redo) return redo.length === 1 ? { do: 'plan' } : { do: 'last' };
  if (knew && errors) return { do: 'relearn' };
  if (errors && !last && missed.length) return { do: 'redo', plies: [...missed].sort((a, b) => a - b) };
  if (!errors && !last && !knew && streak + 1 < need) return { do: 'again', streak: streak + 1 };
  return { do: 'plan' };
}

// The kept place of a line (js/resume.js), checked: -> the state to go on from, or null. n: the line's length
export function placeState(s, n) {
  if (!s || (s.round !== 'guided' && s.round !== 'memory') || !(s.step <= n)) return null;
  const plies = a => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < n) : []);
  const redo = plies(s.redo);
  return { step: s.step, round: s.round, errors: s.errors || 0, streak: s.streak || 0, redo: redo.length ? redo : null, last: !!s.last,
    weak: plies(s.weak), quizDone: !!s.quizDone, knew: !!s.knew, leadSlips: s.leadSlips || 0, missedHere: !!s.missedHere, slipped: !!s.slipped, plan: !!s.plan };
}
// was he past the very beginning? first: the ply of his first move
export const placeMidway = (s, first) => !!s && (s.plan || s.round !== 'guided' || s.step > first);

// A surprise's answer, by winning chances (%): 'right' as good as the best, 'good' second best but still clearly better, else 'no'
export const surVerdict = (w, best) => (w >= best - 3 ? 'right' : w >= 63 ? 'good' : 'no');

// the trees one Openings row counts (the Open Sicilian is a chapter of White)
export const rowTrees = (T, { white, najdorf }) => (!white.off && !najdorf.off && (T === white || T === najdorf) ? [white, najdorf] : [T]);
