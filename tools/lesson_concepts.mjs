// Is this position about its lesson? (docs/specs/2026-12-31-lesson-check.md, tests 1 to 4, for the positional lessons of data/positional.json)
// Pure: a position, a move and the engine's lines in, pass or fail with the reason out. No engine here (tools/lesson_mine.mjs runs it), no DOM.
// Tests: tests/lessonconcepts.test.mjs.
import { Chess } from '../lib/chess.js';
import { winW } from '../js/core.js';
import { seeGainSwap, passFen } from '../js/see.js';

export const CONCEPTS = ['openfile', 'rook7', 'outpost', 'break', 'isolated', 'chain', 'storm', 'develop', 'simplify'];
export const MARGIN = 0.40; // the best move without the idea is at least this much worse (pawns)
export const SAME = 0.10;   // as good as the best
export const WIN_LO = 25, WIN_HI = 90;
export const SHARP = 2.5;   // a quiet idea is not why every other move would be this much worse

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = 'abcdefgh';
const fileOf = s => s.charCodeAt(0) - 97;
const rankOf = s => +s[1];
const rel = (sq, c) => (c === 'w' ? rankOf(sq) : 9 - rankOf(sq)); // rank seen from colour c
const sq = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8 ? FILES[f] + r : null);
const fwd = c => (c === 'w' ? 1 : -1);
const other = c => (c === 'w' ? 'b' : 'w');
export const uciOf = m => m.from + m.to + (m.promotion || '');
const pieces = c => c.board().flat().filter(Boolean);
const pawns = (c, col) => pieces(c).filter(p => p.type === 'p' && (!col || p.color === col));
export function play(c, u) { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }); } catch (e) { return null; } }
const kingOf = (c, col) => pieces(c).find(p => p.type === 'k' && p.color === col).square;
const attackers = (c, s, col) => c.attackers(s, col);
export const isolatedPawn = (c, s) => { const p = c.get(s); return !!p && p.type === 'p' && !pawns(c, p.color).some(q => Math.abs(fileOf(q.square) - fileOf(s)) === 1); };
const passed = (c, s) => { const p = c.get(s); return !pawns(c, other(p.color)).some(q => Math.abs(fileOf(q.square) - fileOf(s)) <= 1 && (rankOf(q.square) - rankOf(s)) * fwd(p.color) > 0); };
// no pawn of his can ever attack `s` (by advancing), seen by the side `me` that wants to stand there
export const holeFor = (c, s, me) => !pawns(c, other(me)).some(q => Math.abs(fileOf(q.square) - fileOf(s)) === 1 && (rankOf(q.square) - rankOf(s)) * fwd(me) > 0);
const backwardPawn = (c, s) => {
  const p = c.get(s); if (!p || p.type !== 'p') return false;
  const d = fwd(p.color), front = sq(fileOf(s), rankOf(s) + d);
  if (pawns(c, p.color).some(q => Math.abs(fileOf(q.square) - fileOf(s)) === 1 && (rankOf(q.square) - rankOf(s)) * d <= 0)) return false;
  return !!front && attackers(c, front, other(p.color)).some(a => c.get(a).type === 'p');
};

// material of `me` minus his
export const balance = (c, me) => pieces(c).reduce((t, p) => t + (p.color === me ? 1 : -1) * VAL[p.type], 0);
// what the side `me` has won or lost after `n` moves of the line, read on past `n` while captures go on. -> { net, mate, fens, moves }
export function pvNet(fen, pv, me, n = 6) {
  const c = new Chess(fen), start = balance(c, me), moves = [];
  for (let i = 0; i < pv.length; i++) {
    if (i >= n && !(pv[i] && c.get(pv[i].slice(2, 4)))) break;
    const m = play(c, pv[i]); if (!m) break; moves.push(m);
  }
  return { net: balance(c, me) - start, mate: c.isCheckmate(), moves };
}

