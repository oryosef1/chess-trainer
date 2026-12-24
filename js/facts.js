// Facts about a move that the board itself proves, for the one sentence that says why a move is bad or the other one better: what his answer
// threatens, what the move gave up, what the better move does, whether an earlier threat still works, and what a punishment saves, attacks and
// wins by the end of its line. Pure (no DOM); no sentence here rests on an evaluation. Hebrew: js/i18n-he-explain.js; tests/reasons.test.mjs; tools/check_reasons.mjs checks every one on real positions.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, attacksFrom, seeGain, nullMoveFen, captureNet, pvToSan } from './core.js';
import { settledTrade, tradeOf, wonWords } from './trade.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const pieces = c => c.board().flat().filter(Boolean);
const relRank = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
const centreDist = sq => Math.max(Math.abs(sq.charCodeAt(0) - 100.5), Math.abs(+sq[1] - 4.5));
const castles = m => /[kq]/.test(m.flags);
// if the side to move in `fen` passed, would the other side have a mate in one? (false when passing is not possible: in check)
export function threatensMate(fen) {
  const n = nullMoveFen(fen);
  return !!n && new Chess(n).moves().some(m => m.endsWith('#'));
}

// What his answer `uci` in `fenAfter` (after my move) threatens: "He answers X, threatening mate." / "He answers X, attacking your knight on f6."
// (a piece the moved piece did not attack before and that he can now win, or a queen or rook hit by something cheaper) -> '' when neither.
export function threatLine(fenAfter, uci, me) {
  const c = new Chess(fenAfter), before = new Chess(fenAfter), mv = play(c, uci);
  if (!mv || c.isCheckmate()) return '';
  if (!c.inCheck() && threatensMate(c.fen())) return `He answers ${mv.san}, threatening mate.`;
  const was = new Set(attacksFrom(before, mv.from)), after = c.fen();
  const hit = attacksFrom(c, mv.to).map(sq => ({ sq, p: c.get(sq) }))
    .filter(x => x.p && x.p.color === me && x.p.type !== 'k' && !was.has(x.sq) && seeGain(after, x.sq) >= 1)
    .sort((a, b) => VAL[b.p.type] - VAL[a.p.type])[0];
  return hit ? `He answers ${mv.san}, attacking your ${PIECE_NAME[hit.p.type]} on ${hit.sq}.` : '';
}

// What the better move `best` does that can be seen on the board (beyond what it takes, checks, hits and pins: explainBetter says those).
// `played`: the move made instead (uci, or null): a fact it shares is not why the other one is better. -> one sentence that names `best`, or ''.
export function betterFact(fen, best, played = null) {
  const c = new Chess(fen), me = c.turn(), mv = play(c, best);
  if (!mv || c.isCheckmate()) return '';
  const after = c.fen(), d = new Chess(fen), other = played ? play(d, played) : null, otherFen = other ? d.fen() : null;
  if (!c.inCheck() && threatensMate(after) && !(otherFen && threatensMate(otherFen))) return `${mv.san} threatens mate.`;
  if (mv.piece !== 'k' && seeGain(after, mv.to) >= 1) return ''; // it can be taken: what else it does is not the point
  // a piece of mine that was about to be lost, safe after the better move and still not after the other one
  const start = new Chess(fen);
  const loose = pieces(start).filter(p => p.color === me && p.type !== 'k' && seeGain(fen, p.square) >= (p.type === 'p' ? 1 : 2))
    .sort((a, b) => VAL[b.type] - VAL[a.type]);
  for (const p of loose) {
    const at = m => (m && m.from === p.square ? m.to : p.square), now = at(mv), then = at(other);
    if (seeGain(after, now) >= 1) continue;
    if (otherFen) { const q = new Chess(otherFen).get(then); if (!q || q.color !== me || seeGain(otherFen, then) < 1) continue; }
    return mv.from === p.square ? `${mv.san} moves your ${PIECE_NAME[p.type]} out of danger.` : `${mv.san} keeps your ${PIECE_NAME[p.type]} on ${p.square} safe.`;
  }
  if (castles(mv)) return other && castles(other) ? '' : `${mv.san} takes your king out of the centre.`;
  const pawnFiles = new Set(pieces(c).filter(p => p.type === 'p').map(p => p.square[0]));
  if (mv.piece === 'p' && relRank(mv.to, me) >= 5 && !pieces(c).some(p => p.type === 'p' && p.color !== me && Math.abs(p.square.charCodeAt(0) - mv.to.charCodeAt(0)) <= 1 && relRank(p.square, me) > relRank(mv.to, me))) return `${mv.san} pushes your passed pawn.`;
  if (mv.piece === 'r' && !mv.captured) {
    if (relRank(mv.to, me) === 7 && relRank(mv.from, me) !== 7 && !(other && other.piece === 'r' && relRank(other.to, me) === 7)) return `${mv.san} puts your rook on the seventh rank.`;
    const wasOpen = !pieces(start).some(p => p.type === 'p' && p.square[0] === mv.from[0]);
    if (!pawnFiles.has(mv.to[0]) && !(wasOpen && mv.from[0] === mv.to[0]) && !(other && other.piece === 'r' && !pawnFiles.has(other.to[0]))) return `${mv.san} puts your rook on an open file.`;
  }
  const develops = m => m && 'nb'.includes(m.piece) && relRank(m.from, me) === 1 && relRank(m.to, me) > 1;
  if (develops(mv) && !mv.captured && +fen.split(' ')[5] <= 12 && !develops(other)) return `${mv.san} brings out your ${PIECE_NAME[mv.piece]}.`;
  const endgame = !pieces(c).some(p => p.type === 'q') && pieces(c).filter(p => !'kp'.includes(p.type)).length <= 4;
  if (mv.piece === 'k' && endgame && centreDist(mv.to) < centreDist(mv.from) && !(other && other.piece === 'k' && centreDist(other.to) < centreDist(other.from))) return `${mv.san} brings your king towards the centre.`;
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
  if (!mate && reply && reply[0] && reply[0].slice(0, 4) === move.slice(0, 4)) return true;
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
    .sort((a, b) => VAL[b.piece] - VAL[a.piece]);
  const queening = !!pass && new Chess(pass).moves({ verbose: true }).some(m => m.promotion); // (a pawn one step from queening is a threat)
  return { san: mv.san, mate, stops, saved, hits, queening };
}

