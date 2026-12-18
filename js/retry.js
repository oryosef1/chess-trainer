// The game review's Retry: is the move he tried good enough? No DOM; the engine is given (gradeMove's `search`).
// Right when his move is within 5 win % of the best line, the same rule as goodMoves (js/core.js), with both values from one search:
// the stored lines when they hold his move, else one search of his move and the best one together to the same depth (js/engine.js
// retryDepth()). A move that mates is right; a stalemate counts as a draw (50 %). A failed search is "couldn't check", never wrong.
import { winFor } from './core.js';

export const TOL = 5;
// the same move: from and to squares, and the promotion piece (a queen when none is named)
export const sameMove = (a, b) => !!a && !!b && a.slice(0, 4) === b.slice(0, 4) && (a[4] || 'q') === (b[4] || 'q');

// -> { right: true | false | null (not known: search, or the search failed), tried, best, after, from }
// Both values of a comparison always come from one search, so they are at the same depth (the Retry review, 2026-12-18):
// lines: the stored lines of the position (one search, best first): his move's value when they hold it, and both lines reach `floor`
// (their depth, dp; a line without one counts as 0); pair: the lines of the search of his move and the best one together (multipv 2,
// searchmoves, one depth); end: 'mate' | 'draw' | null after his move.
// after: the line after his move (its first move is his opponent's best reply), for the board's arrow and the sentence why.
export function gradeTry({ uci, me, lines = [], pair = null, end = null, floor = 0, tol = TOL }) {
  let tried = null, best = null, after = null, from = null;
  const s = lines.find(l => l && l.pv && sameMove(l.pv[0], uci));
  if (end === 'mate') { tried = 100; best = 100; from = 'end'; }
  else if (end === 'draw') { if (lines.length) { tried = 50; best = Math.max(50, winFor(lines[0], me)); from = 'end'; } } // (nothing stored: what the draw is worth is searched)
  // (his move is the stored best itself: right at any depth)
  else if (s && (s === lines[0] || ((lines[0].dp || 0) >= floor && (s.dp || 0) >= floor))) { tried = winFor(s, me); best = winFor(lines[0], me); after = { ...s, pv: s.pv.slice(1) }; from = 'stored'; }
  else if (pair && pair.length) {
    const t = pair.find(l => l && l.pv && sameMove(l.pv[0], uci)), b = pair.find(l => l && l.pv && !sameMove(l.pv[0], uci));
    if (t && b) { tried = winFor(t, me); best = winFor(b, me); after = { ...t, pv: t.pv.slice(1) }; from = 'search'; }
  }
  if (tried == null) return { right: null, tried: null, best: null, after: null, from: null };
  return { right: Math.max(best, tried) - tried <= tol, tried, best: Math.max(best, tried), after, from };
}

// The whole grading: the stored lines when they hold his move, else one search of his move and the best one together (the stored best, or
// the best of a first search when nothing is stored), to `depth` within `movetime` ms, and again to `floor` when that came back shallower.
// Stored lines shallower than `floor` (an old quick pass) are searched again the same way.
// search(fen, opts) is the engine's (js/engine.js search). A search that fails or comes back empty gives right: null ("couldn't check").
export async function gradeMove({ fen, uci, me, lines = [], end = null, search, depth = 14, floor = 12, movetime = 1500 }) {
  const g0 = gradeTry({ uci, me, lines, end, floor }); if (g0.right != null) return { ...g0, depth: Math.min(lines[0] ? lines[0].dp || 0 : 0, ...lines.filter(l => l.pv && sameMove(l.pv[0], uci)).map(l => l.dp || 0)) };
  try {
    let best = lines.length && lines[0].pv && lines[0].pv[0] ? lines[0].pv[0] : null;
    if (!best) { // nothing stored: the best move first, then his move against it
      const r0 = await search(fen, { depth, movetime, multipv: 3 });
      if (!r0 || !r0.l || !r0.l.length) return { ...g0, depth: 0 };
      const g1 = gradeTry({ uci, me, lines: r0.l, end, floor }); if (g1.right != null) return { ...g1, from: 'search', depth: r0.l[0].dp || 0 };
      best = r0.l[0].pv[0];
    }
    const only = [best, uci];
    let r = await search(fen, { depth, movetime, multipv: 2, only });
    const dOf = x => (x && x.l && x.l.length === 2 ? Math.min(...x.l.map(l => l.dp || 0)) : 0);
    if (r && r.l && r.l.length === 2 && dOf(r) < floor) r = await search(fen, { depth: floor, multipv: 2, only });
    return { ...gradeTry({ uci, me, pair: r && r.l }), depth: dOf(r) };
  } catch (e) { return { ...g0, depth: 0, error: String(e && e.message || e) }; }
}

// his retry moments: the plies where he played an inaccuracy or worse (the review's labels, one per ply)
export const RETRY_LABELS = ['inaccuracy', 'mistake', 'miss', 'blunder'];
export const retryPlies = (labels, me) => labels.map((L, p) => (L && L.color === me && RETRY_LABELS.includes(L.label) ? p : -1)).filter(p => p >= 0);
// the next one after ply p (null at the end)
export const nextPly = (plies, p) => { const n = plies.find(x => x > p); return n == null ? null : n; };
// the one to go to from the move shown (cur moves played): the first at or after it, else the last before it
export const nearestPly = (plies, cur) => { const at = plies.find(x => x >= cur - 1); return at != null ? at : plies.length ? plies[plies.length - 1] : null; };
