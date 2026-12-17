// "Analyze from here": the analysis board's moves for the position a screen shows (README, "Analyze from here"). Pure: no DOM, no store.
// A screen gives { start, moves, color }: the moves (UCI) from the start position (or from a set-up position: a puzzle, a lesson)
// up to the position on its board as shown. The analysis board lists them from move 1, so its opening panel can name the opening.
import { Chess } from '../lib/chess.js';

export const START = new Chess().fen();
// a position without its move counters: pieces, side to move, castling, en passant
export const posOf = fen => String(fen).split(' ').slice(0, 4).join(' ');
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch (e) { return null; } };

// The analysis board's arguments: the legal moves from start (a move that does not play ends the list), the position they reach.
// -> { fen: start, moves: [uci], ply: moves.length, color, end: fen after them }
export function anaArgs({ start = START, moves = [], color = 'w' } = {}) {
  let c; try { c = new Chess(start); } catch (e) { c = new Chess(); start = START; }
  const out = [];
  for (const u of moves || []) { const m = typeof u === 'string' && u.length >= 4 ? play(c, u) : null; if (!m) break; out.push(m.from + m.to + (m.promotion || '')); }
  return { fen: start, moves: out, ply: out.length, color: color === 'b' ? 'b' : 'w', end: c.fen() };
}

// A line screen (a tree line, a move card): its moves up to the position on the board, which is the browsed one while he looks back
// through the played moves (at, from the move browser), else the live one (k moves played).
export const lineShown = ({ ucis, k, at = null }) => ucis.slice(0, Math.max(0, Math.min(at == null ? k : at, k)));

// How many of ucis lead from start to the position fen (pieces, side to move, castling, en passant): the first such count, or -1.
export function prefixTo(start, ucis, fen) {
  const want = posOf(fen); let c; try { c = new Chess(start || START); } catch (e) { return -1; }
  if (posOf(c.fen()) === want) return 0;
  for (let i = 0; i < (ucis || []).length; i++) { if (!play(c, ucis[i])) return -1; if (posOf(c.fen()) === want) return i + 1; }
  return -1;
}

// A position from one of his games: the game's moves from move 1 up to it ({ start, moves }), else the position alone.
export function gameLineTo(g, fen) {
  const start = (g && g.startFen) || START, n = g && Array.isArray(g.uci) ? prefixTo(start, g.uci, fen) : -1;
  return n >= 0 ? { start, moves: g.uci.slice(0, n) } : { start: fen, moves: [] };
}

// SAN moves from start, as UCI (stops at the first that does not play)
export function sanToUci(start, sans) {
  const c = new Chess(start || START), out = [];
  for (const s of sans || []) { let m; try { m = c.move(s); } catch (e) { m = null; } if (!m) break; out.push(m.from + m.to + (m.promotion || '')); }
  return out;
}
