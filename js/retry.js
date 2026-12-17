// The game review's Retry: is the move he tried good enough? Pure (no DOM, no engine): js/app.js gives it the lines it has.
// Right when his move is within 5 win % of the best line, the same rule as goodMoves (js/core.js). His move's value comes from the
// stored lines of the position first, then from the game itself when he plays his game move again, then from one search of his move
// alone (searchmoves). A move that mates is right; a stalemate counts as a draw (50 %).
import { winFor } from './core.js';

export const TOL = 5;
// the same move: from and to squares, and the promotion piece (a queen when none is named)
export const sameMove = (a, b) => !!a && !!b && a.slice(0, 4) === b.slice(0, 4) && (a[4] || 'q') === (b[4] || 'q');

// -> { right: true | false | null (not known yet: search his move), tried, best, after, from }
// lines: the stored lines of the position (White's view, best first); gameMove/gameAfter: the move he played in the game and the best
// line after it; focus: the engine's line for his move alone; end: 'mate' | 'draw' | null after his move.
// after: the line after his move (its first move is his opponent's best reply), for the board's arrow and the sentence why.
export function gradeTry({ uci, me, lines = [], gameMove = null, gameAfter = null, focus = null, end = null, tol = TOL }) {
  const best = lines.length ? winFor(lines[0], me) : null;
  let tried = null, after = null, from = null;
  if (end === 'mate') { tried = 100; from = 'end'; }
  else if (end === 'draw') { tried = 50; from = 'end'; }
  else {
    const s = lines.find(l => l && l.pv && sameMove(l.pv[0], uci));
    if (s) { tried = winFor(s, me); after = { ...s, pv: s.pv.slice(1) }; from = 'stored'; }
    else if (gameAfter && sameMove(gameMove, uci)) { tried = winFor(gameAfter, me); after = gameAfter; from = 'game'; }
    else if (focus && focus.pv && sameMove(focus.pv[0], uci)) { tried = winFor(focus, me); after = { ...focus, pv: focus.pv.slice(1) }; from = 'search'; }
  }
  if (tried == null) return { right: null, tried: null, best, after: null, from: null };
  const top = best == null ? tried : best;
  return { right: top - tried <= tol, tried, best: top, after, from };
}

// his retry moments: the plies where he played an inaccuracy or worse (the review's labels, one per ply)
export const RETRY_LABELS = ['inaccuracy', 'mistake', 'miss', 'blunder'];
export const retryPlies = (labels, me) => labels.map((L, p) => (L && L.color === me && RETRY_LABELS.includes(L.label) ? p : -1)).filter(p => p >= 0);
// the next one after ply p (null at the end)
export const nextPly = (plies, p) => { const n = plies.find(x => x > p); return n == null ? null : n; };
// the one to go to from the move shown (cur moves played): the first at or after it, else the last before it
export const nearestPly = (plies, cur) => { const at = plies.find(x => x >= cur - 1); return at != null ? at : plies.length ? plies[plies.length - 1] : null; };
