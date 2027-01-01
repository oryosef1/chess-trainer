// Is a puzzle ABOUT its lesson? One detector per lesson theme (js/lessons.js), written from the lesson's own definition: the motif is on the
// board in the solver's first or second move, and what is won comes from it. Lichess tags the whole line, so a tag alone proves nothing.
// Pure: a puzzle row [id, fen before his move, "his-move reply ...", rating, themes] in, no engine, no files. Strict on purpose: a case that
// is not clear is left out (each lesson has hundreds of puzzles to choose from). tools/puzzle_lessons.mjs adds what only an engine can say.
//   detect(theme, row) -> null | { at: 0 | 1 } (the solver's first or second move)
import { Chess } from '../lib/chess.js';

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const worth = t => (t === 'k' ? 100 : VAL[t]); // as a target: the king is worth everything
const other = s => (s === 'w' ? 'b' : 'w');
const fileOf = s => s.charCodeAt(0) - 97, rankOf = s => +s[1] - 1;
const sqAt = (f, r) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? 'abcdefgh'[f] + (r + 1) : null);
const uciOf = m => m.from + m.to + (m.promotion || '');
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const DIRS = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]] };
DIRS.q = [...DIRS.r, ...DIRS.b];
const JUMPS = { n: [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]], k: DIRS.q };
const slider = t => t === 'r' || t === 'b' || t === 'q';

/* ---------- the board ---------- */
export const pieces = c => { const out = []; for (const row of c.board()) for (const p of row) if (p) out.push(p); return out; }; // { square, type, color }
export const material = (c, color) => pieces(c).reduce((a, p) => a + (p.color === color ? VAL[p.type] : -VAL[p.type]), 0);
const kingOf = (c, color) => pieces(c).find(p => p.type === 'k' && p.color === color).square;
const attackers = (c, sq, color) => c.attackers(sq, color);
// the squares the piece on `sq` attacks (a slider stops at the first piece, of either colour)
export function attacks(c, sq) {
  const p = c.get(sq); if (!p) return [];
  const f = fileOf(sq), r = rankOf(sq), out = [];
  if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; for (const df of [-1, 1]) { const s = sqAt(f + df, r + d); if (s) out.push(s); } return out; }
  if (JUMPS[p.type]) { for (const [df, dr] of JUMPS[p.type]) { const s = sqAt(f + df, r + dr); if (s) out.push(s); } return out; }
  for (const [df, dr] of DIRS[p.type]) for (let k = 1; k < 8; k++) { const s = sqAt(f + df * k, r + dr * k); if (!s) break; out.push(s); if (c.get(s)) break; }
  return out;
}
// the squares strictly between two squares on one line; null when they are not on one. kind: 'r' (rank, file) or 'b' (diagonal)
export function between(a, b) {
  const df = fileOf(b) - fileOf(a), dr = rankOf(b) - rankOf(a);
  if ((!df && !dr) || (df && dr && Math.abs(df) !== Math.abs(dr))) return null;
  const n = Math.max(Math.abs(df), Math.abs(dr)), out = [];
  for (let k = 1; k < n; k++) out.push(sqAt(fileOf(a) + Math.sign(df) * k, rankOf(a) + Math.sign(dr) * k));
  return out;
}
const lineKind = (a, b) => (between(a, b) === null ? null : fileOf(a) === fileOf(b) || rankOf(a) === rankOf(b) ? 'r' : 'b');
const movesOnLine = (type, a, b) => { const k = lineKind(a, b); return !!k && (type === 'q' || type === k); };
const near = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

// What the side to move wins on `sq` by the best exchange there (0: nothing). Legal captures only, the cheapest first.
export function see(c, sq) {
  const caps = c.moves({ verbose: true }).filter(m => m.to === sq && m.captured);
  if (!caps.length) return 0;
  caps.sort((a, b) => worth(a.piece) - worth(b.piece));
  const m = caps[0];
  c.move({ from: m.from, to: m.to, promotion: m.promotion });
  const v = VAL[m.captured] + (m.promotion ? VAL[m.promotion] - 1 : 0) - see(c, sq);
  c.undo();
  return Math.max(0, v);
}
// the same position with the other side to move (null when that is no position: the side that passed is in check)
export function passed(c) {
  if (c.inCheck()) return null;
  const f = c.fen().split(' '); f[1] = other(f[1]); f[3] = '-';
  try { return new Chess(f.join(' ')); } catch (e) { return null; }
}
const clone = (c, edit) => { const d = new Chess(c.fen()); edit(d); return d; };
export const mates = c => c.moves({ verbose: true }).filter(m => m.san.endsWith('#'));

/* ---------- a puzzle, played out ---------- */
// P[i]: the position before the solver's move number i counts from the puzzle's start: m[0] solver, m[1] reply, m[2] solver ...
// pre: the position before his mistake (`setup`)
export function read(row) {
  const [id, fen, moves, rating, themes] = row, line = moves.split(' ');
  const c = new Chess(fen), pre = new Chess(fen), setup = play(c, line[0]);
  const me = c.turn(), him = other(me), P = [new Chess(c.fen())], m = [];
  for (const u of line.slice(1)) { m.push(play(c, u)); P.push(new Chess(c.fen())); }
  const end = P[P.length - 1];
  return { id, rating, themes: themes.split(' '), pre, setup, me, him, P, m, end, move: +fen.split(' ')[5], mate: end.isCheckmate() };
}
// What the solver is ahead by at the end of the line against the position before his mistake, after his best taking back.
export function netGain(A) {
  if (A._net !== undefined) return A._net;
  let back = 0;
  if (!A.end.isGameOver() && A.end.turn() === A.him) for (const t of new Set(A.end.moves({ verbose: true }).filter(x => x.captured).map(x => x.to))) back = Math.max(back, see(A.end, t));
  return (A._net = material(A.end, A.me) - material(A.pre, A.me) - back);
}
const wins = (A, n = 2) => A.mate || netGain(A) >= n;
// what is won from the position before the solver's move i on: a motif at his second move has to win something itself
const gainFrom = (A, i) => netGain(A) - (material(A.P[i], A.me) - material(A.pre, A.me));
const solverAt = A => [0, 2].filter(i => i < A.m.length);       // the first and the second solver move
// follow the piece standing on `sq` after move `from` of the line: the later solver move that takes it, or -1
function taken(A, sq, from) {
  let at = sq;
  for (let j = from; j < A.m.length; j++) {
    const x = A.m[j];
    if (j % 2 === 0) { if (x.captured && (x.to === at || (x.flags.includes('e') && sqAt(fileOf(x.to), rankOf(x.from)) === at))) return j; }
    else if (x.from === at) at = x.to;
  }
  return -1;
}
// the same when the piece must still be standing on `sq` when it is taken
const takenThere = (A, sq, from) => { const j = taken(A, sq, from); return j >= 0 && A.m[j].to === sq && !A.m.slice(from, j).some((x, k) => (from + k) % 2 === 1 && x.from === sq) ? j : -1; };
// the piece on `sq` cannot be won by him: he has no exchange there that gains more than what just came with the move
const safeAfter = (c, sq, got = 0) => see(c, sq) <= got;

