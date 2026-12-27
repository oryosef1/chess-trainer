// The last resort of the coach's reason (js/explain.js), for a bad move whose cost is not on the board in the next moves: a row of
// moves is shown only when it ends with something to see, else the move is told by how it changed the evaluation.
import { Chess } from '../lib/chess.js';
import { VAL, cpFor } from './core.js';
import { winLine, winsSurely } from './facts.js';

const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };

// `pv`: his line from `fen` (the position after my move). `credit`: the piece letter my move took. -> the moves (uci) up to the one where
// it shows: I am mated, material is gone for good, or a pawn of his stands one step from queening where I cannot take it. null: nothing shows.
export function shownLater(fen, pv, me, credit = '') {
  const W = winLine(fen, pv);
  if (W.mated) return W.pv;
  // (`words`: a win winLine can name is one that stands on the board; without it the gain is only something still to come)
  if (W.words && W.gain - (VAL[credit] || 0) >= 1) return exchange(pv, W.pv.length);
  return queening(fen, pv, me);
}
// the cut never stops between a capture and the capture back on the same square
function exchange(pv, n) {
  while (n < pv.length && pv[n].slice(2, 4) === pv[n - 1].slice(2, 4)) n++;
  return pv.slice(0, n);
}
function queening(fen, pv, me) {
  const c = new Chess(fen), him = me === 'w' ? 'b' : 'w', rank = him === 'w' ? '7' : '2', line = [];
  const pawns = () => c.board().flat().filter(p => p && p.type === 'p' && p.color === him && p.square[1] === rank).map(p => p.square);
  const before = new Set(pawns());
  for (const u of (pv || []).slice(0, 12)) { if (!play(c, u)) break; line.push(u); }
  const front = sq => sq[0] + (him === 'w' ? '8' : '1');
  const sq = pawns().find(s => !before.has(s) && !c.get(front(s)) && !c.isAttacked(s, me) && !c.isAttacked(front(s), me));
  if (!sq) return null;
  return line.slice(0, line.map(u => u.slice(2, 4)).lastIndexOf(sq) + 1);
}

// How the move changed the evaluation. `words`: explain.js worseWords() of the same two lines. '' unless the move really scores lower.
export function costLine(san, bestSan, bestLine, afterLine, me, words) {
  if (!bestLine || !afterLine || !(cpFor(bestLine, me) > cpFor(afterLine, me))) return '';
  if (/instead of/.test(words)) return `After ${san} you are ${words}.`;
  return `After ${san} you are still ${words.replace(/^still /, '')}, but a little worse off than after ${bestSan}.`;
}

// A man the win takes still stands after my move with nothing guarding it and my pieces on it: it is not missed yet.
function stillLoose(fen, uci, me, pv) {
  const was = new Chess(fen), now = new Chess(fen), him = me === 'w' ? 'b' : 'w';
  play(now, uci);
  return pv.some((u, i) => {
    const sq = u.slice(2, 4), a = was.get(sq), b = now.get(sq);
    return i % 2 === 0 && a && b && a.color === him && b.color === him && a.type === b.type && now.isAttacked(sq, me) && !now.isAttacked(sq, him);
  });
}

// "h5 misses a move that wins a pawn." when explain.js missedText cannot tell: it counts at fixed depths, which may fall inside an
// exchange; winLine counts where the win stands on the board. Proved by winsSurely, and only when the move made neither forces that
// much itself nor wins anything in the next two moves. Else ''.
export function bestWins(fen, uci, san, me, line, best, prev = '') { // `prev`: the piece he took just before (taking it back wins nothing)
  if (!best || !best.pv || !best.pv.length || !line || best.pv[0] === uci || best.t === 'm') return '';
  const W = winLine(fen, best.pv, 8, prev); // (further on a line gives material back for other things; winsSurely is the proof)
  if (!W.words || W.gain < 1 || winLine(fen, [uci, ...line.pv], 4).words || winsSurely(fen, uci, W.gain + (VAL[prev] || 0))) return '';
  const took = new Chess(fen).get(uci.slice(2, 4)); // (a capture he does not take back at once may be worth as much as the best move wins)
  if (took && W.gain <= VAL[took.type] && line.pv[0].slice(2, 4) !== uci.slice(2, 4)) return '';
  if (cpFor(best, me) - cpFor(line, me) < 60 * Math.min(5, W.gain) || !winsSurely(fen, best.pv[0], W.gain + (VAL[prev] || 0), best.pv)) return '';
  if (stillLoose(fen, uci, me, W.pv)) return '';
  return `${san} misses a move that wins ${W.words}.`;
}
