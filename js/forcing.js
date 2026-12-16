// The checks and captures a side has (pure, chess.js only). Used by drill B ("Forcing moves first") and by the blunder check.
import { Chess } from '../lib/chess.js';

// -> [{ uci, san, from, to, check, capture }] for the side to move in `fen`: every legal move that gives check
// (also mate) or takes something (also en passant and a capture that promotes), sorted by uci.
export function forcingMoves(fen) {
  const c = new Chess(fen), out = [];
  for (const m of c.moves({ verbose: true })) {
    const check = /[+#]/.test(m.san), capture = !!m.captured;
    if (!check && !capture) continue;
    out.push({ uci: m.from + m.to + (m.promotion || ''), san: m.san, from: m.from, to: m.to, check, capture });
  }
  return out.sort((a, b) => a.uci < b.uci ? -1 : a.uci > b.uci ? 1 : 0);
}
// The same moves without promotion letters, one entry per from-to (what a tap on the board gives).
export function forcingPairs(fen) {
  return [...new Set(forcingMoves(fen).map(m => m.from + m.to))].sort();
}