/* ---------- what the move attacks at once ---------- */
// the enemy pieces the side that moved attacks after the move and did not attack before it
export function newHits(fen, uci) {
  const before = new Chess(fen), me = before.turn(), c = new Chess(fen), m = play(c, uci); if (!m) return [];
  const out = [];
  for (const p of pieces(c)) {
    if (p.color === me) continue;
    const was = new Set(before.get(p.square)?.color === p.color ? attackers(before, p.square, me) : []);
    const now = attackers(c, p.square, me).map(a => (a === m.to ? m.from : a));
    if (now.some(a => !was.has(a))) out.push({ type: p.type, square: p.square, defended: attackers(c, p.square, other(me)).length > 0, by: attackers(c, p.square, me) });
  }
  return out;
}

/* ---------- the idea, on the board alone ---------- */
const quietMove = m => !m.captured && !/[+#]/.test(m.san) && !m.promotion;
const after = (fen, m) => { const c = new Chess(fen); play(c, uciOf(m)); return c; };
const safeOn = (c, s) => (seeGainSwap(c.fen(), s) ?? 0) < 1; // (c: after the move, his turn)

// the file a rook would be going to: 'open', 'half' (none of mine, one of his that cannot simply advance) or ''
function fileKind(c, f, me) {
  const on = pawns(c).filter(p => fileOf(p.square) === f);
  if (!on.length) return 'open';
  if (on.some(p => p.color === me) || on.length !== 1) return '';
  const t = on[0].square, front = sq(f, rankOf(t) - fwd(me));
  if (!front) return '';
  const fixed = !!c.get(front) || attackers(c, front, me).some(a => c.get(a).type === 'p') || attackers(c, front, me).length >= Math.max(1, attackers(c, front, other(me)).length);
  return fixed ? 'half' : '';
}
function openfile(c, m, me) {
  if (m.piece !== 'r') return 'not a rook move';
  if (!quietMove(m)) return 'a capture or a check';
  const f = fileOf(m.to);
  if (fileOf(m.from) === f) return 'the rook was on the file already';
  if (pieces(c).some(p => p.color === me && p.type === 'r' && fileOf(p.square) === f)) return 'a rook of yours holds the file already';
  const a = after(c.fen(), m), kind = fileKind(a, f, me);
  if (!kind) return 'the file is not open, or half-open with a fixed pawn';
  if (kind === 'half' && pawns(a).some(p => fileOf(p.square) === f && passed(a, p.square))) return 'a rook behind a passed pawn: that is about the pawn';
  if (!safeOn(a, m.to)) return 'the rook can be won there';
  // the rook must see up the file into his half: no man of mine (but a rook or queen) in the way, and the way does not end at once
  let seen = 0;
  for (let r = rankOf(m.to) + fwd(me); r >= 1 && r <= 8; r += fwd(me)) {
    const p = a.get(sq(f, r));
    if (p && p.color === me && p.type !== 'r' && p.type !== 'q') return 'your own man blocks the file';
    seen++; if (p && p.color !== me) break;
  }
  if (seen < 3 && rel(m.to, me) < 4) return 'the file is shut right in front of the rook';
  return '';
}
function rook7(c, m, me) {
  if (m.piece !== 'r') return 'not a rook move';
  if (rel(m.to, me) !== 7 || rel(m.from, me) === 7) return 'not a move to the 7th rank';
  if (/[+#]/.test(m.san)) return 'a check that only chases';
  if (m.captured) return 'a capture';
  const a = after(c.fen(), m);
  if (!safeOn(a, m.to)) return 'the rook can be won there';
  const pawnHit = pawns(a, other(me)).some(p => rankOf(p.square) === rankOf(m.to) && attackers(a, p.square, me).includes(m.to));
  if (rel(kingOf(a, other(me)), me) !== 8 && !pawnHit) return 'his king is not on the back rank and no pawn is attacked there';
  return '';
}
export function outpostSquare(c, s, me) { // c: the position after the move
  const r = rel(s, me), f = fileOf(s);
  if (r !== 5 && r !== 6) return 'not on the 5th or 6th rank';
  if (f === 0 || f === 7) return 'on the edge';
  if (!holeFor(c, s, me)) return 'a pawn of his can still attack the square';
  const guarded = attackers(c, s, me).some(a => c.get(a).type === 'p');
  const front = sq(f, rankOf(s) + fwd(me)), fp = front && c.get(front);
  const blocks = !!fp && fp.type === 'p' && fp.color !== me && (isolatedPawn(c, front) || backwardPawn(c, front));
  if (!guarded && !blocks) return 'no pawn of yours holds the square';
  if ((f === 1 || f === 6) && !pieces(c).some(p => p.color !== me && p.type !== 'k' && c.attackers(p.square, me).includes(s))) return 'on the b or g file and it hits nothing';
  return '';
}
function outpost(c, m, me) {
  if (m.piece !== 'n') return 'not a knight move';
  if (!quietMove(m)) return 'a capture or a check';
  const a = after(c.fen(), m), bad = outpostSquare(a, m.to, me);
  if (bad) return bad;
  if (!safeOn(a, m.to)) return 'the knight can be won there';
  const men = col => pieces(a).filter(p => p.color === col && !'kp'.includes(p.type));
  if (men(other(me)).length < 2) return 'too few pieces left for the outpost to matter';
  if (pawns(a, other(me)).length < 4) return 'too few pawns left for the square to be a hole in them';
  return '';
}
function pawnBreak(c, m, me) {
  if (m.piece !== 'p') return 'not a pawn move';
  if (!quietMove(m)) return 'a capture or a check';
  if (rel(m.to, me) > 5) return 'a pawn running, not a break';
  const a = after(c.fen(), m), d = fwd(me);
  if (passed(a, m.to)) return 'a passed pawn running';
  const hit = [-1, 1].map(x => sq(fileOf(m.to) + x, rankOf(m.to) + d)).filter(s => s && a.get(s)?.type === 'p' && a.get(s).color !== me);
  if (!hit.length) return 'attacks no pawn';
  if (hit.every(s => isolatedPawn(a, s))) return 'the pawn it attacks is not part of his pawn structure';
  if (pieces(a).filter(p => p.color === me && !'kp'.includes(p.type)).length < 2) return 'no pieces to use the line';
  return '';
}
// where his isolated pawns are, and what the move does to one of them: 'attack', 'blockade' or ''
export function isolaniWork(c, m, me) {
  const a = after(c.fen(), m), him = other(me);
  for (const p of pawns(a, him)) {
    const t = p.square;
    if (!isolatedPawn(a, t) || rel(t, him) > 5) continue;
    const front = sq(fileOf(t), rankOf(t) + fwd(him));
    const was = new Set(attackers(c, t, me)), now = attackers(a, t, me).map(x => (x === m.to ? m.from : x));
    const block = front === m.to && 'nbr'.includes(m.piece);
    const attack = now.some(x => !was.has(x));
    if (!attack && !block) continue;
    // it cannot simply advance, or trade itself off
    if (a.moves({ square: t, verbose: true }).some(x => x.captured)) continue;
    const step = front && a.moves({ square: t, verbose: true }).find(x => x.to === front);
    if (step) { const b = after(a.fen(), step); if (safeOn(b, front) && !attackers(b, front, me).some(s => b.get(s).type === 'p')) continue; }
    return { kind: block ? 'blockade' : 'attack', target: t, front };
  }
  return null;
}
function isolated(c, m, me) {
  if (m.piece === 'p' || m.piece === 'k') return 'not a piece move';
  if (!quietMove(m)) return 'a capture or a check';
  if (!isolaniWork(c, m, me)) return 'does not attack or block a fixed isolated pawn';
  if (!safeOn(after(c.fen(), m), m.to)) return 'the piece can be won there';
  if (m.piece === 'q') { // a queen that newly looks at two squares or more around his king is after the king, not the pawn
    const a = after(c.fen(), m), k = kingOf(a, other(me));
    const near = (b, from) => { let n = 0; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) { const s = sq(fileOf(k) + x, rankOf(k) + y); if (s && attackers(b, s, me).includes(from)) n++; } return n; };
    if (near(a, m.to) >= 2 && near(a, m.to) > near(c, m.from)) return 'the king is the real target';
  }
  return '';
}
// his pawn chains held by my pawns: [{ base, head }] — at least two linked pawns, the head blocked by a pawn of mine
export function chains(c, me) {
  const him = other(me), d = fwd(him), out = [];
  for (const p of pawns(c, him)) {
    const h = p.square, front = sq(fileOf(h), rankOf(h) + d), f = front && c.get(front);
    if (!f || f.type !== 'p' || f.color !== me) continue;
    const link = s => [-1, 1].map(x => sq(fileOf(s) + x, rankOf(s) - d)).find(q => q && c.get(q)?.type === 'p' && c.get(q).color === him);
    if (!link(h) || [-1, 1].some(x => { const q = sq(fileOf(h) + x, rankOf(h) + d); return q && c.get(q)?.type === 'p' && c.get(q).color === him; })) continue; // h is the front of the chain
    let base = h; while (link(base)) base = link(base);
    out.push({ base, head: h });
  }
  return out;
}
function chain(c, m, me) {
  if (!quietMove(m)) return 'a capture or a check';
  const list = chains(c, me);
  if (!list.length) return 'no blocked pawn chain';
  const a = after(c.fen(), m);
  const hit = list.find(({ base }) => a.get(base) && attackers(a, base, me).map(x => (x === m.to ? m.from : x)).some(x => !attackers(c, base, me).includes(x)));
  if (!hit) return 'does not attack the base of a chain';
  if (!safeOn(a, m.to)) return 'the piece can be won there';
  return '';
}
export const oppositeCastled = c => {
  const w = kingOf(c, 'w'), b = kingOf(c, 'b');
  const side = s => (fileOf(s) <= 2 ? 'q' : fileOf(s) >= 6 ? 'k' : '');
  return rankOf(w) <= 2 && rankOf(b) >= 7 && !!side(w) && !!side(b) && side(w) !== side(b);
};
function storm(c, m, me, { lastUci = '', prevFen = '' } = {}) {
  if (m.piece !== 'p') return 'not a pawn move';
  if (/[+#]/.test(m.san) || m.promotion) return 'a check or a new queen';
  if (m.captured && m.captured !== 'p') return 'taking a piece is not a storm';
  if (m.captured && prevFen && lastUci.slice(2, 4) === m.to && new Chess(prevFen).get(m.to)) return 'only the recapture';
  if (!oppositeCastled(c)) return 'the kings are not castled on opposite sides';
  if (pieces(c).filter(p => p.type === 'q').length < 2) return 'the queens are off';
  if (Math.abs(fileOf(m.to) - fileOf(kingOf(c, other(me)))) > 2 || Math.abs(fileOf(m.to) - fileOf(kingOf(c, me))) < 3) return 'not a pawn on the side of his king';
  return '';
}
const HOME = { w: { n: ['b1', 'g1'], b: ['c1', 'f1'] }, b: { n: ['b8', 'g8'], b: ['c8', 'f8'] } };
function develop(c, m, me) {
  if (+c.fen().split(' ')[5] > 14) return 'after move 14';
  if (/[+#]/.test(m.san) || m.captured) return 'a capture or a check';
  if (/[kq]/.test(m.flags)) return '';
  if (HOME[me][m.piece]?.includes(m.from) && rel(m.to, me) > 1) return safeOn(after(c.fen(), m), m.to) ? '' : 'the piece can be won there';
  return 'not development or castling';
}
function simplify(c, m, me, { lastUci = '', prevFen = '' } = {}) {
  if (balance(c, me) < 2) return 'not ahead by 2 points';
  if (!m.captured || m.piece === 'k' || m.piece === 'p' || m.promotion) return 'not a trade of pieces';
  if (VAL[m.piece] !== VAL[m.captured]) return 'not an even trade';
  if (prevFen && lastUci) { const p = new Chess(prevFen), l = play(p, lastUci); if (l?.captured) return 'only the recapture'; }
  const a = after(c.fen(), m);
  if (!a.moves({ verbose: true }).some(x => x.to === m.to && x.captured)) return 'he cannot take back: it wins material';
  return '';
}
const IDEA = { openfile, rook7, outpost, break: pawnBreak, isolated, chain, storm, develop, simplify };
// the last few positions and their legal moves (a full list with its names is slow to make, and nine concepts ask for the same one)
const kept = new Map();
function position(fen) {
  let p = kept.get(fen);
  if (!p) { const c = new Chess(fen); p = { c, me: c.turn(), moves: c.moves({ verbose: true }) }; kept.set(fen, p); if (kept.size > 16) kept.delete(kept.keys().next().value); }
  return p;
}
// '' when the move shows the idea of `concept` on the board, else why not
export function ideaFails(concept, fen, uci, ctx = {}) {
  const { c, me, moves } = position(fen), m = moves.find(x => uciOf(x) === uci);
  if (!m) return 'not a legal move';
  return IDEA[concept](c, m, me, ctx);
}
// every legal move of the position that shows the same idea
export function ideaMoves(concept, fen, ctx = {}) {
  const { c, me, moves } = position(fen);
  return moves.filter(m => !IDEA[concept](c, m, me, ctx)).map(uciOf);
}

// does the move answer the lesson's question (js/lessons.js CONCEPT_ASK), good or bad as a move? Wider than ideaFails: a move that answers it as well as the
// lesson's move must be accepted, whether or not it would be a lesson of its own
export function answers(concept, fen, uci, ctx = {}) {
  const { c, me, moves } = position(fen), m = moves.find(x => uciOf(x) === uci);
  if (!m) return false;
  if (!ideaFails(concept, fen, uci, ctx)) return true;
  if (concept === 'openfile') return m.piece === 'r' && !pawns(c, me).some(q => q.square[0] === m.to[0]);
  if (concept === 'rook7') return m.piece === 'r' && rel(m.to, me) === 7 && rel(m.from, me) !== 7;
  if (concept === 'outpost') return m.piece === 'n' && rel(m.to, me) >= 5 && holeFor(c, m.to, me);
  if (concept === 'break') return m.piece === 'p' && !m.captured && pawns(after(fen, m), other(me)).some(q => attackers(after(fen, m), q.square, me).includes(m.to));
  if (concept === 'isolated') return !!isolaniWork(c, m, me) || (m.captured === 'p' && isolatedPawn(c, m.to));
  if (concept === 'chain') return chains(c, me).some(({ base }) => m.to === base || (after(fen, m).get(base) && attackers(after(fen, m), base, me).includes(m.to) && !attackers(c, base, me).includes(m.from)));
  if (concept === 'storm') return m.piece === 'p' && Math.abs(fileOf(m.to) - fileOf(kingOf(c, other(me)))) <= 2 && Math.abs(fileOf(m.to) - fileOf(kingOf(c, me))) >= 3;
  if (concept === 'develop') return /O-O/.test(m.san) || ('nb'.includes(m.piece) && rel(m.from, me) === 1);
  if (concept === 'simplify') return !!m.captured && m.piece !== 'p' && VAL[m.piece] === VAL[m.captured];
  return false;
}
// a check or a capture
export const loudMove = m => !!m.captured || /[+#]/.test(m.san);

/* ---------- the move is not a tactic (every quiet lesson) ---------- */
// a rook, bishop or queen that now looks through a piece of his at his king or queen: a pin or a skewer
function pins(fen, m) {
  if (!'rbq'.includes(m.piece)) return false;
  const c = new Chess(fen); play(c, uciOf(m));
  const dirs = [...(m.piece !== 'b' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : []), ...(m.piece !== 'r' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]] : [])];
  return dirs.some(([x, y]) => {
    const met = [];
    for (let f = fileOf(m.to) + x, r = rankOf(m.to) + y; sq(f, r) && met.length < 2; f += x, r += y) { const p = c.get(sq(f, r)); if (p) met.push(p); }
    const [a, b] = met;
    return !!b && a.color !== m.color && b.color !== m.color && 'nbr'.includes(a.type) && 'kq'.includes(b.type);
  });
}
// what needs no engine: nothing of his is hit at once, the piece that moves was not being chased, nothing of mine stands to be won
export function quietStatic(concept, fen, uci) {
  const { c, me, moves } = position(fen), him = other(me), m = moves.find(x => uciOf(x) === uci);
  if (!m) return 'not a legal move';
  if (c.inCheck()) return 'you are in check';
  const on = attackers(c, m.from, him).map(s => c.get(s));
  if (m.piece !== 'k' && on.length) {
    if (on.some(p => p.type !== 'k' && VAL[p.type] < VAL[m.piece])) return 'the piece that moves is attacked by a cheaper piece';
    if (!attackers(c, m.from, me).length) return 'the piece that moves is attacked and not defended';
  }
  const pass = passFen(fen);
  if (pass) for (const p of pieces(c)) if (p.color === me && p.type !== 'k' && p.type !== 'p' && (seeGainSwap(pass, p.square) ?? 0) >= 2) return `your ${p.type} on ${p.square} is hanging`;
  if (concept === 'simplify') return '';
  if (pins(fen, m)) return 'it pins or skewers: a tactic';
  for (const h of newHits(fen, uci)) {
    if (h.type === 'k') return 'a check';
    if (h.type === 'q') return 'hits his queen at once';
    // the fight for the file: a rook that faces his defended rook along it offers a trade, it wins nothing
    if (concept === 'openfile' && h.type === 'r' && h.defended && h.square[0] === m.to[0]) continue;
    if (h.type === 'r') return 'hits his rook at once';
    if (h.type !== 'p' && !h.defended) return 'hits a loose piece at once';
  }
  return '';
}

/* ---------- the engine's lines ---------- */
// does the line after the move use the idea? -> '' or why not. `moves`: the line played out (verbose moves), moves[0] is the move itself
function lineFails(concept, fen, uci, pv) {
  const c = new Chess(fen), me = c.turn(), m = c.moves({ verbose: true }).find(x => uciOf(x) === uci);
  const line = pvNet(fen, pv, me, 10).moves, rest = line.slice(1), mine = x => x.color === me;
  if (concept === 'openfile') {
    const f = m.to[0];
    const used = rest.some(x => (mine(x) && 'rq'.includes(x.piece) && x.to[0] === f && (x.from[0] !== f || x.captured || rel(x.to, me) >= 5))
      || (mine(x) && x.captured && x.to[0] === f && 'rq'.includes(x.piece))
      || (!mine(x) && x.to[0] === f && ('rq'.includes(x.piece) || x.to === m.to)));
    return used ? '' : 'the engine\'s line never uses the file';
  }
  if (concept === 'rook7') {
    const back = rest.slice(0, 2).find(x => mine(x) && x.from === m.to);
    if (back && rel(back.to, me) !== 7 && !back.captured) return 'the rook leaves the 7th at once';
    if (rest.slice(0, 5).some(x => !mine(x) && x.to === m.to && x.captured)) return 'the rook is taken on the 7th';
    return '';
  }
  if (concept === 'outpost') {
    let at = m.to;
    for (const x of rest.slice(0, 5)) {
      if (!mine(x) && x.to === at) return 'the knight is traded off at once';
      if (mine(x) && x.from === at) return 'the knight only passes through';
    }
    return '';
  }
  if (concept === 'break') {
    const files = [m.to.charCodeAt(0) - 98, m.to.charCodeAt(0) - 97, m.to.charCodeAt(0) - 96].filter(f => f >= 0 && f < 8).map(f => FILES[f]);
    const opens = rest.slice(0, 7).some(x => x.piece === 'p' && x.captured === 'p' && (files.includes(x.to[0]) || files.includes(x.from[0])))
      || rest.slice(0, 7).some(x => x.piece === 'p' && x.from === m.to) // the pawn goes on: the centre closes
      || rest.slice(0, 7).some(x => x.captured === 'p' && x.to === m.to);
    return opens ? '' : 'the line opens or shuts nothing';
  }
  if (concept === 'isolated') {
    const w = isolaniWork(c, m, me), t = w.target;
    const k = new Chess(fen); play(k, uci);
    const before = new Set(k.attackers(t, me));
    let at = m.to, used = false;
    for (const x of rest) {
      const p = new Chess(x.after);
      if (mine(x) && x.to === t && x.captured) used = true;
      if (p.get(t)?.type === 'p' && p.attackers(t, me).some(s => !before.has(s))) used = true; // more of mine come to the pawn
      if (!mine(x) && p.get(t)?.type === 'p' && p.attackers(t, other(me)).includes(x.to) && !new Chess(fen).attackers(t, other(me)).includes(x.from)) used = true; // he has to come and hold it
    }
    if (w.kind === 'blockade' && !rest.slice(0, 5).some(x => (mine(x) && x.from === at) || (!mine(x) && x.to === at))) used = true; // the blockader stays
    if (rest.slice(0, 6).some(x => mine(x) && /[+#]/.test(x.san))) return 'the king is the real target';
    return used ? '' : 'the engine\'s line never works on the pawn';
  }
  if (concept === 'chain') {
    const hit = chains(c, me), k = new Chess(fen); play(k, uci);
    const used = rest.slice(0, 9).some(x => hit.some(h => {
      if (x.to === h.base || x.to === h.head) return true; // taken, or pushed back against
      if (!mine(x) && x.from === h.base && x.to === uci.slice(2, 4)) return true; // the base leaves to take the pawn that hit it (the Benko ...b5 cxb5)
      const p = new Chess(x.after);
      if (p.get(h.base)?.type !== 'p') return false;
      return p.attackers(h.base, me).length > k.attackers(h.base, me).length // more of mine come to the base
        || (!mine(x) && p.attackers(h.base, other(me)).includes(x.to) && !k.attackers(h.base, other(me)).includes(x.from)); // he has to come and hold it
    }));
    return used ? '' : 'the engine\'s line never works on the chain';
  }
  if (concept === 'storm') {
    const kf = fileOf(kingOf(c, other(me))), near = s => Math.abs(fileOf(s) - kf) <= 2;
    const on = m.captured ? true : rest.slice(0, 9).some(x => (mine(x) && x.piece === 'p' && near(x.to)) // the pawns go on
      || (x.piece === 'p' && x.captured && near(x.to)) // a file opens
      || (mine(x) && x.from === m.to));
    return on ? '' : 'the engine\'s line never goes on with the storm';
  }
  return '';
}

/* ---------- the whole check ---------- */
// scores are in pawns from the side to move; a mate is 100 minus its length
export const scoreOf = l => (l.mate != null ? (l.mate > 0 ? 100 - l.mate : -100 - l.mate) : l.v);
export const winOf = l => winW(l.mate != null ? (l.mate > 0 ? 10000 : -10000) : Math.round(l.v * 100));

// data: { fen, uci?, lastUci?, prevFen?, top: [{ uci, v|mate, pv }] (MultiPV 4), more: lines searched apart (a check, a capture or another answer that
// top does not reach), nul: { v|mate, pv } | null (his best line if you passed, v still from your side), threat: the same after the move: your best
// line if he passed (null when he is in check) }.
// -> { ok, why, best, accept, gap (the best other move is this much worse), win }
export function judge(concept, data) {
  const { fen, top, nul, more = [], lastUci = '', prevFen = '' } = data, ctx = { lastUci, prevFen };
  const no = why => ({ ok: false, why });
  if (!top?.length) return no('no engine lines');
  const best = scoreOf(top[0]);
  // the stored answer: the given move, else the engine's best move that shows the idea
  const idea = l => !ideaFails(concept, fen, l.uci, ctx);
  const mine = data.uci ? top.find(l => l.uci === data.uci) : top.find(l => idea(l) && best - scoreOf(l) <= SAME);
  if (data.uci) { const bad = ideaFails(concept, fen, data.uci, ctx); if (bad) return no(bad); }
  if (!mine) return no(data.uci ? 'the move is not among the engine\'s best' : 'the best move does not show the idea');
  const uci = mine.uci;
  if (best - scoreOf(mine) > SAME) return no(`not the best move (${(best - scoreOf(mine)).toFixed(2)} short)`);
  const bad = quietStatic(concept, fen, uci);
  if (bad) return no(bad);
  const me = fen.split(' ')[1], win = winOf(mine);
  if (concept !== 'simplify' && (win < WIN_LO || win > WIN_HI)) return no(`the game is decided (${Math.round(win)}%)`);
  if (concept === 'simplify' && win < 60) return no(`not clearly winning (${Math.round(win)}%)`);
  if (mine.mate != null) return no('a forced mate');
  // nothing is hanging: passing the turn loses nothing
  if (nul) {
    if (nul.mate != null && nul.mate < 0) return no('he threatens mate');
    const p = passFen(fen);
    if (p && pvNet(p, nul.pv, me, 5).net <= -1) return no('he threatens to win material');
  }
  // not a hit and run, not a sacrifice
  const line = pvNet(fen, mine.pv, me, 6);
  if (line.mate) return no('it mates');
  if (concept !== 'simplify' && line.net >= 2) return no('the line wins a piece: a tactic');
  if (concept === 'break' && line.net >= 1) return no('the line grabs a pawn');
  if (concept !== 'storm' && line.net <= -2) return no('a sacrifice');
  if (concept === 'storm' && line.net <= -3) return no('a sacrifice');
  if (concept === 'simplify' && line.net >= 2) return no('the line wins more material: not just a trade');
  const lf = lineFails(concept, fen, uci, mine.pv);
  if (lf) return no(lf);
  // and it does not start a tactic: were it your move again, you would not mate or win a piece
  if (concept !== 'simplify') {
    const t = data.threat;
    if (t === undefined) return no('what the move threatens was not searched');
    if (t) {
      if (t.mate != null && t.mate > 0 && concept !== 'storm') return no('it threatens mate: an attack, not the idea');
      const k = new Chess(fen); play(k, uci);
      const p = passFen(k.fen());
      if (p && pvNet(p, t.pv, me, 3).net >= 2 && concept !== 'storm') return no('it threatens to win a piece: a tactic');
    }
  }
  // the question names the idea, so another good move is fine (the app says so and asks again) unless it is a check or a capture: then the
  // position is about that, not about the lesson
  const c = new Chess(fen), all = [...top, ...more], legal = new Map(c.moves({ verbose: true }).map(m => [uciOf(m), m]));
  // every move that answers the question as well as the lesson's move is accepted with it
  const accept = [uci, ...all.filter(l => l.uci !== uci && scoreOf(l) >= scoreOf(mine) - SAME - 1e-9 && answers(concept, fen, l.uci, ctx)).map(l => l.uci)];
  if (concept !== 'simplify') {
    const loud = all.find(l => !accept.includes(l.uci) && best - scoreOf(l) <= MARGIN + 1e-9 && loudMove(legal.get(l.uci)));
    if (loud) return no(`a check or a capture is nearly as good (${legal.get(loud.uci).san}): tactics`);
  }
  const rest = all.filter(l => !accept.includes(l.uci)).map(scoreOf), gap = rest.length ? best - Math.max(...rest) : 0;
  if (concept !== 'simplify' && gap > SHARP) return no(`every other move is ${gap.toFixed(1)} pawns worse: tactics decide here, not the idea`);
  return { ok: true, why: '', best: uci, accept: [...new Set(accept)], gap: Math.max(0, Math.min(gap, 99)), win };
}
