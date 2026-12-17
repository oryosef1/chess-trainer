// Calculation puzzles with the line in the head (learning review 2026-12-17; docs/specs/2026-12-16-calculation.md): pure, chess.js only.
// The board keeps the puzzle's start position while he enters a line. Each tap pair (a piece's square, then its target) is read
// against the position after the moves entered so far, which is never shown; the entered moves are listed as text.
// A peek shows that position for 3 seconds and halves the credit for the puzzle.
import { Chess } from '../lib/chess.js';

export const PEEK_MS = 3000;
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });

// the position after the entered moves (uci list) from startFen, or null when one of them is not legal there
export function lineFen(startFen, entered) {
  try { const c = new Chess(startFen); for (const u of entered) play(c, u); return c.fen(); } catch (e) { return null; }
}
// does a piece of the side to move stand on `sq` in the line's position? (a first tap there picks it)
export function canPick(startFen, entered, sq) {
  const f = lineFen(startFen, entered); if (!f) return false;
  const c = new Chess(f), p = c.get(sq); return !!p && p.color === c.turn();
}
// A tap pair from -> to in the line's position: { uci, san } or { error: 'nopiece' | 'illegal' }.
// The king onto his own rook castles that side (as the board does). A promotion takes the piece of `want` when `want` (the solution's
// next move) goes between the same squares, else a queen.
export function tapMove(startFen, entered, from, to, want = null) {
  const f = lineFen(startFen, entered); if (!f) return { error: 'illegal' };
  const c = new Chess(f), p = c.get(from);
  if (!p || p.color !== c.turn()) return { error: 'nopiece' };
  let moves = c.moves({ square: from, verbose: true }).filter(m => m.to === to);
  const t = c.get(to);
  if (!moves.length && p.type === 'k' && t && t.type === 'r' && t.color === p.color) {
    const side = to[0] > from[0] ? 'k' : 'q';
    moves = c.moves({ square: from, verbose: true }).filter(m => m.flags.includes(side));
  }
  if (!moves.length) return { error: 'illegal' };
  const m0 = moves[0], promo = m0.promotion ? (want && want.slice(0, 4) === m0.from + m0.to && want[4] ? want[4] : 'q') : undefined;
  const m = c.move({ from: m0.from, to: m0.to, promotion: promo });
  return { uci: m.from + m.to + (m.promotion || ''), san: m.san };
}
// The rating change for a solved line after a peek: half of the full gain (rounded toward zero). A missed line loses in full, peek or not.
export const peekDelta = (fullDelta, ok, peeked) => (ok && peeked ? Math.trunc(fullDelta / 2) : fullDelta);
