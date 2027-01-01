// Facts about a move that the board itself proves, for the one sentence that says why a move is bad or the other one better: what his answer
// threatens, what the move gave up, what the better move does, whether an earlier threat still works, and what a punishment saves, attacks and
// wins by the end of its line. Pure (no DOM); no sentence here rests on an evaluation. Hebrew: js/i18n-he-explain.js; tests/reasons.test.mjs; tools/check_reasons.mjs checks every one on real positions.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, attacksFrom, seeGain, nullMoveFen, captureNet, pvToSan, sameMove } from './core.js';
import { settledTrade, tradeOf, wonWords, ORDER } from './trade.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const pieces = c => c.board().flat().filter(Boolean);
const relRank = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
const centreDist = sq => Math.max(Math.abs(sq.charCodeAt(0) - 100.5), Math.abs(+sq[1] - 4.5));
const castles = m => /[kq]/.test(m.flags);
// Was `front` already pinned (or x-rayed) against `back` by a bishop, rook or queen of `by` in `c`? A pin that was there is not what a move does.
export function pinnedAlready(c, front, back, by) {
  const x = front.charCodeAt(0) - back.charCodeAt(0), y = +front[1] - +back[1];
  if ((!x && !y) || (x && y && Math.abs(x) !== Math.abs(y))) return false;
  const dx = Math.sign(x), dy = Math.sign(y), sliders = dx && dy ? 'bq' : 'rq';
  let past = false;
  for (let f = back.charCodeAt(0) + dx, r = +back[1] + dy; f >= 97 && f <= 104 && r >= 1 && r <= 8; f += dx, r += dy) {
    const sq = String.fromCharCode(f) + r, p = c.get(sq);
    if (sq === front) { if (!p) return false; past = true; }
    else if (p) return past && p.color === by && sliders.includes(p.type);
  }
  return false;
}
// if the side to move in `fen` passed, would the other side have a mate in one? (false when passing is not possible: in check)
export function threatensMate(fen) {
  const n = nullMoveFen(fen);
  return !!n && new Chess(n).moves().some(m => m.endsWith('#'));
}

// What his answer `uci` in `fenAfter` (after my move) threatens: a mate, or a piece of mine the moved piece did not attack before and that he can
// now win (or a queen or rook hit by something cheaper). -> { san, mate: true } | { san, piece, square } | null. The words: threatLine here,
// js/sharetext.js on a shared game's page.
export function threatFact(fenAfter, uci, me) {
  const c = new Chess(fenAfter), before = new Chess(fenAfter), mv = play(c, uci);
  if (!mv || c.isCheckmate()) return null;
  if (!c.inCheck() && threatensMate(c.fen())) return { san: mv.san, mate: true };
  const was = new Set(attacksFrom(before, mv.from)), after = c.fen();
  const hit = attacksFrom(c, mv.to).map(sq => ({ sq, p: c.get(sq) }))
    .filter(x => x.p && x.p.color === me && x.p.type !== 'k' && !was.has(x.sq) && seeGain(after, x.sq) >= 1 && seeGain(fenAfter, x.sq) < 1) // (what already hung is no news)
    .sort((a, b) => VAL[b.p.type] - VAL[a.p.type])[0];
  return hit ? { san: mv.san, piece: hit.p.type, square: hit.sq } : null;
}
// -> "He answers X, threatening mate." / "He answers X, attacking your knight on f6.", '' when neither
export function threatLine(fenAfter, uci, me) {
  const t = threatFact(fenAfter, uci, me);
  return !t ? '' : t.mate ? `He answers ${t.san}, threatening mate.` : `He answers ${t.san}, attacking your ${PIECE_NAME[t.piece]} on ${t.square}.`;
}

// What his answer does to the shape of my game, when it attacks nothing he can win yet: it pins a piece of mine, or brings a pawn of his to one
// step from queening. -> "He answers X, pinning your knight on f3 to your queen." / "He answers X, and his pawn is one step from queening." / ''
export function shapeLine(fenAfter, uci, me) {
  const c = new Chess(fenAfter), before = new Chess(fenAfter), mv = play(c, uci);
  if (!mv || c.isCheckmate() || seeGain(c.fen(), mv.to) >= 1) return ''; // (a piece I can simply win pins nothing)
  if (mv.piece === 'p' && !mv.promotion && relRank(mv.to, mv.color) === 7) return `He answers ${mv.san}, and his pawn is one step from queening.`;
  const dirs = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] }, d = mv.promotion || mv.piece;
  for (const [x, y] of d === 'q' ? [...dirs.b, ...dirs.r] : dirs[d] || []) {
    const met = [];
    for (let f = mv.to.charCodeAt(0) + x, r = +mv.to[1] + y; f >= 97 && f <= 104 && r >= 1 && r <= 8 && met.length < 2; f += x, r += y) {
      const sq = String.fromCharCode(f) + r, p = c.get(sq); if (p) met.push({ sq, ...p });
    }
    const [a, b] = met;
    // pinned: a piece of mine (not a pawn) with my king, or something worth more than both it and the piece pinning it, behind
    if (b && a.color === me && b.color === me && a.type !== 'p' && a.type !== 'k' && (b.type === 'k' || (VAL[b.type] > VAL[a.type] && VAL[b.type] > VAL[d])) && !pinnedAlready(before, a.sq, b.sq, mv.color))
      return `He answers ${mv.san}, pinning your ${PIECE_NAME[a.type]} on ${a.sq} to your ${PIECE_NAME[b.type]}.`;
  }
  return '';
}