/* ---------- pins ---------- */
// his pieces held by my sliders: { s: my slider, x: his pinned piece, y: what stands behind, abs: the king }
export function pinsOn(c, me) {
  const out = [];
  for (const S of pieces(c)) {
    if (S.color !== me || !slider(S.type)) continue;
    for (const [df, dr] of DIRS[S.type]) {
      let X = null;
      for (let k = 1; k < 8; k++) {
        const s = sqAt(fileOf(S.square) + df * k, rankOf(S.square) + dr * k); if (!s) break;
        const p = c.get(s); if (!p) continue;
        if (p.color === me) break;
        if (!X) { if (p.type === 'k') break; X = { ...p, square: s }; continue; }
        // behind it: the king, or a queen or rook that he would lose (worth more than my slider, or not defended)
        if (p.type === 'k' || (worth(p.type) > worth(X.type) && VAL[p.type] >= 5 && (VAL[p.type] > VAL[S.type] || !attackers(c, s, p.color).length))) out.push({ s: S, x: X, y: { ...p, square: s }, abs: p.type === 'k' });
        break;
      }
    }
  }
  return out;
}
const pinKey = p => `${p.s.square}${p.x.square}${p.y.square}`;

/* ---------- which motif it is ---------- */
const promoted = A => A.m.some((y, j) => !(j % 2) && y.promotion);
// another of my pieces, behind the one that moved, now hits something of his: a discovered attack or check
function uncovered(A, i, any = false) { // any: also on a piece that is defended and worth no more
  const x = A.m[i], before = A.P[i], c = A.P[i + 1];
  for (const S of pieces(c)) {
    if (S.color !== A.me || !slider(S.type) || S.square === x.to) continue;
    const old = attacks(before, S.square);
    for (const t of attacks(c, S.square)) {
      const T = c.get(t);
      if (!T || T.color !== A.him || old.includes(t) || !(between(S.square, t) || []).includes(x.from)) continue;
      if (T.type === 'k' || (VAL[T.type] >= 3 && (any || VAL[T.type] > VAL[S.type] || !attackers(c, t, A.him).length))) return true;
    }
  }
  return false;
}
// the move makes a pin that counts: on a queen, or the pinned piece is taken later
function newPin(A, i) {
  const had = new Set(pinsOn(A.P[i], A.me).map(pinKey));
  return pinsOn(A.P[i + 1], A.me).some(p => !had.has(pinKey(p)) && VAL[p.x.type] >= 3 && (p.x.type === 'q' || taken(A, p.x.square, i + 1) >= 0));
}
// the moved piece hits his queen, and the queen is lost: a trap, a skewer or a pin by another name
function queenHit(A, i) {
  const c = A.P[i + 1], at = A.m[i].to;
  if (c.inCheck()) return false;
  return attacks(c, at).some(s => c.get(s)?.color === A.him && c.get(s).type === 'q' && taken(A, s, i + 1) >= 0);
}
// the first move is a skewer by another name: a rook, bishop or queen hits his queen or rook, and behind it (past a pawn) stands another piece
function skewersFirst(A) {
  const x = A.m[0], c = A.P[1];
  if (!slider(x.promotion || x.piece)) return false;
  return pieces(c).some(V => V.color === A.him && worth(V.type) > VAL[x.promotion || x.piece] && attacks(c, x.to).includes(V.square) &&
    pieces(c).some(W => W.color === A.him && W !== V && W.square !== V.square && (W.type === 'k' || VAL[W.type] >= 3) &&
      (between(x.to, W.square) || []).includes(V.square) && movesOnLine(x.promotion || x.piece, x.to, W.square) &&
      between(x.to, W.square).every(s => s === V.square || !c.get(s) || (c.get(s).color === A.him && c.get(s).type === 'p'))));
}
// what the next move takes has no safe square after this one: the piece is trapped
function trapsIt(A, i) {
  const c = A.P[i + 1], nx = A.m[i + 2], V = nx && c.get(nx.to);
  if (!V || V.color !== A.him || VAL[V.type] < 5) return false;
  return c.moves({ verbose: true }).filter(y => y.from === nx.to).every(y => {
    c.move({ from: y.from, to: y.to, promotion: y.promotion });
    const lost = see(c, y.to) - (y.captured ? VAL[y.captured] : 0);
    c.undo();
    return lost >= 2;
  });
}
// a pawn of mine reaches the seventh rank later in the line: the passed pawn is the point
const runsOn = A => A.m.some((y, j) => j && !(j % 2) && y.piece === 'p' && (A.me === 'w' ? rankOf(y.to) >= 6 : rankOf(y.to) <= 1));
const queenChecks = A => A.m.filter((y, j) => !(j % 2) && y.piece === 'q' && /[+#]/.test(y.san)).length;
// the first capture comes with check and a second piece falls later: the check was the point (a fork, a skewer), not the loose piece
const winsMore = (A, i) => A.P[i + 1].inCheck() && A.m.some((y, j) => j > i && !(j % 2) && y.captured && VAL[y.captured] >= 3 && y.to !== A.m[j - 1].to);

/* ---------- the detectors ---------- */
// each: (A, i) -> true when the motif is on the board at the solver's move i (0 or 2) and the win comes from it
const D = {};

// One piece attacks two things at once, and he can only save one: the piece that moved attacks two targets, is not simply taken, and takes one
// of them next move.
D.fork = (A, i) => {
  const x = A.m[i], c = A.P[i + 1], F = x.promotion || x.piece, at = x.to;
  if (!safeAfter(c, at, x.captured ? VAL[x.captured] - 1 : 0)) return false;
  const T = attacks(c, at).filter(s => {
    const p = c.get(s);
    return p && p.color === A.him && (p.type === 'k' || (VAL[p.type] >= 3 && (VAL[p.type] > VAL[F] || !attackers(c, s, A.him).length)));
  });
  if (F === 'k') return false;
  if (T.length < 2) return false;
  const nx = A.m[i + 2];
  if (!nx || nx.from !== at || !nx.captured || !T.includes(nx.to)) return false;
  if (A.m[i + 1].to === at || A.m[i + 1].from === nx.to) return false;
  const got = VAL[nx.captured];
  if (x.captured && VAL[x.captured] >= got) return false; // the first capture is the real win
  return got >= 3 && wins(A, 2);
};

// A piece can't move, or shouldn't, because a more valuable piece stands behind it. Three clear ways it wins: a pin is made and the pinned
// piece falls; a pinned piece is attacked again and falls; a pinned piece cannot take back.
D.pin = (A, i) => {
  if (!wins(A, 2)) return false;
  const x = A.m[i], before = A.P[i], c = A.P[i + 1];
  const had = new Set(pinsOn(before, A.me).map(pinKey)), now = pinsOn(c, A.me);
  for (const p of now) {
    const j = takenThere(A, p.x.square, i + 1);
    if (j < 0 || VAL[p.x.type] < 3) continue;
    if (!had.has(pinKey(p))) { // made by this move
      if (c.inCheck()) continue; // (a check that opens a line is a discovered attack: he answers the check, the "pin" is not the point)
      if (p.s.square === x.to && !safeAfter(c, x.to, x.captured ? VAL[x.captured] : 0) && !p.abs) continue;
      if (A.m.slice(i + 1, j).some((y, k) => (i + 1 + k) % 2 === 1 && y.to === p.s.square)) continue; // (the pinner fell: no pin)
      // it was not already his to lose
      const free = passed(c); if (!x.captured && see(before.turn() === A.me ? before : free || before, p.x.square) > 0) continue;
      return true;
    }
    // piled on: this move adds an attacker to a piece already pinned
    if (!x.captured && attacks(c, x.to).includes(p.x.square) && VAL[x.piece] <= VAL[p.x.type] && A.m[j].to === p.x.square) return true;
  }
  // the defender that is pinned cannot take back
  if (x.captured && i + 1 < A.P.length && VAL[x.captured] >= 3) {
    for (const p of pinsOn(c, A.me)) {
      if (!p.abs || p.x.square === x.to || !attacks(c, p.x.square).includes(x.to)) continue;
      if (c.moves({ verbose: true }).some(y => y.from === p.x.square && y.to === x.to)) continue;
      // with that defender free the capture would lose material, and nothing else of his takes back to any profit
      if (VAL[x.piece] <= VAL[x.captured]) continue;
      if (see(c, x.to) > VAL[x.captured] - 2) continue;
      if (attackers(c, x.to, A.him).filter(s => s !== p.x.square && s !== kingOf(c, A.him)).length) continue;
      return true;
    }
  }
  return false;
};

// You attack a valuable piece, it moves away, and you take what stood behind it.
D.skewer = (A, i) => {
  const x = A.m[i], c = A.P[i + 1], F = x.promotion || x.piece;
  if (!slider(F) || !wins(A, 2)) return false;
  const reply = A.m[i + 1], nx = A.m[i + 2]; if (!reply || !nx) return false;
  if (nx.from !== x.to || !nx.captured || VAL[nx.captured] < 3) return false;
  const V = c.get(reply.from), W = c.get(nx.to);
  if (!V || !W || W.color !== A.him || V.color !== A.him) return false;
  const gap = between(x.to, nx.to);
  if (!gap || !gap.includes(reply.from) || !movesOnLine(F, x.to, nx.to) || gap.some(s => s !== reply.from && c.get(s))) return false;
  if (gap.includes(reply.to) || reply.to === x.to) return false;
  if (V.type !== 'k' && !(worth(V.type) > VAL[F] && worth(V.type) >= worth(W.type))) return false;
  return worth(V.type) >= worth(W.type);
};

// Move one piece out of the way and the piece behind it attacks: two threats at once.
D.discoveredAttack = (A, i) => {
  const x = A.m[i], before = A.P[i], c = A.P[i + 1];
  if (!wins(A, 2) || x.flags.includes('k') || x.flags.includes('q')) return false;
  for (const S of pieces(c)) {
    if (S.color !== A.me || !slider(S.type) || S.square === x.to) continue;
    const was = before.get(S.square); if (!was || was.color !== A.me || was.type !== S.type) continue;
    const old = attacks(before, S.square);
    for (const t of attacks(c, S.square)) {
      const T = c.get(t);
      if (!T || T.color !== A.him || old.includes(t) || !(between(S.square, t) || []).includes(x.from)) continue;
      const check = T.type === 'k';
      if (!check && x.captured && VAL[x.captured] >= VAL[T.type]) continue; // (the capture is the win, not what it uncovered)
      if (!check && !(VAL[T.type] >= 3 && (VAL[T.type] > VAL[S.type] || !attackers(c, t, A.him).length))) continue;
      // the piece behind takes what it uncovered
      const j = takenThere(A, t, i + 1);
      if (!check && j >= 0 && A.m[j].from === S.square && VAL[T.type] >= 3) return true;
      if (A.mate && check && i + 2 >= A.m.length - 1) return true;
      // or the piece that left wins something while he answers the threat from behind
      const gained = y => y && y.captured && VAL[y.captured] >= 3;
      const reply = A.m[i + 1];
      const answers = check || (reply && (reply.from === t || (between(S.square, t) || []).includes(reply.to) || reply.to === S.square));
      if (!answers || (reply && reply.to === x.to)) continue;
      if (gained(x) && (check || !safeAfter(c, x.to, 0))) return true;
      const nx = A.m[i + 2];
      if (gained(nx) && nx.from === x.to && attacks(c, x.to).includes(nx.to)) return true;
    }
  }
  return false;
};

// A discovered check where the moving piece also gives check.
D.doubleCheck = (A, i) => A.P[i + 1].inCheck() && attackers(A.P[i + 1], kingOf(A.P[i + 1], A.him), A.me).length >= 2 && wins(A, 2);

// Loose pieces drop off: a piece with no defender is taken at once, or hit together with a check and then taken.
D.hangingPiece = (A, i) => {
  const x = A.m[i];
  if (!wins(A, 2)) return false;
  if (A.mate && A.m.length === 1) return false; // (a mate in one is about the king, not a loose piece)
  if (i === 0 && x.captured && VAL[x.captured] >= 3) {
    // nothing of his is aimed at the square, even through the capturing piece, and he cannot take back
    const c = A.P[1];
    if (attackers(c, x.to, A.him).length) return false;
    if (A.setup.captured && VAL[A.setup.captured] >= 3 && A.setup.to === x.to) return false; // (taking back is no loose piece)
    return netGain(A) >= Math.min(3, VAL[x.captured]);
  }
  // a check that also hits a piece nobody defends
  const c = A.P[i + 1], nx = A.m[i + 2];
  if (!nx || !nx.captured || VAL[nx.captured] < 3 || !c.inCheck()) return false;
  const p = c.get(nx.to);
  if (!p || p.color !== A.him || attackers(c, nx.to, A.him).length || !attackers(c, nx.to, A.me).length) return false;
  if (attackers(A.P[i], nx.to, A.me).length) return false; // (it was attacked before the move: not the double attack)
  return A.m[i + 1].from !== nx.to && netGain(A) >= 3 && !(x.captured && VAL[x.captured] >= VAL[nx.captured]);
};

// Take the piece that guards something: it was the only one that did (the king apart, before a mate), and what it guarded falls at once, or the
// mate it stopped follows.
D.capturingDefender = (A, i) => {
  const x = A.m[i], before = A.P[i], nx = A.m[i + 2], reply = A.m[i + 1];
  if (!x.captured || (x.captured === 'p' && !A.mate) || !nx || !wins(A, 2)) return false;
  const t = nx.to, after = A.P[i + 2], mate = A.P[i + 3].isCheckmate();
  if (t === x.to || reply.from === t || reply.to === t) return false;
  const guards = (c, sq) => attackers(c, sq, A.him).filter(s => !mate || c.get(s).type !== 'k');
  const held = guards(before, t);
  if (held.length !== 1 || held[0] !== x.to || guards(after, t).length) return false;
  if (!mate) {
    const X = before.get(t);
    if (!X || X.color !== A.him || VAL[X.type] < 3 || nx.captured !== X.type || !attackers(before, t, A.me).length) return false;
    // before the capture, taking the guarded piece won nothing
    if (see(before, t) > 0 || netGain(A) < 2) return false;
    if (VAL[x.captured] - VAL[x.piece] >= netGain(A)) return false; // (the defender itself was the win)
  }
  return true;
};

// Pull a defender away from its job: it alone held a piece or a square, it is attacked or offered something and leaves, and that piece or square
// falls next.
D.deflection = (A, i) => {
  const x = A.m[i], before = A.P[i], reply = A.m[i + 1], nx = A.m[i + 2];
  if (!reply || !nx || !wins(A, 2)) return false;
  const c = A.P[i + 2], t = nx.to, d = reply.from, mate = A.P[i + 3].isCheckmate();
  if (t === d || t === reply.to || d === x.to || t === x.to || promoted(A)) return false;
  if (reply.piece === 'k' && reply.to !== x.to) return false;   // (a king that only steps out of a check is not pulled anywhere)
  if (mate && reply.piece === 'k') return false;     // (a king chased into mate is a mating attack)
  const D0 = before.get(d); if (!D0 || D0.color !== A.him) return false;
  const guards = (b, sq) => attackers(b, sq, A.him).filter(s => !mate || b.get(s).type !== 'k');
  const held = guards(before, t);
  if (held.length !== 1 || held[0] !== d || guards(c, t).length) return false;   // its duty, and nobody takes it over
  if (attacks(A.P[i + 1], x.to).includes(t)) return false;                       // (the first move hits it itself: a fork)
  // it was pulled: it takes what was offered, or it was attacked (or the king checked)
  const lured = reply.to === x.to, chased = attacks(A.P[i + 1], x.to).includes(d);
  if (!lured && !chased) return false;
  const promo = !!nx.promotion;
  if (!mate && !promo) {
    const X = before.get(t);
    if (!X || X.color !== A.him || !nx.captured || VAL[nx.captured] < 3 || netGain(A) < 2) return false;
  }
  // with the defender back on its square the move would not work
  if (c.get(d)) return false;
  const back = clone(c, b => { b.remove(reply.to); b.put({ type: D0.type, color: D0.color }, d); if (reply.captured) b.put({ type: reply.captured, color: A.me }, reply.to); });
  let y; try { y = play(back, uciOf(nx)); } catch (e) { return true; }
  if (mate) return !back.isCheckmate();
  return see(back, y.to) >= (promo ? VAL.q - 1 : VAL[y.captured]);
};

// Lure a piece, often the king, onto a bad square with an offer; then that piece itself is hit there: the king is mated, or forked or skewered
// by the checking piece; a queen or rook is lost. No promotions: a pawn breaking through is another matter.
D.attraction = (A, i) => {
  const x = A.m[i], reply = A.m[i + 1], nx = A.m[i + 2];
  if (!reply || !nx || !wins(A, 2) || promoted(A)) return false;
  if (reply.to !== x.to || !reply.captured) return false;
  const V = reply.piece; if (!['k', 'q', 'r'].includes(V)) return false;
  if (x.captured && VAL[x.captured] >= VAL[x.piece]) return false; // (it has to be an offer)
  const c = A.P[i + 2], at = x.to, after = A.P[i + 3], mate = after.isCheckmate();
  if (V === 'k') {
    if (!after.inCheck()) return false;
    const won = A.m[i + 4];
    // mate (at once, or by checks only), or the checking piece takes what stood on its other line
    const checks = A.mate && A.m.every((y, j) => j < i + 2 || j % 2 || A.P[j + 1].inCheck());
    if (!mate && !checks && !(won && won.captured && VAL[won.captured] >= 3 && won.from === nx.to)) return false;
  } else {
    // a queen or rook: the next move takes it, or hits it (a fork, a pin, a skewer) and that same piece takes it
    const j = takenThere(A, at, i + 2);
    if (j < 0 || (j > i + 2 && A.m[j].from !== nx.to)) return false;
  }
  // with the piece back where it came from, this move would not hit it
  if (c.get(reply.from)) return false;
  const back = clone(c, b => { b.remove(at); b.put({ type: reply.piece, color: A.him }, reply.from); });
  let y; try { y = play(back, uciOf(nx)); } catch (e) { return true; }
  if (mate) return !back.isCheckmate();
  if (V === 'k') return !back.inCheck();
  return !(y.to === reply.from || attacks(back, y.to).includes(reply.from));
};

// Before the recapture everyone expects, a stronger move first; the recapture is still there afterwards.
D.intermezzo = (A, i) => {
  const last = i === 0 ? A.setup : A.m[i - 1];
  if (!last.captured || VAL[last.captured] < 3) return false;
  const c = A.P[i], sq = last.to, x = A.m[i];
  if (x.to === sq || !wins(A, 1)) return false;
  const back = c.moves({ verbose: true }).filter(y => y.to === sq && y.captured);
  if (!back.length || see(c, sq) < VAL[last.promotion || last.piece] - 1 && see(c, sq) < 3) return false;
  // the move in between is a check, or takes, or threatens something bigger than what waits
  const forcing = A.P[i + 1].inCheck() || (x.captured && VAL[x.captured] >= 1) || threatens(A, i) >= 3;
  if (!forcing) return false;
  const j = takenThere(A, sq, i + 1);
  return j >= 0 && netGain(A) >= 1;
};

// what my next move would win if he did nothing about the last one (99: a mate)
function threatens(A, i) {
  const c = passed(A.P[i + 1]); if (!c) return 0;
  if (mates(c).length) return 99;
  let best = 0;
  for (const t of new Set(c.moves({ verbose: true }).filter(y => y.captured).map(y => y.to))) best = Math.max(best, see(c, t));
  return best;
}

// A piece with no safe squares is attacked and won.
D.trappedPiece = (A, i) => {
  const x = A.m[i], c = A.P[i + 1];
  if (c.inCheck() || !wins(A, 2) || !A.m[i + 2]) return false;
  const mine = passed(c); if (!mine) return false;
  for (const V of pieces(c)) {
    if (V.color !== A.him || V.type === 'k' || VAL[V.type] < 3) continue;
    const j = taken(A, V.square, i + 1);
    if (j < 0 || j > i + 4) continue;
    const gain = see(mine, V.square); if (gain < 2) continue;                       // attacked for real
    if (see(A.P[i].turn() === A.me ? A.P[i] : mine, V.square) > 0 && A.P[i].get(V.square)) continue; // (it was already hanging)
    if (!attacks(c, x.to).includes(V.square)) continue;                             // this move attacks it
    const loose = passed(mine); if (!loose) continue;                               // (his moves, the position as it stands)
    if (pinsOn(c, A.me).some(p => p.abs && p.x.square === V.square)) continue;      // (that is a pin)
    const esc = c.moves({ verbose: true }).filter(y => y.from === V.square);
    let safe = false;
    for (const y of esc) {
      c.move({ from: y.from, to: y.to, promotion: y.promotion });
      const lost = see(c, y.to) - (y.captured ? VAL[y.captured] : 0);
      c.undo();
      if (lost < 2) { safe = true; break; }
    }
    if (safe) continue;
    // nor can he save it: every other move of his leaves it to be won
    let saved = false;
    for (const y of c.moves({ verbose: true })) {
      if (y.from === V.square) continue;
      c.move({ from: y.from, to: y.to, promotion: y.promotion });
      const win = see(c, V.square) - (y.captured ? VAL[y.captured] : 0), gone = c.inCheck();
      c.undo();
      if (!gone && win < 2) { saved = true; break; }
    }
    if (saved && VAL[V.type] <= VAL[x.promotion || x.piece]) continue;
    // and it is one piece that is in trouble, not two (that is a fork)
    if (pieces(c).filter(p => p.color === A.him && p.square !== V.square && attacks(c, x.to).includes(p.square) && (p.type === 'k' || VAL[p.type] > VAL[x.promotion || x.piece])).length) continue;
    return true;
  }
  return false;
};

// A rook, bishop or queen works through his piece on the same line: when that piece leaves to take, the one behind takes over.
D.xRayAttack = (A, i) => {
  const x = A.m[i], reply = A.m[i + 1], nx = A.m[i + 2];
  if (!reply || !nx || !wins(A, 2)) return false;
  const t = x.to;
  if (reply.to !== t || nx.to !== t || !nx.captured) return false;
  const S = A.P[i].get(nx.from); if (!S || S.color !== A.me || !slider(S.type) || nx.from === x.from) return false;
  const gap = between(nx.from, t);
  if (!gap || !movesOnLine(S.type, nx.from, t)) return false;
  // exactly his piece stands between: the one that then takes on the square, along this line
  const inway = gap.filter(s => A.P[i].get(s) && s !== x.from);
  if (inway.length !== 1 || inway[0] !== reply.from || A.P[i].get(reply.from).color !== A.him) return false;
  return true;
};

// Move a piece out of the way (with a threat, or giving it up) so that another piece can use that square or line.
D.clearance = (A, i) => {
  const x = A.m[i], reply = A.m[i + 1], nx = A.m[i + 2];
  if (!reply || !nx || !wins(A, 2)) return false;
  if (x.flags.includes('k') || x.flags.includes('q') || nx.from === x.to) return false;
  if (x.captured && VAL[x.captured] >= VAL[x.piece]) return false; // the first move must not be the win itself
  const a = x.from;
  const uses = nx.to === a || (slider(nx.promotion || nx.piece) && (between(nx.from, nx.to) || []).includes(a));
  if (!uses) return false;
  const B = A.P[i].get(nx.from); if (!B || B.color !== A.me || B.type !== nx.piece) return false;
  const after = A.P[i + 3];
  // the first move forces something: it is given up, or it checks, or it threatens
  const given = reply.to === x.to && !!reply.captured;
  if (!given && !A.P[i + 1].inCheck() && threatens(A, i) < 3) return false;
  // and the second move is the point: check, mate, or a new threat of the piece that came through
  if (!after.inCheck() && !(nx.captured && VAL[nx.captured] >= 3) && threatens(A, i + 2) < 3) return false;
  // not a discovered attack: nothing new was hit from behind by the first move alone
  const c = A.P[i + 1];
  for (const p of pieces(c)) {
    if (p.color !== A.me || !slider(p.type) || p.square === x.to) continue;
    const old = attacks(A.P[i], p.square);
    if (attacks(c, p.square).some(s => !old.includes(s) && c.get(s)?.color === A.him && (c.get(s).type === 'k' || VAL[c.get(s).type] >= 3) && (between(p.square, s) || []).includes(a))) return false;
  }
  return true;
};

// A piece put on the line between two of his pieces cuts the connection: then one of them falls, or a key square is no longer guarded.
D.interference = (A, i) => {
  const x = A.m[i], nx = A.m[i + 2], reply = A.m[i + 1];
  if (!nx || !wins(A, 2)) return false;
  const before = A.P[i], c = A.P[i + 2], t = nx.to, at = x.to, mate = A.P[i + 3].isCheckmate();
  if (t === at || reply.from === t) return false;
  for (const Dd of pieces(before)) {
    if (Dd.color !== A.him || !slider(Dd.type)) continue;
    if (!(between(Dd.square, t) || []).includes(at) || !movesOnLine(Dd.type, Dd.square, t)) continue;
    if (!attacks(before, Dd.square).includes(t)) continue;                  // connected before
    const d1 = A.P[i + 1];
    if (attacks(d1, Dd.square).includes(t)) continue;                       // cut by this move
    const still = c.get(Dd.square); if (!still || still.color !== A.him || still.type !== Dd.type || attacks(c, Dd.square).includes(t)) continue;
    if (!mate && !nx.promotion) {
      const X = before.get(t);
      if (!X || X.color !== A.him || !nx.captured || VAL[nx.captured] < 3 || netGain(A) < 2) continue;
    }
    // with the line open again the move would not work
    if (!c.get(at)) continue;
    const back = clone(c, b => { b.remove(at); });
    if (!attacks(back, Dd.square).includes(t)) continue;
    let y; try { y = play(back, uciOf(nx)); } catch (e) { return true; }
    if (mate) { if (back.isCheckmate()) continue; return true; }
    if (see(back, y.to) >= (nx.promotion ? VAL.q - 1 : VAL[y.captured])) return true;
  }
  return false;
};

// A calm move (no check, no capture) that sets up a threat he cannot meet: a mate, or a win that the next move carries out (or a mate or a fork
// follows). A pin, a skewer, a trapped queen and the other named motifs have their own lessons (OTHER below).
D.quietMove = (A, i) => {
  const x = A.m[i], c = A.P[i + 1], nx = A.m[i + 2];
  if (!nx || x.captured || x.promotion || x.flags.includes('k') || x.flags.includes('q') || c.inCheck() || A.P[i].inCheck() || !wins(A, 2)) return false;
  const seventh = A.me === 'w' ? 6 : 1;
  if (promoted(A) || pieces(A.P[i]).some(p => p.color === A.me && p.type === 'p' && rankOf(p.square) === seventh)) return false; // (a pawn about to queen: its own lesson)
  if (x.piece === 'p' && (A.me === 'w' ? rankOf(x.to) >= 5 : rankOf(x.to) <= 2)) return false;
  const mine = passed(c); if (!mine) return false;
  const threats = threatsIn(mine).filter(t => t.gain >= 3);
  if (!threats.length) return false;
  // a new threat: what could be won before the move is not what is threatened now
  const now = Math.max(...threats.map(t => t.gain)), had = Math.max(0, ...threatsIn(A.P[i]).map(t => t.gain));
  if (now <= had) return false;
  // not a piece merely stepping out of danger
  const p = passed(A.P[i]);
  if (p && see(p, x.from) >= 2 && now !== 99) return false;
  if (now === 99 || A.P[i + 3].isCheckmate()) return true;
  // a win, then: the queen is not simply attacked, the threat is one piece (two: a fork), it is not held by a pin already, and the next move is it (or a fork)
  if (attacks(c, x.to).some(s => c.get(s)?.color === A.him && c.get(s).type === 'q')) return false;
  if (new Set(threats.filter(t => t.from === x.to).map(t => t.to)).size > 1) return false;
  if (threats.some(t => t.from === nx.from && t.to === nx.to)) {
    return !pinsOn(c, A.me).some(p => p.x.square === nx.to) && !threatsIn(A.P[i]).some(t => t.from === nx.from && t.to === nx.to);
  }
  return D.fork(A, i + 2);
};
// the mate a calm first move threatens (or the line ends in) is the back rank's
export function backRankIdea(A) {
  const back = A.him === 'w' ? 0 : 7, K = kingOf(A.P[0], A.him);
  if (rankOf(K) !== back) return false;
  const mine = A.P[1] && passed(A.P[1]);
  const mating = (mine ? mates(mine) : []).concat(A.mate ? [A.m[A.m.length - 1]] : []);
  return mating.some(y => 'rq'.includes(y.piece) && rankOf(y.to) === back && rankOf(kingOf(A.end, A.him)) === back);
}

// He threatens something; the move stops it: a calm move (no check, no capture).
// (That passing would lose, and that every other move fails, is the engine's part: tools/puzzle_lessons.mjs.)
export function threatsIn(c) { // what the side to move at `c` wins at once: [{ from, to, gain }], a mate has gain 99
  const out = mates(c).map(y => ({ from: y.from, to: y.to, gain: 99 }));
  for (const y of c.moves({ verbose: true })) {
    if (!y.captured) continue;
    c.move({ from: y.from, to: y.to, promotion: y.promotion });
    const gain = VAL[y.captured] - see(c, y.to);
    c.undo();
    if (gain >= 2) out.push({ from: y.from, to: y.to, gain });
  }
  return out;
}
D.defensiveMove = (A, i) => {
  if (i !== 0) return false;
  const x = A.m[0], c = A.P[0];
  if (c.inCheck() || A.P[1].inCheck() || x.captured || x.promotion) return false;
  if (A.mate || netGain(A) > 1 || gainFrom(A, 0) > 1) return false;   // (winning something is another lesson)
  if (A.m.some((y, j) => j && !(j % 2) && A.P[j + 1].inCheck())) return false; // (checks that follow: a counter-attack, not a defence)
  const t = passed(c); if (!t || !threatsIn(t).length) return false;    // he threatens something
  if (threatsIn(A.P[1]).length) return false;                           // and now he does not
  const mine = passed(A.P[1]);                                          // (a move that threatens mate or the queen is an attack, not a defence)
  return !!mine && !threatsIn(mine).some(y => y.gain >= 5);
};

/* ---------- the mates: the final picture, as the lesson says it ---------- */
const picture = A => {
  const c = A.end, K = kingOf(c, A.him), checkers = attackers(c, K, A.me).map(s => ({ square: s, type: c.get(s).type }));
  const around = attacks(c, K);
  const mine = t => pieces(c).filter(p => p.color === A.me && p.type === t);
  const without = sq => { const d = clone(c, b => b.remove(sq)); return !d.isCheckmate(); }; // the mate needs this piece
  const back = A.him === 'w' ? 0 : 7, fwd = A.him === 'w' ? 1 : -1;
  return { c, K, checkers, around, mine, without, back, fwd, kf: fileOf(K), kr: rankOf(K), his: s => c.get(s)?.color === A.him };
};
const M = {};
// a king behind its own unmoved pawns: a rook or queen on the back rank mates
M.backRankMate = (A, P) => {
  if (P.kr !== P.back || P.checkers.length !== 1 || !'rq'.includes(P.checkers[0].type) || rankOf(P.checkers[0].square) !== P.back) return false;
  const front = [-1, 0, 1].map(d => sqAt(P.kf + d, P.kr + P.fwd)).filter(Boolean);
  if (!front.every(s => P.his(s))) return false;
  return front.filter(s => P.c.get(s).type === 'p' && rankOf(s) === P.back + P.fwd).length >= 2;
};
// boxed in by its own pieces, mated by one knight check
M.smotheredMate = (A, P) => P.checkers.length === 1 && P.checkers[0].type === 'n' && P.around.every(s => P.his(s));
// a knight on e7 (e2) takes the escape squares on the edge; a rook or queen mates along the h-file
M.anastasiaMate = (A, P) => {
  if (P.kf !== 7 || P.checkers.length !== 1 || !'rq'.includes(P.checkers[0].type) || fileOf(P.checkers[0].square) !== 7) return false;
  const e = A.him === 'b' ? 'e7' : 'e2', n = P.c.get(e);
  if (!n || n.type !== 'n' || n.color !== A.me) return false;
  return attacks(P.c, e).some(s => fileOf(s) === 6 && near(s, P.K) === 1 && !P.c.get(s)) && P.without(e);
};
const corner = P => (P.kf === 0 || P.kf === 7) && (P.kr === 0 || P.kr === 7);
const nextRook = P => P.checkers.length === 1 && P.checkers[0].type === 'r' && near(P.checkers[0].square, P.K) === 1;
// rook and knight against a king in the corner: the knight covers the escape square and protects the rook next to the king
M.arabianMate = (A, P) => corner(P) && nextRook(P) && P.mine('n').some(n => {
  const a = attacks(P.c, n.square), rook = P.checkers[0].square;
  return a.includes(rook) && P.around.some(s => s !== rook && a.includes(s) && !P.his(s));
});
// the rook mates next to the king, the knight protects the rook, a pawn protects the knight
M.hookMate = (A, P) => nextRook(P) && P.mine('n').some(n => attacks(P.c, n.square).includes(P.checkers[0].square)
  && P.mine('p').some(p => attacks(P.c, p.square).includes(n.square)));
const twoBishops = (A, P) => {
  const B = P.mine('b');
  if (B.length < 2 || P.checkers.length !== 1 || P.checkers[0].type !== 'b') return null;
  const first = P.checkers[0];
  const second = B.find(b => b.square !== first.square && P.around.some(s => !P.his(s) && attacks(P.c, b.square).includes(s)) && P.without(b.square));
  return second ? { first, second } : null;
};
// two bishops on crossing diagonals mate a king that castled queenside
// the king castled long: b1, c1 or c2 (b8, c8, c7)
const castledLong = (K, color) => (color === 'w' ? ['b1', 'c1', 'c2'] : ['b8', 'c8', 'c7']).includes(K);
M.bodenMate = (A, P) => {
  const two = twoBishops(A, P);
  if (!two || !castledLong(P.K, A.him)) return false;
  // crossing: the bishops stand on squares of different colours, so their diagonals cross
  const shade = s => (fileOf(s) + rankOf(s)) % 2;
  if (shade(two.first.square) === shade(two.second.square)) return false;
  const rising = (a, b) => (fileOf(a) - fileOf(b)) === (rankOf(a) - rankOf(b));
  const flights = P.around.filter(s => !P.his(s) && attacks(P.c, two.second.square).includes(s));
  return flights.some(s => rising(two.second.square, s) !== rising(two.first.square, P.K));
};
// two bishops on neighbouring diagonals sweep a king on the edge: one checks, the other takes the escape squares
M.doubleBishopMate = (A, P) => {
  const two = twoBishops(A, P);
  if (!two || !(P.kf === 0 || P.kf === 7 || P.kr === 0 || P.kr === 7)) return false;
  const rising = fileOf(two.first.square) - fileOf(P.K) === rankOf(two.first.square) - rankOf(P.K);
  const line = s => (rising ? fileOf(s) - rankOf(s) : fileOf(s) + rankOf(s));
  const flights = P.around.filter(s => !P.his(s) && attacks(P.c, two.second.square).includes(s));
  const b = two.second.square;
  return flights.some(s => Math.abs(line(s) - line(P.K)) === 1 && (rising ? fileOf(b) - fileOf(s) === rankOf(b) - rankOf(s) : fileOf(b) - fileOf(s) === rankOf(s) - rankOf(b)));
};
// the queen mates diagonally next to the king, protected; the two squares behind the king hold its own pieces
M.dovetailMate = (A, P) => {
  const q = P.checkers[0];
  if (P.checkers.length !== 1 || q.type !== 'q') return false;
  const dx = fileOf(q.square) - P.kf, dy = rankOf(q.square) - P.kr;
  if (Math.abs(dx) !== 1 || Math.abs(dy) !== 1 || !attackers(P.c, q.square, A.me).length) return false;
  const a = sqAt(P.kf - dx, P.kr), b = sqAt(P.kf, P.kr - dy);
  if (!a || !b || !P.his(a) || !P.his(b)) return false;
  return true;
};
// a rook mates on the g-file or h-file while a bishop on the long diagonal covers the escape square
M.pillsburysMate = (A, P) => {
  const r = P.checkers[0];
  if (P.checkers.length !== 1 || r.type !== 'r' || P.kr !== P.back || P.kf < 6 || fileOf(r.square) !== P.kf) return false;
  const onLong = s => (A.him === 'b' ? fileOf(s) === rankOf(s) : fileOf(s) + rankOf(s) === 7);
  // an empty square next to the king (h8 or h1 in the corner case) that the bishop itself covers
  return P.mine('b').some(b => onLong(b.square) && P.around.some(q => !P.c.get(q) && attacks(P.c, b.square).includes(q)) && P.without(b.square));
};
// a rook mates on the back rank, protected by a bishop from far away, while his own pieces block his king
M.operaMate = (A, P) => {
  const r = P.checkers[0];
  if (P.checkers.length !== 1 || r.type !== 'r' || P.kr !== P.back || rankOf(r.square) !== P.back || near(r.square, P.K) !== 1) return false;
  if (!P.mine('b').some(b => near(b.square, r.square) >= 3 && attacks(P.c, b.square).includes(r.square))) return false;
  return P.around.filter(s => P.his(s)).length >= 2;
};
for (const [name, f] of Object.entries(M)) D[name] = (A, i) => A.mate && i === A.m.length - 1 && f(A, picture(A));

/* ---------- attacks, the opening, the endgame ---------- */
// his king castled on the kingside, pawns still by it: the attack goes where the king is and ends in mate
D.kingsideAttack = (A, i) => {
  if (i !== 0 || !A.mate || A.m.length < 3 || A.m.length > 5) return false;
  const c = A.P[0], K = kingOf(c, A.him), back = A.him === 'w' ? 0 : 7;
  if (fileOf(K) < 6 || Math.abs(rankOf(K) - back) > 1) return false;
  const cover = pieces(c).filter(p => p.type === 'p' && p.color === A.him && fileOf(p.square) >= 5 && Math.abs(rankOf(p.square) - back) <= 2);
  if (cover.length < 2) return false;
  if (pieces(c).filter(p => p.color === A.me && 'qrbn'.includes(p.type)).length < 2) return false;
  if (!pieces(c).some(p => p.color === A.me && p.type === 'q') && !pieces(c).some(p => p.color === A.him && p.type === 'q')) return false;
  const P = picture(A);
  if (M.backRankMate(A, P) || M.smotheredMate(A, P)) return false; // (their own lessons)
  if (P.kr === P.back && P.checkers.some(k => 'rq'.includes(k.type) && rankOf(k.square) === P.back)) return false; // (a mate along the back rank)
  const x = A.m[0];
  return near(x.to, K) <= 2 && (A.P[1].inCheck() || !!x.captured || attacks(A.P[1], x.to).some(s => near(s, K) <= 1));
};
// no pawn of its own near the king: check after check, with tempo
D.exposedKing = (A, i) => {
  if (i !== 0 || !A.mate || A.m.length < 3) return false; // (hunted down: a line that wins a piece instead is a fork or a skewer)
  const c = A.P[0], K = kingOf(c, A.him), fwd = A.him === 'w' ? 1 : -1;
  for (const df of [-1, 0, 1]) for (const dr of [0, 1, 2]) { const s = sqAt(fileOf(K) + df, rankOf(K) + dr * fwd), p = s && c.get(s); if (p && p.type === 'p' && p.color === A.him) return false; }
  const mine = pieces(c).filter(p => p.color === A.me);
  if (!mine.some(p => p.type === 'q') && mine.filter(p => 'rbn'.includes(p.type)).length < 2) return false;
  if (pieces(c).filter(p => p.color === A.him && 'qrbn'.includes(p.type)).length < 1) return false;
  if (!A.P[1].inCheck()) return false;
  if (!A.P[3].inCheck()) return false;
  return A.m[0].captured ? VAL[A.m[0].captured] < 5 : true;
};
// kings still in the centre, pieces loose: f7 (f2), a loose piece, a pin or a fork against the king
D.opening = (A, i) => {
  if (i !== 0 || A.move > 14 || pieces(A.P[0]).length < 24 || !wins(A, 2)) return false;
  const K = kingOf(A.P[0], A.him), back = A.him === 'w' ? 0 : 7;
  if (Math.abs(rankOf(K) - back) > 1 || fileOf(K) < 3 || fileOf(K) > 5) return false; // (still in the centre)
  if (A.mate) return true;
  const x = A.m[0], f7 = A.him === 'w' ? 'f2' : 'f7';
  if (x.to === f7 && (x.captured || A.P[1].inCheck())) return true;
  return D.hangingPiece(A, 0) || D.pin(A, 0) || D.fork(A, 0);
};
// endgame: he has to move, and every move makes it worse (that he would be fine if he could pass: the engine's part)
D.zugzwang = (A, i) => {
  const x = A.m[i], c = A.P[i + 1];
  if (c.inCheck() || x.captured || x.promotion) return false;
  const men = pieces(c).filter(p => !'pk'.includes(p.type));
  if (men.length > 4 || men.filter(p => p.color === A.him).length > 2 || pieces(c).some(p => p.type === 'q')) return false;
  return threatens(A, i) < 3;
};
// a passed pawn is pushed, and it decides: it queens, or he must give a piece for it
D.advancedPawn = (A, i) => {
  const x = A.m[i], c = A.P[i];
  if (x.piece !== 'p' || !wins(A, 3)) return false;
  const fwd = A.me === 'w' ? 1 : -1, rank = A.me === 'w' ? rankOf(x.to) + 1 : 8 - rankOf(x.to);
  if (rank < 5) return false;
  for (const p of pieces(c)) if (p.type === 'p' && p.color === A.him && Math.abs(fileOf(p.square) - fileOf(x.from)) <= 1 && (rankOf(p.square) - rankOf(x.from)) * fwd > 0) return false;
  if (x.captured && VAL[x.captured] >= 3) return false; // (taking a piece is the win, not the passed pawn)
  if (x.promotion) return true;
  // follow the pawn
  let at = x.to;
  for (let j = i + 1; j < A.m.length; j++) {
    const y = A.m[j];
    if (j % 2 === 0) { if (y.from === at) { if (y.promotion) return true; at = y.to; } }
    else if (y.to === at && y.captured) return VAL[y.piece] >= 3 && netGain(A) >= 3; // (he gave a piece to stop it)
  }
  return false;
};

export const THEMES = Object.keys(D);
// what an opening trick is: a mate, a blow on f7 (f2), a pin, a loose piece or a fork
export function openingKind(A) {
  if (A.mate) return 'mate';
  const x = A.m[0];
  if (x.to === (A.him === 'w' ? 'f2' : 'f7') && (x.captured || A.P[1].inCheck())) return 'f7';
  return D.pin(A, 0) ? 'pin' : D.fork(A, 0) ? 'fork' : 'loose';
}
// What makes two puzzles look the same, as [key, how many a lesson may hold]:
//  * the same mating picture on the same squares (the king, what stands about it, your pieces that reach there): two
//  * the same pieces in turn ending with the same move against the king on the same square (a mate in three or more: or beginning with it): one
//  * the same two or more solver moves: two; a check that takes, then only takes, by the same pieces to the same ranks: one
export function likeness(A) {
  const own = A.m.filter((y, j) => !(j % 2)), bare = y => y.san.replace(/[x+#]/g, '').replace(/=./, '');
  if (A.mate) {
    const K = kingOf(A.end, A.him), zone = [K, ...attacks(A.end, K)];
    const seen = pieces(A.end).filter(p => zone.includes(p.square) || (p.color === A.me && p.type !== 'k' && attacks(A.end, p.square).some(s => zone.includes(s))));
    const out = [['picture ' + seen.map(p => p.color + p.type + p.square).sort().join(' '), 2]];
    const who = own.map(y => y.piece).join('');
    if (own.length > 1) out.push([`finish ${K} ${who} ${bare(own[own.length - 1])}`, 1]);
    if (own.length > 2) out.push([`start ${K} ${who} ${own[0].to}`, 1]);
    return out;
  }
  if (own.length < 2) return [];
  const out = [['moves ' + own.map(y => y.san).join(' '), 2]];
  if (own.every(y => y.captured) && /\+/.test(own[0].san)) out.push(['takes ' + own.map(y => y.piece + y.to[1]).join(' '), 1]);
  return out;
}

/* ---------- one answer for a puzzle and a theme ---------- */
// Pillsbury's mate often comes after the rook is given up to open the line ("Often a rook sacrifice on g7 opens the line first"): a mate at his
// third move counts when his first move is that sacrifice.
const opensLine = A => A.m.length === 5 && !!A.m[0].captured && A.m[0].piece === 'r' && A.m[1].to === A.m[0].to;
// at the second move these are a side detail of whatever came first
const FIRST_ONLY = new Set(['capturingDefender', 'deflection', 'attraction', 'interference', 'clearance', 'quietMove', 'xRayAttack']);
// another motif's name fits the move better: then it is not this lesson's puzzle
const twoChecks = (A, i) => D.doubleCheck(A, i) || uncovered(A, i);
const OTHER = {
  fork: twoChecks, pin: twoChecks, skewer: twoChecks,
  discoveredAttack: (A, i) => D.doubleCheck(A, i),
  hangingPiece: (A, i) => A.mate || D.skewer(A, i) || D.fork(A, i) || D.pin(A, i) || uncovered(A, i) || D.trappedPiece(A, i) || winsMore(A, i),
  deflection: (A, i) => D.fork(A, i) || D.skewer(A, i) || D.doubleCheck(A, i) || uncovered(A, i, true),
  capturingDefender: (A, i) => uncovered(A, i),
  interference: (A, i) => uncovered(A, i, true),
  clearance: (A, i) => uncovered(A, i) || D.skewer(A, i) || newPin(A, i) || D.trappedPiece(A, i) || queenHit(A, i),
  quietMove: (A, i) => uncovered(A, i, true) || trapsIt(A, i) || D.fork(A, i) || D.skewer(A, i) || newPin(A, i) || D.trappedPiece(A, i) || queenHit(A, i) || D.interference(A, i) || D.xRayAttack(A, i),
  defensiveMove: (A, i) => uncovered(A, i, true) || newPin(A, i) || D.skewer(A, i) || D.trappedPiece(A, i) || runsOn(A),
  kingsideAttack: A => promoted(A),
  trappedPiece: A => skewersFirst(A),
  advancedPawn: A => queenChecks(A) > 1, // (a new queen checking about to win HIS pawn: queen technique)
};
export function detectIn(theme, A) {
  const f = D[theme]; if (!f) return null;
  if (M[theme]) {
    if (!A.mate || (A.m.length > 3 && !(theme === 'pillsburysMate' && opensLine(A))) || !f(A, A.m.length - 1)) return null;
    return { at: A.m.length <= 3 ? (A.m.length - 1) / 2 : 0 };
  }
  for (const i of solverAt(A)) {
    if (i && FIRST_ONLY.has(theme)) break;
    if (!f(A, i) || OTHER[theme]?.(A, i)) continue;
    if (i && !A.mate && gainFrom(A, i) < (theme === 'intermezzo' ? 1 : 2)) continue; // (all of it was won before)
    return { at: i / 2 };
  }
  return null;
}
export const detect = (theme, row) => detectIn(theme, read(row));

/* ---------- the last look ---------- */
// What a reader found too thin in four lessons. Applied to the lists after they are picked (tools/puzzle_lessons.mjs), so that what is dropped is
// not replaced by a puzzle nobody has read. -> why this one goes, or ''
export function lastLook(theme, A) {
  const mine = A.m.filter((y, j) => !(j % 2)), x = A.m[0];
  if (theme === 'advancedPawn') {
    const pawn = mine.filter(y => y.piece === 'p');
    if (pawn.length === 1 && pawn[0] === x && x.promotion === 'q' && !x.captured && !(A.mate && A.m.length === 1) && !attackers(A.P[1], x.to, A.him).length) return 'a free promotion, nothing to see';
    if (A.end.isStalemate() || A.end.isInsufficientMaterial()) return 'it ends in a draw';
  }
  // the decoyed king is mated back on the square it came from: the lure was not the point
  if (theme === 'attraction' && A.mate && A.m[1]?.piece === 'k' && kingOf(A.end, A.him) === A.m[1].from) return 'mated where it started';
  if (theme === 'doubleCheck' && !A.mate) {
    if (!D.doubleCheck(A, 0)) return 'the double check comes second and does not mate';
    if (mine.slice(1).some(y => !y.captured && !y.promotion && !/[+#]/.test(y.san)) || (A.m[2] && D.fork(A, 2))) return 'a quiet move or a fork wins, not the double check';
  }
  // a king that never moves and has two of its own men beside it is boxed in, not open
  if (theme === 'exposedKing' && !A.m.some((y, j) => j % 2 && y.piece === 'k') &&
    attacks(A.P[0], kingOf(A.P[0], A.him)).filter(q => A.P[0].get(q)?.color === A.him).length >= 2) return 'a boxed-in king that never moves';
  return '';
}
