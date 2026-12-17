// What the app says about a position must be true on the board (fixes T2-T4, G5, G6 of the 2026-12-17 bug hunt). Pure: chess.js and core.js only.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, captureNet, pvLoss, winFor } from './core.js';

// How a win chance (0..100) is worded.
export const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
export const standWord = w => w >= 75 ? 'winning' : w >= 63 ? 'clearly better' : w >= 54.6 ? 'a bit better' : w > 45.4 ? 'about equal' : w > 37 ? 'a bit worse' : w > 25 ? 'clearly worse' : 'losing';

// The sentence for a move that cost win chance (w0 before, w1 after, for the player). "Throws away your advantage" only when he had one
// and the wording changes; the same wording says what the numbers say.
export function dropLine(san, w0, w1) {
  const a = standWord(w0), b = standWord(w1), p0 = Math.round(w0), p1 = Math.round(w1);
  if (w0 >= 54.6) return a === b ? `${san}: you are still ${a}, but your winning chances fall from ${p0}% to ${p1}%.` : `${san} throws away your advantage: you go from ${a} to ${b}.`;
  return a === b ? `${san} makes your position worse: your chances fall from ${p0}% to ${p1}%.` : `${san} makes your position worse: from ${a} to ${b}.`;
}

// The blunder check: what the engine's best line (`top`, for the side to move after my move; `after` is that position) takes from `color`.
// -> { mate: true, sq } | { sq, piece, line } | null. A piece is named only when his first capture of it really wins material (the retake counted).
export function dangerOf(after, top, color) {
  const c = new Chess(after);
  if (top.t === 'm' && winFor(top, color) < 50) { for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return { mate: true, sq: p.square }; return null; }
  if (pvLoss(after, top.pv, color).loss < 1) return null;
  const sans = [];
  for (const u of top.pv.slice(0, 3)) {
    const fen = c.fen(); let m;
    try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; }
    sans.push(m.san);
    if (m.color !== color && m.captured) {
      const p = new Chess(after).get(m.to); // a piece of yours that stands there now (not one that moves there later in the line)
      if (p && p.color === color && captureNet(fen, u) >= 1) return { sq: m.to, piece: PIECE_NAME[p.type] || 'piece', line: sans.slice() };
      break;
    }
  }
  return null;
}

// "winning the queen on d1" only when the capture really wins it (the retake counted); '' otherwise. `fen` is the position with the capturer to move.
export function winningWords(fen, uci) {
  try {
    const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    return m && m.captured && captureNet(fen, uci) >= 1 ? `, winning the ${PIECE_NAME[m.captured]} on ${m.to}` : '';
  } catch (e) { return ''; }
}

// "Find his reply" asks for his best answer to my blunder, and its box explains his reply. A missed win is explained from the position before my move
// (what I should have played), so those events are not for this drill (D3).
export const refuteOk = e => e.sev === 'blunder' && !!e.visible && e.kind !== 'missed';