// The better line's own answer is the same move: what it threatens there (threatFact), or null. Where it threatens the same, the move made
// did not give it to him. `best`: the best line before the move (uci), `reply`: his answer after the move made.
export function afterBestToo(fenBefore, best, reply, me) {
  if (!best || !reply || !best[1] || !sameMove(best[1], reply)) return null;
  const c = new Chess(fenBefore); if (!play(c, best[0])) return null;
  const now = c.fen(), d = new Chess(now), m = play(d, reply);
  return m && seeGain(d.fen(), m.to) < 1 ? threatFact(now, reply, me) : null; // (where his man would be taken there, it is not the same answer)
}

// A sentence about what a move does is said of the move on the board. Said of the move that was NOT played, it has to say so first,
// else "d6 attacks his knight" is read with the pawn still on d5. Same words as js/keyrev.js betterSay (translated in js/i18n.js).
export const betterWas = (san, say) => (say.startsWith(san + ' ') ? `Better was ${san}: it${say.slice(san.length)}` : say);

// What the better move `best` does that can be seen on the board (beyond what it takes, checks, hits and pins: explainBetter says those).
// `played`: the move made instead (uci, or null): a fact it shares is not why the other one is better. `line`: his best line after that move:
// with it, a piece of mine is said to be saved or defended only when he takes it there. -> one sentence that names `best`, or ''.
export function betterFact(fen, best, played = null, line = null) {
  const c = new Chess(fen), me = c.turn(), mv = play(c, best);
  if (!mv || c.isCheckmate()) return '';
  const after = c.fen(), d = new Chess(fen), other = played ? play(d, played) : null, otherFen = other ? d.fen() : null;
  if (!c.inCheck() && threatensMate(after) && !(otherFen && threatensMate(otherFen))) return `${mv.san} threatens mate.`;
  const trap = trapped(fen, best); // (proved with every answer played out, so also when the moving piece can be taken)
  if (trap && !(other && trapped(fen, played)?.square === trap.square)) return trap.pinned ? `${mv.san} pins his ${PIECE_NAME[trap.piece]} on ${trap.square} to his king.` : `${mv.san} traps his ${PIECE_NAME[trap.piece]} on ${trap.square}.`;
  if (mv.piece !== 'k' && seeGain(after, mv.to) >= 1) return ''; // it can be taken: what else it does is not the point
  // it wins a man that was simply there: that is the point, not what else it does
  if (mv.captured && !mv.promotion && !mv.flags.includes('e') && seeGain(fen, mv.to) >= VAL[mv.captured] && !(other && other.to === mv.to)) return `${mv.san} takes his ${PIECE_NAME[mv.captured]}.`;
  // does he take the piece of mine on `sq` early in his line after the move made? (it may move on before he does)
  const lost = sq => {
    if (!line || !otherFen) return true;
    const b = new Chess(otherFen); let at = sq;
    for (let i = 0; i < Math.min(line.length, 5); i++) {
      const m = play(b, line[i]); if (!m) return false;
      if (m.color === me) { if (m.from === at) at = m.to; } else if (m.captured && m.to === at) return true;
    }
    return false;
  };
  // a piece of mine that was about to be lost, safe after the better move and still not after the other one
  const start = new Chess(fen);
  const loose = pieces(start).filter(p => p.color === me && p.type !== 'k' && seeGain(fen, p.square) >= (p.type === 'p' ? 1 : 2))
    .sort((a, b) => VAL[b.type] - VAL[a.type]);
  for (const p of loose) {
    const at = m => (m && m.from === p.square ? m.to : p.square), now = at(mv), then = at(other);
    if (seeGain(after, now) >= 1) continue;
    if (otherFen) { const q = new Chess(otherFen).get(then); if (!q || q.color !== me || seeGain(otherFen, then) < 1) continue; }
    if (!lost(then)) continue;
    return mv.from === p.square ? `${mv.san} moves your ${PIECE_NAME[p.type]} out of danger.` : `${mv.san} keeps your ${PIECE_NAME[p.type]} on ${p.square} safe.`;
  }
  const him = me === 'w' ? 'b' : 'w';
  // what the move made leaves for him to win (a piece neither move touched) and this one does not, though he hits it here too
  const kept = !other ? null : pieces(c).filter(p => p.color === me && p.type !== 'k' && ![mv.to, other.from, other.to].includes(p.square)
    && d.get(p.square)?.type === p.type && d.get(p.square).color === me && c.attackers(p.square, him).length && seeGain(after, p.square) < 1 && seeGain(otherFen, p.square) >= 1 && lost(p.square))
    .sort((a, b) => VAL[b.type] - VAL[a.type])[0];
  if (kept) return `${mv.san} keeps your ${PIECE_NAME[kept.type]} on ${kept.square} defended.`;
  if (castles(mv)) return other && castles(other) ? '' : `${mv.san} takes your king out of the centre.`;
  const pass = nullMoveFen(after);
  // what the move newly threatens to win (it could not be won before it, and the other move does not hit it)
  const threat = pawn => !pass ? null : pieces(c).filter(p => p.color === him && p.type !== 'k' && (p.type === 'p') === pawn
    && c.attackers(p.square, me).includes(mv.to) && !start.attackers(p.square, me).includes(mv.from)
    && seeGain(pass, p.square) >= 1 && seeGain(fen, p.square) < 1 && !(other && d.attackers(p.square, me).includes(other.to)))
    .sort((a, b) => VAL[b.type] - VAL[a.type])[0];
  const hit = threat(false);
  if (hit) return `${mv.san} attacks his ${PIECE_NAME[hit.type]} on ${hit.square}.`;
  const pawnFiles = new Set(pieces(c).filter(p => p.type === 'p').map(p => p.square[0]));
  if (mv.piece === 'p' && relRank(mv.to, me) >= 5 && !pieces(c).some(p => p.type === 'p' && p.color !== me && Math.abs(p.square.charCodeAt(0) - mv.to.charCodeAt(0)) <= 1 && relRank(p.square, me) > relRank(mv.to, me))) return `${mv.san} pushes your passed pawn.`;
  if (mv.piece === 'r' && !mv.captured) {
    if (relRank(mv.to, me) === 7 && relRank(mv.from, me) !== 7 && !(other && other.piece === 'r' && relRank(other.to, me) === 7)) return `${mv.san} puts your rook on the seventh rank.`;
    const wasOpen = !pieces(start).some(p => p.type === 'p' && p.square[0] === mv.from[0]);
    if (!pawnFiles.has(mv.to[0]) && !wasOpen && !(other && other.piece === 'r' && !pawnFiles.has(other.to[0]))) return `${mv.san} puts your rook on an open file.`;
  }
  const develops = m => m && 'nb'.includes(m.piece) && relRank(m.from, me) === 1 && relRank(m.to, me) > 1;
  const endgame = !pieces(c).some(p => p.type === 'q') && pieces(c).filter(p => !'kp'.includes(p.type)).length <= 4;
  // (after the opening only from its own starting square: a piece that went back home once is not "brought out")
  if (develops(mv) && !mv.captured && (+fen.split(' ')[5] <= 12 || (!endgame && (mv.piece === 'n' ? 'bg' : 'cf').includes(mv.from[0]))) && !develops(other)) return `${mv.san} brings out your ${PIECE_NAME[mv.piece]}.`;
  if (mv.piece === 'k' && endgame && centreDist(mv.to) < centreDist(mv.from) && !(other && other.piece === 'k' && centreDist(other.to) < centreDist(other.from))) return `${mv.san} brings your king towards the centre.`;
  // a piece of mine he could take where it stands (at a price), out of his reach after the move; the move made leaves it there
  const before = 'nbrq'.includes(mv.piece) && !start.inCheck() && !c.attackers(mv.to, him).length && nullMoveFen(fen);
  const hunter = !before || (other && (other.from === mv.from || !d.attackers(mv.from, him).length)) ? null
    : new Chess(before).moves({ verbose: true }).filter(m => m.to === mv.from && m.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0];
  if (hunter && lost(mv.from)) return `${mv.san} moves your ${PIECE_NAME[mv.piece]} away from his ${PIECE_NAME[hunter.piece]}.`;
  const weak = threat(true);
  if (weak) return `${mv.san} attacks his pawn on ${weak.square}.`;
  // a piece of mine he attacks, with no more defenders than attackers, gets one more: proved by taking back after his capture
  const held = pieces(c).filter(p => p.color === me && p.type !== 'k' && p.square !== mv.to && c.attackers(p.square, me).includes(mv.to)
    && c.attackers(p.square, me).length > start.attackers(p.square, me).length && start.attackers(p.square, him).length
    && start.attackers(p.square, him).length >= start.attackers(p.square, me).length && !(other && d.attackers(p.square, me).includes(other.to)))
    .sort((a, b) => VAL[b.type] - VAL[a.type])
    .find(p => { const e = new Chess(after), take = e.moves({ verbose: true }).filter(m => m.to === p.square && m.captured).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0];
      return !!take && !!e.move(take.san) && e.moves({ verbose: true }).some(m => m.from === mv.to && m.to === p.square); });
  if (held && lost(other && other.from === held.square ? other.to : held.square)) return `${mv.san} adds a defender to your ${PIECE_NAME[held.type]} on ${held.square}.`;
  // the king on its own back rank with nowhere to step forward, and he still has a rook or a queen: the move opens a square
  const boxed = b => { const k = pieces(b).find(p => p.type === 'k' && p.color === me).square; return relRank(k, me) === 1 && ![-1, 0, 1].some(x => {
    const f = String.fromCharCode(k.charCodeAt(0) + x), sq = f + (me === 'w' ? 2 : 7); return f >= 'a' && f <= 'h' && b.get(sq)?.color !== me && !b.attackers(sq, him).length; }); };
  // (a knight's- or rook's-pawn move only: an f- or c-pawn is moved for other things)
  if (mv.piece === 'p' && 'abgh'.includes(mv.from[0]) && !start.inCheck() && pieces(c).some(p => p.color === him && 'rq'.includes(p.type)) && boxed(start) && !boxed(c) && !(other && !boxed(d))) return `${mv.san} gives your king an escape square.`;
  const mine = (b, file, col) => pieces(b).some(p => p.type === 'p' && p.color === col && p.square[0] === file);
  if (mv.piece === 'r' && !mv.captured && !mine(c, mv.to[0], me) && mine(c, mv.to[0], him) && mine(start, mv.from[0], me) && !(other && other.piece === 'r' && !mine(d, other.to[0], me))) return `${mv.san} puts your rook on a half-open file.`;
  const joined = b => { const r = pieces(b).filter(p => p.type === 'r' && p.color === me); return r.length === 2 && b.attackers(r[0].square, me).includes(r[1].square); };
  if (joined(c) && !joined(start) && !(other && joined(d))) return `${mv.san} connects your rooks.`;
  return '';
}

