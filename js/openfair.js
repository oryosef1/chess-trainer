// Fairness while learning an opening line. No DOM; the engine is given (`search`).
// 1. A move that is not the line's is not a miss when it is fine (alsoGood): learning, review, sparring and the questions alike.
// 2. What comes after a run from memory (nextRun). 3. The place he left a line at (placeState, placeMidway).
// 4. How a surprise's answer is called (surVerdict). 5. The trees one Openings row counts (rowTrees).
// 6. What he already knows of a line he is learning (knownMoves, knownStart, newPlies).
import { Chess } from '../lib/chess.js';
import { gradeMove, TOL, LIMIT } from './retry.js';
import { posKey, walkPiece } from './cards.js';
import { captureNet, winFor, VAL } from './core.js';
import { isOld } from './openreset.js';

export const ALSO_TOL = TOL;  // at most this much win chance below the line's move: the app's one "Also good" rule
export const TRANS_TOL = 7;   // his move order swap (the same position two moves later): anything that is not a mistake (the app's rule)
export const ALSO_MS = 1500;  // how long the engine is given to think about his move (the wait for it is js/retry.js LIMIT, its start apart)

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

// The moves a line's own question calls fine besides its answer (quiz.fine in the trees' data), at the very position it asks about,
// whichever line brought him there. pieces: the lines of the trees.
export function namedFine(pieces, fen, san) {
  const key = posKey(fen);
  return pieces.some(Q => {
    if (!Q.quiz || !Q.quiz.fine || !Q.quiz.fine.includes(san)) return false;
    const c = new Chess();
    for (const m of Q.moves.split(' ')) {
      if (m === Q.quiz.before && posKey(c) === key) return true;
      try { c.move(m); } catch (e) { break; }
    }
    return false;
  });
}

// The one rule for a move that is not the line's (the guided round, from memory, reviews, sparring and the questions all ask here):
// -> true only when `san` is fine: a line's question says so (namedFine), or it is known to be as good as the line's move moves[ply];
// false for a worse move, null when it cannot be told (no engine, it failed, or too slow): that is not a miss, nothing is graded for it
// Once a move was called good here it stays good for the visit: a second, noisier look never takes it back.
const saidGood = new Map();
// A move the engine passes may still let him take something. -> the captures of his, after my move `his`, that come out ahead on the board (the
// exchange on that square played out, what my move took counted), when after the line's move `theirs` none of his comes out as far ahead:
// [{ uci, sq }], the biggest first. his, theirs: chess.js moves from `fen`.
export function letsTake(fen, his, theirs) {
  const after = m => { const c = new Chess(fen); c.move(m.san); return c; };
  const caps = (c, took) => c.moves({ verbose: true }).filter(m => m.captured)
    .map(m => ({ uci: m.lan, sq: m.to, n: captureNet(c.fen(), m.lan) - (took ? VAL[took] : 0) })).filter(x => x.n >= 1).sort((a, b) => b.n - a.n);
  const had = Math.max(0, ...caps(after(theirs), theirs.captured).map(x => x.n));
  return caps(after(his), his.captured).filter(x => x.n > had).map(({ uci, sq }) => ({ uci, sq }));
}
// Which of those the engine also plays: his best answer in its line (`reply`: the line after my move), or a capture that another search of the two
// finds as good as that answer (within ALSO_TOL: 5.Bc4 Nxe4 and 5...e6 are level). -> the square, or ''
async function takenSquare(fen, his, theirs, reply, search, ms) {
  const best = reply && reply.pv && reply.pv[0];
  if (!best) return '';
  const caps = letsTake(fen, his, theirs), hit = caps.find(x => x.uci === best);
  if (hit || !caps.length) return hit ? hit.sq : '';
  const c = new Chess(fen); c.move(his.san);
  const cap = caps[0], him = c.turn();
  let timer;
  try {
    const r = await Promise.race([search(c.fen(), { multipv: 2, only: [cap.uci, best], depth: 16, movetime: ms }), new Promise(res => { timer = setTimeout(() => res(null), ms + 200); })]);
    const of = u => r && r.l && r.l.find(l => l.pv && l.pv[0] === u && (l.dp || 0) >= 14);
    const a = of(cap.uci), b = of(best);
    return a && b && winFor(a, him) >= winFor(b, him) - ALSO_TOL ? cap.sq : '';
  } catch (e) { return ''; } finally { clearTimeout(timer); }
}