// The line cut where its win is on the board. The win is what the whole line (at most `max` moves) keeps once every capture is played out; the
// cut is the first move from which that much is won and stays won. Nothing won: the first six moves.
// -> { pv (the moves shown), gain (pawns, 0 when nothing is won), words (what is won, '' when it cannot be named), mated }
export function winLine(fen, pv, max = 12) {
  const c = new Chess(fen), me = c.turn(), him = me === 'w' ? 'b' : 'w', line = [], plain = [];
  const bal = () => pieces(c).reduce((s, p) => s + (p.type === 'k' ? 0 : (p.color === me ? 1 : -1) * VAL[p.type]), 0), start = bal();
  for (const u of (pv || []).slice(0, max)) { if (!play(c, u)) break; line.push(u); plain.push(bal() - start); }
  if (c.isCheckmate() && c.turn() === him) return { pv: line, gain: 0, words: '', mated: true };
  const trades = line.map((u, i) => settledTrade(fen, line, him, i + 1)), n = line.length, kept = [];
  for (let i = n - 1, low = Infinity; i >= 0; i--) kept[i] = low = Math.min(low, trades[i].net);
  // what stands on the board after a move and is not given back: the plain count, never above the count with the captures played out, there and later
  let gain = 0, k = -1;
  for (let i = 0; i < n; i++) if (plain[i] <= kept[i] && plain[i] > gain) { gain = plain[i]; k = i; }
  // nothing to show: `gain` still says whether the line ends with something to come (then the move is not called quiet)
  if (k < 0) return { pv: line.slice(0, 6), gain: n ? Math.max(0, trades[n - 1].net) : 0, words: '', mated: false };
  return { pv: line.slice(0, k + 1), gain, words: wonWords(tradeOf(fen, line, him, k + 1)), mated: false };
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
  rows.push(answer);
  if (it.loose) rows.push(lo);
  else if (label === 'capture') rows.push(T.isCapture());
  else if (label === 'check') rows.push(T.isCheck());
  else if (!fact && !W.gain && !W.mated && !(P && P.queening)) rows.push(T.isQuiet());
  if (fact) rows.push(fact);
  if (!it.loose && (W.words || W.mated)) { const line = pvToSan(fen, W.pv, W.pv.length).join(' '); rows.push(W.mated ? T.endsMate(line) : T.lineWins(line, W.words)); }
  return { rows, lead: it.loose ? lo : fact || answer, pv: W.pv, san, gain: W.gain, told: !!fact };
}