const rights = (fen, me) => (fen.split(' ')[2] || '').split('').filter(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w')).length;
// What the move made gave up, said without naming the better one: the right to castle, a castle that was the move, a mate threat that was there.
// Only when the best move does not give the same thing up. -> one sentence, or ''.
export function missedFact(fen, played, best, san) {
  if (!best || best === played) return '';
  const a = new Chess(fen), me = a.turn(), mine = play(a, played), b = new Chess(fen), top = play(b, best);
  if (!mine || !top || a.isCheckmate()) return '';
  if (!castles(mine) && 'kr'.includes(mine.piece) && rights(fen, me) && !rights(a.fen(), me) && (castles(top) || rights(b.fen(), me))) return `After ${san} you can no longer castle.`;
  if (castles(top) && !castles(mine)) return `${san} misses a chance to castle.`;
  if (!b.isCheckmate() && !b.inCheck() && !a.inCheck() && threatensMate(b.fen()) && !threatensMate(a.fen())) return `${san} misses a chance to threaten mate.`;
  return '';
}

// A threat that was on the board before my move (`move`, found in the position with me passing): does it still work after my move? Yes when it
// is his best answer, when it now mates, or when it is a capture that still wins material. `reply`: the line searched after my move (uci).
// `mate`: the threat was a mate in one, and only a mate is that threat still.
export function threatStands(fenAfter, reply, move, mate = false) {
  if (!mate && reply && reply[0] && sameMove(reply[0], move)) return true;
  const c = new Chess(fenAfter), m = play(c, move);
  if (!m) return false;
  return c.isCheckmate() || (!!m.captured && captureNet(fenAfter, move) >= 1);
}

// What the punishing move `uci` does besides taking or checking, each proved on the board: the mate it threatens or stops, the piece of mine it
// saves (could be won before it, not after), and his pieces I could win if he passed (`still`: I could before the move too).
// -> { san, mate, stops, saved: { piece, square, moved } | null, hits: [{ piece, square, still }] }, or null when the move is not legal
export function punFacts(fen, uci) {
  const c = new Chess(fen), me = c.turn(), mv = play(c, uci);
  if (!mv || c.isCheckmate()) return null;
  const after = c.fen(), mate = !c.inCheck() && threatensMate(after), stops = !mate && threatensMate(fen) && !c.moves().some(m => m.endsWith('#'));
  const start = new Chess(fen);
  // (not after a check: he has to answer it first, so what he cannot take now is not yet safe)
  const saved = c.inCheck() ? null : pieces(start).filter(p => p.color === me && p.type !== 'k' && seeGain(fen, p.square) >= (p.type === 'p' ? 1 : 2))
    .map(p => ({ piece: p.type, square: p.square === mv.from ? mv.to : p.square, moved: p.square === mv.from }))
    .filter(x => c.get(x.square) && c.get(x.square).color === me && seeGain(after, x.square) < 1)
    .sort((a, b) => VAL[b.piece] - VAL[a.piece])[0] || null;
  const pass = nullMoveFen(after), now = start.moves({ verbose: true });
  const hits = !pass ? [] : pieces(c).filter(p => p.color !== me && p.type !== 'k' && seeGain(pass, p.square) >= 1)
    .map(p => ({ piece: p.type, square: p.square, still: now.some(m => m.to === p.square && m.captured && captureNet(fen, m.from + m.to + (m.promotion || '')) >= 1) }))
    // ("attacks" only when the move adds an attacker: the same pieces on it as before is not the move attacking it)
    .filter(x => x.still || c.attackers(x.square, me).some(s => !start.attackers(x.square, me).includes(s === mv.to ? mv.from : s)))
    .sort((a, b) => VAL[b.piece] - VAL[a.piece]);
  const queening = !!pass && new Chess(pass).moves({ verbose: true }).some(m => m.promotion); // (a pawn one step from queening is a threat)
  return { san: mv.san, mate, stops, saved, hits, queening };
}

/* ---- a trap: one piece of his is lost whatever he does, proved by playing every answer out ---- */
// (chess.js's internal move list and make / undo: moves({ verbose }) writes SAN and two FENs for every move, far too slow for a search)
// What the move does, asked on the board alone (no history, no hash; chess.js's own legality test keeps both and was most of a search's time):
// 0 not legal, 1 legal, 2 legal and check (looked for only with `checks`). The board is left as it was.
function look(c, m, checks) {
  const b = c._board, us = m.color, them = us === 'w' ? 'b' : 'w', king = m.piece === 'k' ? m.to : c._kings[us], mover = b[m.from], took = b[m.to];
  const ep = m.piece === 'p' && m.captured && !took ? (m.from & 0xf0) | (m.to & 7) : -1, passed = ep < 0 ? null : b[ep];
  const side = m.piece === 'k' ? m.to - m.from : 0, rook = side === 2 ? m.to + 1 : side === -2 ? m.to - 2 : -1, hop = (m.from + m.to) >> 1;
  b[m.from] = undefined; b[m.to] = m.promotion ? { type: m.promotion, color: us } : mover;
  if (ep >= 0) b[ep] = undefined;
  if (rook >= 0) { b[hop] = b[rook]; b[rook] = undefined; }
  let out = king >= 0 && c._attacked(them, king) ? 0 : 1;
  if (out && checks && c._kings[them] >= 0 && c._attacked(us, c._kings[them])) out = 2;
  if (rook >= 0) { b[rook] = b[hop]; b[hop] = undefined; }
  if (ep >= 0) b[ep] = passed;
  b[m.from] = mover; b[m.to] = took;
  return out;
}
// The work of one winsSurely call, in positions whose moves are generated (each is a bounded amount of work): the only count that bounds its
// time, the captures played out included. Spent: every search stops and the answer is "not sure". (Infinity: no call of it is running.)
const WORK = 20000;
let work = Infinity;
const pseudo = c => (work--, c._moves({ legal: false }));
export { look as moveLook, pseudo as moveList }; // (for tests/facts.test.mjs: they must agree with chess.js's own legality and check)
const legal = c => pseudo(c).filter(m => look(c, m));
const anyLegal = c => pseudo(c).some(m => look(c, m));
const make = (c, m) => c._makeMove(m), undo = c => c._undoMove();
const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const swing = m => (m.captured ? WORTH[m.captured] : 0) + (m.promotion ? WORTH[m.promotion] - 1 : 0);
// what the side to move can still win by captures and queenings (it may stop at any time)
function quiesce(c, alpha, beta, depth = 0) {
  if (alpha < 0) alpha = 0;
  if (alpha >= beta || depth >= 8 || work < 0) return alpha; // (out of work: the value is wrong and the answer is thrown away)
  const caps = pseudo(c).filter(m => (m.captured || m.promotion) && look(c, m)).sort((a, b) => swing(b) - swing(a) || WORTH[a.piece] - WORTH[b.piece]);
  for (const m of caps) {
    make(c, m); const v = swing(m) - quiesce(c, swing(m) - beta, swing(m) - alpha, depth + 1); undo(c);
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return alpha;
}
const mated = c => c.isCheck() && !anyLegal(c);
const mateInOne = c => pseudo(c).some(m => { if (look(c, m, true) !== 2) return false; make(c, m); const x = !anyLegal(c); undo(c); return x; });
// the most the side to move wins by taking on `at` first (-99: it cannot); a capture that lets him mate at once counts for nothing
function takes(c, at, need) {
  let best = -99;
  for (const m of pseudo(c)) {
    if (m.to !== at || !m.captured || !look(c, m)) continue;
    make(c, m); let v = swing(m) - quiesce(c, -99, 99); if (v >= need && mateInOne(c)) v = -99; undo(c);
    if (v > best) best = v;
    if (best >= need) break;
  }
  return best;
}
const ALG = i => 'abcdefgh'[i & 15] + (8 - (i >> 4));
// Is the mover of `uci` surely `need` pawns up after it? Every answer is played out; then he may take, get out of a check, or check again
// (`depth` more checks or evasions, each with every answer again). A fork, a skewer, a hanging or a trapped-by-check piece is proved this way.
// Material already taken counts only if, after each quiet answer of his, a move of mine still keeps it: a grab that walks into a pin, a skewer
// or a counter-attack is not a win. Neither is one he can better by checking before he takes back.
// A win that needs a quiet move later is proved only through the moves of `line` (the engine's, from `fen`): they are tried as his too, and
// every answer of mine is still played out, so a move from the line can only add a proof, never assume one.
export function winsSurely(fen, uci, need, line = null, depth = line ? 2 : 1, nodes = 4000) {
  const c = new Chess(fen), first = legal(c).find(m => ALG(m.from) + ALG(m.to) === uci.slice(0, 4) && (!m.promotion || m.promotion === (uci[4] || 'q')));
  if (!first) return false;
  make(c, first);
  const budget = { left: nodes, his: new Set((line || []).filter((u, i) => i && i % 2 === 0).slice(0, 3).map(u => u.slice(0, 4))) };
  work = WORK;
  try { return holds(c, need - swing(first), depth, budget) && work >= 0; } finally { work = Infinity; }
}
// winsSurely proves how much `uci` wins, not which pieces. Are they `words` (js/trade.js wonWords, `n` pawns net) against every answer that holds
// the win to `n`? And, with `square`, does the piece standing there go every time? Captures and ways out of check are played, either side free to
// stop, until the mover has taken what is named; before that he may also check or make a move of `line` (the engine's), twice. An answer that lets
// him take more is no defence of this size, one not seen to the end is "no".
export function namedAlways(fen, uci, words, n, credit = '', square = '', line = []) {
  const c = new Chess(fen), first = legal(c).find(m => ALG(m.from) + ALG(m.to) === uci.slice(0, 4) && (!m.promotion || m.promotion === (uci[4] || 'q')));
  if (!first || first.promotion) return false;
  const named = st => {
    const mine = {}, his = {};
    let net = 0;
    for (const t of ORDER) {
      mine[t] = [...st.won].filter(x => x === t).length; his[t] = [...st.gave + credit].filter(x => x === t).length;
      net += WORTH[t] * (mine[t] - his[t]);
    }
    if (net > n) return true;
    return net === n && (!square || st.got) && wonWords({ mine, his, net, promo: false }).replace(/^the exchange \(.*\)$/, 'the exchange') === words;
  };
  // the mover takes (`st.at`: where the named piece stands), or the other side does
  const taking = (st, m) => ({ won: st.won + (m.captured || ''), gave: st.gave, at: st.at, got: st.got || (!!m.captured && m.to === st.at) });
  const losing = (st, m) => ({ won: st.won, gave: st.gave + (m.captured || ''), at: m.from === st.at ? m.to : st.at, got: st.got });
  const later = new Set(line.filter((u, i) => i && i % 2 === 0).slice(0, 3).map(u => u.slice(0, 4)));
  function mine(st, depth, more) {
    const check = c.isCheck();
    if (!check && named(st)) return true;
    if (depth >= 8) return false;
    const moves = legal(c).sort((a, b) => swing(b) - swing(a));
    for (const m of moves) {
      if (!check && !m.captured) continue;
      if (work < 0 || m.promotion) return false;
      make(c, m); const ok = his(taking(st, m), depth + 1, check && !m.captured, more); undo(c);
      if (ok) return true;
    }
    if (check || !more) return false;
    for (const m of moves) {
      if (m.captured || m.promotion) continue;
      const its = later.has(ALG(m.from) + ALG(m.to));
      if (!its && look(c, m, true) !== 2) continue;
      if (work < 0) return false;
      make(c, m); const ok = his(st, depth + 1, !c.isCheck(), more - 1); undo(c);
      if (ok) return true;
    }
    return false;
  }
  // `free`: the mover only stepped out of a check, so every move here is looked at, as after `uci` itself
  function his(st, depth, free, more) {
    const check = c.isCheck(), moves = legal(c);
    if (!moves.length) return check;
    if (mateInOne(c)) return false; // (not this count's to settle)
    if (!check && !free && !named(st)) return false;
    if (depth >= 8) return false;
    for (const m of moves) {
      if (!free && !check && !m.captured) continue;
      if (work < 0) return false;
      make(c, m); const ok = mateInOne(c) || mine(losing(st, m), depth + 1, more); undo(c);
      if (!ok) return false;
    }
    return true;
  }
  const at = square ? 16 * (8 - square[1]) + square.charCodeAt(0) - 97 : -1; // (the board's own numbering)
  work = WORK;
  try {
    make(c, first);
    const st = taking({ won: '', gave: '', at, got: false }, first);
    return his(st, 0, true, 2) && work >= 0;
  } finally { work = Infinity; }
}
// my turn: is he still `need` up whatever I play?
function holds(c, need, depth, budget) {
  const moves = legal(c);
  if (!moves.length) return c.isCheck();
  moves.sort((a, b) => swing(b) - swing(a));
  for (const m of moves) {
    if (--budget.left < 0 || work < 0) return false;
    make(c, m); const ok = gets(c, need + swing(m), depth, budget); undo(c);
    if (!ok) return false;
  }
  return true;
}
// he may take `spare` back and the win stands. Can he take more by checking first, before he takes back?
function between(c, spare, budget) {
  for (const q of pseudo(c)) {
    if (swing(q) || look(c, q, true) !== 2) continue; // (captures and queenings are quiesce's own)
    make(c, q);
    let works = true;
    for (const e of legal(c).sort((a, b) => swing(b) - swing(a))) {
      if (--budget.left < 0 || work < 0) break; // (not seen to the end: it works, so nothing is claimed)
      make(c, e); const mine = swing(e) - quiesce(c, swing(e) + spare, swing(e) + spare + 1); undo(c);
      if (mine >= -spare) { works = false; break; }
    }
    undo(c);
    if (works) return true;
  }
  return false;
}
// his turn: can he be `need` up?
function gets(c, need, depth, budget) {
  // paid: the material is taken already and his answer was no check. It still has to be kept: his quiet move may be a threat.
  const check = c.isCheck(), paid = !check && need <= 0;
  const moves = legal(c).sort((a, b) => swing(b) - swing(a));
  if (paid && !moves.length) return true;
  for (const m of moves) {
    if (!check && !paid && !swing(m)) break;
    if ((paid && --budget.left < 0) || work < 0) return false;
    // (a check that takes nothing keeps nothing: it only puts his threat off past what is looked at here)
    if (paid && !swing(m) && look(c, m, true) === 2) continue;
    make(c, m);
    const spare = swing(m) - need, ok = swing(m) - quiesce(c, spare, 99) >= need && !mateInOne(c) && !between(c, spare, budget);
    undo(c);
    if (ok) return true;
  }
  if (!depth) return false;
  for (const m of moves) {
    if (--budget.left < 0 || work < 0) return false;
    if (!check && !budget.his.has(ALG(m.from) + ALG(m.to)) && look(c, m, true) !== 2) continue;
    make(c, m); const ok = holds(c, need - swing(m), depth - 1, budget); undo(c);
    if (ok) return true;
  }
  return false;
}
// his turn: is the piece on `at` lost after every answer? `got`: what I am up already, `more`: moves I may still use to close in. When the
// piece itself runs, it must be takeable where it lands at once: no square it can go to is safe.
function lost(c, at, got, need, more, me, budget) {
  const replies = legal(c);
  if (!replies.length) return false; // (mate or stalemate: not a trap)
  replies.sort((a, b) => (b.from === at) - (a.from === at) || swing(b) - swing(a));
  for (const r of replies) {
    if (--budget.left < 0) return false;
    make(c, r);
    const ran = r.from === at, ok = closes(c, ran ? r.to : at, got - swing(r), need, ran ? 0 : more, me, budget);
    undo(c);
    if (!ok) return false;
  }
  return true;
}
// my turn: can I take it now, or move so that it is still lost
function closes(c, at, got, need, more, me, budget) {
  if (got + takes(c, at, need - got) >= need) return true;
  if (!more) return false;
  for (const m of legal(c)) {
    if (--budget.left < 0) return false;
    make(c, m);
    let ok = c.isAttacked(ALG(at), me) && got + swing(m) - quiesce(c, -99, 99) >= got; // (it keeps the piece under attack and gives nothing away)
    if (ok) ok = lost(c, at, got + swing(m), need, more - 1, me, budget);
    undo(c);
    if (ok) return true;
  }
  return false;
}
// Does the move `uci` from `fen` trap a piece of his: attacked, lost if it stays (within one more move of mine), and lost on every square it
// can go to? Not said when it could be won before the move, or when the move is a check. -> { piece, square, pinned } or null
// (`pinned`: the moved piece now pins it to his king)
const trapSeen = new Map();
export function trapped(fen, uci) {
  const key = fen + ' ' + uci;
  if (!trapSeen.has(key)) { if (trapSeen.size > 200) trapSeen.clear(); trapSeen.set(key, findTrap(fen, uci)); }
  return trapSeen.get(key);
}
function findTrap(fen, uci) {
  const c = new Chess(fen), me = c.turn(), before = new Chess(fen), mv = play(c, uci);
  if (!mv || c.isCheck() || before.isCheck()) return null; // (a move out of check is not what traps anything)
  const taken = mv.captured ? WORTH[mv.captured] : 0, after = c.fen();
  if (taken >= 3 || !nullMoveFen(after)) return null;
  const targets = pieces(c).filter(p => p.color !== me && 'nbrq'.includes(p.type) && c.isAttacked(p.square, me))
    .sort((a, b) => WORTH[b.type] - WORTH[a.type]);
  const budget = { left: 2500 };
  for (const t of targets) {
    if (before.get(t.square)?.type === t.type && seeGain(fen, t.square) >= 1) continue;
    const at = (8 - +t.square[1]) * 16 + t.square.charCodeAt(0) - 97;
    if (!lost(new Chess(after), at, taken, taken + 2, 1, me, budget)) continue;
    // lost just as well with my move skipped: it was so already, and this move did not trap it
    const idle = { left: 2500 };
    if (lost(new Chess(nullMoveFen(fen)), at, 0, 2, 1, me, idle) || idle.left < 0) continue;
    const d = new Chess(after), king = pieces(d).find(p => p.type === 'k' && p.color !== me).square;
    d.remove(t.square);
    return { piece: t.type, square: t.square, pinned: d.attackers(king, me).includes(mv.to) && !pinnedAlready(before, t.square, king, me) }; // (pinned by this move, not before it)
  }
  return null;
}
// His reply `uci` traps a piece of mine and I come out behind even with the piece my move took (`credit`), as a clause; '' when not
export function trapsMine(fenAfter, uci, credit = '') {
  const t = trapped(fenAfter, uci);
  return t && (!credit || winsSurely(fenAfter, uci, 1 + VAL[credit])) ? t : null;
}

// The line cut where its win is on the board. The win is what the whole line (at most `max` moves) keeps once every capture is played out; the
// cut is the first move from which that much is won and stays won. Nothing won: the first six moves.
// -> { pv (the moves shown), gain (pawns, 0 when nothing is won), words (what is won, '' when it cannot be named), mated }
export function winLine(fen, pv, max = 12, credit = '') { // `credit`: the piece taken from me just before (not won twice)
  const c = new Chess(fen), me = c.turn(), him = me === 'w' ? 'b' : 'w', line = [], plain = [];
  const bal = () => pieces(c).reduce((s, p) => s + (p.type === 'k' ? 0 : (p.color === me ? 1 : -1) * VAL[p.type]), 0), start = bal() + (VAL[credit] || 0);
  for (const u of (pv || []).slice(0, max)) { if (!play(c, u)) break; line.push(u); plain.push(bal() - start); }
  if (c.isCheckmate() && c.turn() === him) return { pv: line, gain: 0, words: '', mated: true };
  const trades = line.map((u, i) => settledTrade(fen, line, him, i + 1, credit)), n = line.length, kept = [];
  for (let i = n - 1, low = Infinity; i >= 0; i--) kept[i] = low = Math.min(low, trades[i].net);
  // what stands on the board after a move and is not given back: the plain count, never above the count with the captures played out, there and later
  let gain = 0, k = -1;
  for (let i = 0; i < n; i++) if (plain[i] <= kept[i] && plain[i] > gain) { gain = plain[i]; k = i; }
  // nothing to show: `gain` still says whether the line ends with something to come (then the move is not called quiet)
  if (k < 0) return { pv: line.slice(0, 6), gain: n ? Math.max(0, trades[n - 1].net) : 0, words: '', mated: false };
  return { pv: line.slice(0, k + 1), gain, words: wonWords(tradeOf(fen, line, him, k + 1, credit)), mated: false };
}

// A stored line shorter than `max` moves is searched on from its end (twice at most). search(fen) -> { l: [{ pv }] }. -> the longer line
export async function extendLine(fen, pv, search, max = 12) {
  const line = [...(pv || [])];
  for (let k = 0; k < 2 && line.length < max; k++) {
    const c = new Chess(fen);
    if (!line.every(u => play(c, u)) || c.isGameOver()) break;
    let more = null; try { const r = await search(c.fen()); more = r && r.l && r.l[0] && r.l[0].pv; } catch (e) { more = null; }
    if (!more || !more.length) break;
    line.push(...more.slice(0, max - line.length));
  }
  return line;
}

// The sentences about a punishment (js/convtext.js T), from facts only: the move; what he left loose, else that it is a capture or a check, and
// what it saves, stops or attacks (quiet: none of that and nothing won by the end of the line); the line cut where its win is on the board.
// it: { loose }, pv: the engine's line (uci) from `fen`. -> { rows, lead (the one sentence after a miss), pv, san, gain, told (a fact) }
export function punSay(T, fen, it, pv, lo) {
  const W = winLine(fen, pv), P = punFacts(fen, pv[0]), san = pvToSan(fen, pv, 1)[0] || pv[0], rows = [], answer = T.answerIs(san);
  const label = /[+#]/.test(san) ? 'check' : /x/.test(san) ? 'capture' : 'quiet'; // of the move shown (the stored record's best, not always the game's)
  let fact = '';
  if (P && !it.loose && label !== 'capture') {
    const { saved: a, hits: h } = P, x = h[0];
    if (P.mate) fact = T.mates(san);
    else if (a && x) fact = a.moved ? (x.still ? T.savesStill : T.savesHits)(san, a.piece, x.piece, x.square) : (x.still ? T.keepsStill : T.keepsHits)(san, a.piece, a.square, x.piece, x.square);
    else if (a) fact = a.moved ? T.saves(san, a.piece) : T.keeps(san, a.piece, a.square);
    else if (P.stops) fact = T.stopsMate(san);
    else if (h.length > 1 && !h[0].still && !h[1].still) fact = T.hitsTwo(san, h[0].piece, h[0].square, h[1].piece, h[1].square);
    else if (x) fact = (x.still ? T.stillHit : T.hits)(san, x.piece, x.square);
  }
  const trap = P && !it.loose && !P.mate ? trapped(fen, pv[0]) : null; // (says more than "attacks" or "a capture": the piece has no way out)
  if (trap) fact = (trap.pinned ? T.pinsKing : T.traps)(san, trap.piece, trap.square);
  rows.push(answer);
  if (it.loose) rows.push(lo);
  else if (label === 'capture') rows.push(T.isCapture());
  else if (label === 'check') rows.push(T.isCheck());
  else if (!fact && !W.gain && !W.mated && !(P && P.queening)) rows.push(T.isQuiet());
  if (fact) rows.push(fact);
  if (!it.loose && (W.words || W.mated)) { const line = pvToSan(fen, W.pv, W.pv.length).join(' '); rows.push(W.mated ? T.endsMate(line) : T.lineWins(line, W.words)); }
  const how = !it.loose && (W.words || W.mated) ? rows[rows.length - 1] : ''; // the line and what it ends in: how the move punishes
  return { rows, lead: it.loose ? lo : fact || answer, pv: W.pv, san, gain: W.gain, told: !!fact, how };
}