// -> false (a miss) | true (as good) | { takes: square } (as good by the engine only, but he can take something there: takenSquare)
// | null (couldn't check: no engine, a search that failed, or not done within `total`: never a miss). search: js/engine.js grading().
export async function alsoGood({ lines, side, moves, ply, san, pieces = [], search = null, movetime = ALSO_MS, total = LIMIT }) {
  const c = new Chess();
  let fen, his, theirs, mate;
  try {
    for (let i = 0; i < ply; i++) c.move(moves[i]);
    fen = c.fen();
    theirs = c.move(moves[ply]); c.undo();
    his = c.move(san); mate = c.isCheckmate();
  } catch (e) { return false; }
  if (his.lan === theirs.lan) return false;
  if (namedFine(pieces, fen, his.san)) return true;
  const t = transposes({ lines, moves, ply, san: his.san });
  if (t === 'now') return true;
  const seen = `${fen} ${his.lan} ${theirs.lan}`;
  if (saidGood.has(seen)) return saidGood.get(seen);
  if (!search) return null;
  try {
    const g = await gradeMove({ fen, uci: his.lan, me: side, lines: [{ pv: [theirs.lan] }], end: mate ? 'mate' : null, search,
      depth: 16, floor: 14, movetime, total, tol: t ? TRANS_TOL : ALSO_TOL });
    if (g.right !== true) return g.right; // false: a worse move; null: not told
    const takes = await takenSquare(fen, his, theirs, g.after, search, 700), said = takes ? { takes } : true;
    saidGood.set(seen, said);
    return said;
  } catch (e) { return null; }
}

// After a run from memory. errors: its slips; missed: the plies still wrong at their last try; knew: he said he remembers the line.
// -> { do: 'plan' | 'relearn' | 'redo' (plies) }: a missed move comes again until it is right once without help; then the plan, with no
// run of the whole line after it
export function nextRun({ errors = 0, missed = [], knew = false }) {
  if (knew && errors) return { do: 'relearn' };
  return missed.length ? { do: 'redo', plies: [...missed].sort((a, b) => a - b) } : { do: 'plan' };
}

// The kept place of a line (js/resume.js), checked: -> the state to go on from, or null. n: the line's length
export function placeState(s, n) {
  if (!s || (s.round !== 'guided' && s.round !== 'memory') || !(s.step <= n)) return null;
  const plies = a => (Array.isArray(a) ? a.filter(x => Number.isInteger(x) && x >= 0 && x < n) : []);
  const redo = plies(s.redo);
  return { step: s.step, round: s.round, errors: s.errors || 0, redo: redo.length ? redo : null,
    weak: plies(s.weak), quizDone: !!s.quizDone, knew: !!s.knew, missedHere: !!s.missedHere, slipped: !!s.slipped, plan: !!s.plan };
}
// was he past the very beginning? first: the ply of his first move
export const placeMidway = (s, first) => !!s && (s.plan || s.round !== 'guided' || s.step > first);

// A surprise's answer, by winning chances (%): 'right' as good as the best, 'good' second best but still clearly better, else 'no'
export const surVerdict = (w, best) => (w >= best - 3 ? 'right' : w >= 63 ? 'good' : 'no');

// the trees one Openings row counts (the Open Sicilian is a chapter of White)
export const rowTrees = (T, { white, najdorf }) => (!white.off && !najdorf.off && (T === white || T === najdorf) ? [white, najdorf] : [T]);

// The moves he knows as one colour: a position and his move there that a learned card of any of these trees has, or a line he has learned there
// plays (a gambit's first moves have no cards of their own). What he learned before an opening was started over does not count.
// trees: [{ reg (CD.buildRegistry), cards, lines: [the lines learned], learnedAt(line), resetAt (null: never started over) }]; mine: 0 White, 1 Black
export const moveKey = (pos, san) => pos + ' ' + san;
export function knownMoves(trees, mine) {
  const known = new Set();
  for (const { reg, cards = {}, lines = [], learnedAt = () => null, resetAt = null } of trees) {
    const counts = x => resetAt == null || !isOld(x, resetAt);
    for (const [id, c] of Object.entries(cards)) { const x = reg.cards.get(id); if (x && counts(c)) known.add(moveKey(x.pos, x.san)); }
    for (const P of lines) {
      if (!counts({ learnedAt: learnedAt(P) })) continue;
      const { pos } = walkPiece(P), m = P.moves.split(' ');
      for (let n = mine; n < m.length; n += 2) known.add(moveKey(pos[n], m[n]));
    }
  }
  return known;
}
// -> the ply of his first move of the line that he does not know. All of them known: his last one (there is always one to teach).
export function knownStart(P, mine, known) {
  const { pos } = walkPiece(P), m = P.moves.split(' ');
  let n = mine;
  while (n + 2 < m.length && known.has(moveKey(pos[n], m[n]))) n += 2;
  return n;
}

// The moves a lesson asks, from knownStart on: those he does not know, at least the last one. -> plies
export function newPlies(P, mine, known) {
  const { pos } = walkPiece(P), m = P.moves.split(' '), out = [];
  for (let n = knownStart(P, mine, known); n < m.length; n += 2) if (!known.has(moveKey(pos[n], m[n]))) out.push(n);
  if (!out.length) out.push(m.length - 1 - ((m.length - 1 - mine) % 2));
  return out;
}
