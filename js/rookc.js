// The rook-endgame course (Endgames > Rook endgames): the logic. Pure: no DOM, no store, no engine.
// The lessons are in js/rookcdata.js, the words of the screens in js/rookctext.js, the screens in js/rookcui.js.
//
// Every position of the course has a verdict that comes from the Syzygy tablebase (7 pieces or fewer) or, for bigger positions,
// from Stockfish at depth 24 or more. tools/rookc_build.py asks the lichess tablebase and Stockfish once and keeps the answers in
// data/rookc-tb.json, so the app needs no network. That file is `db`:
//   db.nodes[key]  one position (key = the first four fields of its FEN):
//       c  the side to move's result: 'w' win, 'd' draw, 'l' loss (the 50-move rule counted: a cursed win is a draw)
//       b  the best move there (a defender's longest resistance, an attacker's strongest try in a drawn position, chosen with Stockfish)
//       m  only where the player moves: "e2e4w e2e5d ...": the result for the mover after each legal move
//   db.sf[key]     a position of 8 pieces or more: { cp, depth, best } for the side to move (centipawns)
//   db.cards       "find the move" cards from real games (lesson 'mine')
import { Chess } from '../lib/chess.js';

export const key4 = fen => fen.split(' ').slice(0, 4).join(' ');
export const pieceCount = fen => (fen.split(' ')[0].match(/[a-z]/gi) || []).length;
export const TB_MAX = 7;
export const SF_DEPTH = 24;   // the least depth of a Stockfish verdict kept in the file

const CATS = { w: 'win', d: 'draw', l: 'loss' };
export const catWord = c => CATS[c] || '';
export const flip = c => (c === 'w' ? 'l' : c === 'l' ? 'w' : 'd');
export const sideOf = fen => fen.split(' ')[1];

/* ---------- the cache ---------- */
export const nodeOf = (db, fen) => (db && db.nodes && db.nodes[key4(fen)]) || null;
// the mover's result after a move, from the position's own record: 'w' | 'd' | 'l' | null (not known)
export function moveResult(db, fen, uci) {
  const n = nodeOf(db, fen); if (!n || !n.m) return null;
  for (const t of n.m.split(' ')) if (t.slice(0, -1) === uci) return t.slice(-1);
  return null;
}
export const movesOf = (db, fen) => { const n = nodeOf(db, fen); return n && n.m ? n.m.split(' ').map(t => ({ uci: t.slice(0, -1), c: t.slice(-1) })) : []; };
// the opponent's reply from the cache (the best move of the position), only when it is legal there
export function cachedReply(db, fen) {
  const n = nodeOf(db, fen); if (!n || !n.b) return null;
  try { const c = new Chess(fen); return c.moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === n.b) ? n.b : null; } catch (e) { return null; }
}
export const resultOf = (db, fen) => { const n = nodeOf(db, fen); return n ? n.c : null; };

/* ---------- the goals ----------
   position: { fen, me, task, verdict: 'win' | 'draw', goal, hint?, src: 'tb' | 'sf' }
   goal.type 'promote'  a win: make a queen (or mate, or leave him a bare king) and keep the win
   goal.type 'hold'     a draw: keep every move a draw for goal.moves of your moves, or reach a dead draw (no pawns left on the board)
   a position that is not in the tablebase (src 'sf') is judged by the engine: goal.floor = the least evaluation (centipawns for you) of a held draw */
export const WIN_MAX = 40;    // moves a win may take before it is called too slow
export const HOLD_MOVES = 12;
export const goalOf = P => P.goal || (P.verdict === 'win' ? { type: 'promote', max: WIN_MAX } : { type: 'hold', moves: HOLD_MOVES });

const countOf = (fen, color) => { const out = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }; for (const row of new Chess(fen).board()) for (const x of row) if (x && x.color === color) out[x.type]++; return out; };
export const pawnsOnBoard = fen => { const c = countOf(fen, 'w'), d = countOf(fen, 'b'); return c.p + d.p; };
export const bare = (fen, color) => { const c = countOf(fen, color); return c.p + c.n + c.b + c.r + c.q === 0; };

// What a position says after a move, for the player: 'won' | 'drawn' | 'lost' | null (go on). `moves` = how many moves the player has made.
// A theoretical result: a mate, a stalemate, a bare king, a queen made, a dead draw. The tablebase result of the position is checked apart (see judge).
export function endState(fen, me, goal, { moves = 0, promoted = false } = {}) {
  const c = new Chess(fen);
  if (c.isCheckmate()) return c.turn() === me ? 'lost' : 'won';
  if (c.isStalemate() || c.isInsufficientMaterial()) return 'drawn';
  if (c.isDraw()) return 'drawn';
  const him = me === 'w' ? 'b' : 'w';
  if (goal.type === 'promote') {
    if (promoted) return 'won';
    if (bare(fen, him)) return 'won';
    if (bare(fen, me) && !bare(fen, him)) return 'lost';
    return null;
  }
  if (goal.type === 'hold' || goal.type === 'holdsf') {
    if (moves >= (goal.moves || HOLD_MOVES)) return 'drawn';
    return null;
  }
  return null;
}

// A dead draw reached early in a hold: no pawns left for either side, and the tablebase calls it a draw (rook against rook, and so on)
export function deadDraw(db, fen, goal) {
  if (goal.type !== 'hold') return false;
  return pawnsOnBoard(fen) === 0 && resultOf(db, fen) === 'd';
}

// The verdict of the player's move: { v: 'w'|'d'|'l'|null, ok: bool|null }. ok null = not in the cache (ask the engine).
export function judgeMove(db, fen, uci, P) {
  const v = moveResult(db, fen, uci);
  if (v == null) return { v: null, ok: null };
  const want = P.verdict === 'win' ? 'w' : 'd';
  return { v, ok: v === 'w' || (want === 'd' && v === 'd') };
}

/* ---------- the course: progress ---------- */
// progress per lesson, in S.meta.rookc[id] = { seen: 1, ok: [0, 2], first: [0], at: ms }: the practice positions solved, and those solved on the first try
export const lessonState = (prog, L) => {
  const p = (prog && prog[L.id]) || {}, n = L.practice.length, ok = (p.ok || []).filter(i => i < n).length;
  return { seen: !!p.seen, ok, n, done: ok >= n, first: (p.first || []).length, at: p.at || 0 };
};
export const nextLesson = (lessons, prog) => lessons.find(L => !lessonState(prog, L).done) || null;
export const doneCount = (lessons, prog) => lessons.filter(L => lessonState(prog, L).done).length;
export const solvedCount = (lessons, prog) => lessons.reduce((a, L) => a + lessonState(prog, L).ok, 0);
export const markSeen = (prog, id, now = Date.now()) => { const p = (prog[id] ||= { ok: [], first: [] }); p.seen = 1; p.at = now; return prog; };
export function markSolved(prog, id, idx, firstTry, now = Date.now()) {
  const p = (prog[id] ||= { ok: [], first: [] });
  p.seen = 1; p.at = now;
  if (!p.ok.includes(idx)) p.ok.push(idx);
  if (firstTry && !p.first.includes(idx)) p.first.push(idx);
  return prog;
}

// A line of moves (space-separated UCI) played from a FEN: the positions after each move, or null if a move is illegal
export function walk(fen, uciLine) {
  const c = new Chess(fen), out = [fen];
  for (const u of uciLine.split(' ').filter(Boolean)) {
    try { if (!c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' })) return null; } catch (e) { return null; }
    out.push(c.fen());
  }
  return out;
}
