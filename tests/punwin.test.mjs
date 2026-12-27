// "Punish his mistake": a winning move is never refused, and a right answer says what it does (js/punwin.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { CLEAR_WIN, realGain, winsClearly, matesNow, mineWinsToo, mayWin, judgeWin, realPunish, proofSays, provenWin } from '../js/punwin.js';
import { punishItem } from '../js/conv.js';
import { T } from '../js/convtext.js';

// White can take a loose rook (Rxd5, the best), or a loose bishop (Qxb6)
const TWO = '6k1/8/1b6/3r4/8/8/8/1Q1RK3 w - - 0 1';
const MATE = '6k1/5ppp/8/8/8/8/8/3Q2K1 w - - 0 1';
const line = (v, ...pv) => ({ t: 'c', v, dp: 16, pv });
const noSearch = async () => { throw new Error('no search expected'); };
const rec = (...lines) => ({ top: lines[0].win, lines });
const BEST = { uci: 'd1d5', win: 98, pv: ['d1d5'] };
const ask = (uci, o = {}) => judgeWin({ rec: rec(BEST), fen: TWO, uci, me: 'w', mine: 'e1e2', search: noSearch, depth: 16, floor: 14, ...o });

test('real material: a loose piece counts, a quiet move does not, taking back wins nothing', () => {
  assert.equal(realGain(TWO, ['b1b6']).n, 3);
  assert.equal(realGain(TWO, ['e1e2']), null);
  assert.equal(realGain('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', ['d1d5']).n, 3);
  assert.equal(realGain('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', ['d1d5'], 'n'), null);   // he took a knight a move ago
});

test('clearly winning and material, or mate: both are needed', () => {
  assert.equal(winsClearly(TWO, 'b1b6', { win: CLEAR_WIN, pv: ['b1b6'] }), true);
  assert.equal(winsClearly(TWO, 'b1b6', { win: CLEAR_WIN - 1, pv: ['b1b6'] }), false);
  assert.equal(winsClearly(TWO, 'e1e2', { win: 99, pv: ['e1e2'] }), false);          // keeps the advantage, punishes nothing
  assert.equal(matesNow(MATE, 'd1d8'), true);
  assert.equal(winsClearly(MATE, 'd1d8', { win: 0 }), true);
});

test('a lost cause is not searched; the move of the game is judged like any other', async () => {
  const r = rec(BEST, { uci: 'b1b6', win: 60 });
  assert.equal(mayWin(r, TWO, 'b1b6'), false);                                  // the stored lines say it is not winning
  assert.equal(mayWin(rec({ ...BEST, win: 69 }), TWO, 'b1b6'), false);          // not even the best move is winning
  assert.equal(mayWin(r, TWO, 'e1f1'), true);
  assert.equal((await ask('b1b6', { rec: rec(BEST, { uci: 'b1b6', win: 96 }), mine: 'b1b6' })).ok, true);
  assert.equal((await ask('b1b6', { rec: r, mine: 'b1b6' })).ok, false);       // and refused like any other when it throws the win away
});

test('a stored move whose win is on the board needs no search; a mate needs none either', async () => {
  const J = await ask('b1b6', { rec: rec(BEST, { uci: 'b1b6', win: 96 }) });
  assert.deepEqual([J.ok, J.gap], [true, 2]);
  const M = await judgeWin({ rec: rec({ uci: 'd1d5', win: 60 }), fen: MATE, uci: 'd1d8', me: 'w', mine: 'g1f1', search: noSearch });
  assert.equal(M.ok, true);
});

test('a move the lines do not hold is searched with the best one; without an engine it stays as before', async () => {
  let asked = null;
  const search = async (fen, o) => { asked = o.only; return { l: [line(900, 'd1d5'), line(800, 'b1b6', 'd5d1', 'e1d1')] }; };
  const J = await ask('b1b6', { search });
  assert.deepEqual(asked, ['d1d5', 'b1b6']);
  assert.equal(J.ok, true);
  assert.ok(J.gap > 0 && J.gap < 20);
  assert.equal((await ask('b1b6', { search: async () => ({ l: [] }) })).ok, false);
  assert.equal((await ask('b1b6', { search: async () => { throw new Error('off'); } })).ok, false);
  // clearly winning but nothing won: refused
  assert.equal((await ask('e1e2', { mine: 'e1f1', search: async () => ({ l: [line(900, 'd1d5'), line(450, 'e1e2', 'g8g7')] }) })).ok, false);
});

const game = (uci, san, after) => ({
  id: 'x', color: 'w', startFen: '3r2k1/8/1b6/8/8/8/8/1Q1RK3 b - - 0 1', san: ['Rd5', san], uci: ['d8d5', uci],
  ev: [{ l: [line(0, 'b6c5')] }, { l: [line(900, 'd1d5')] }, { l: [after] }],
});

// r2qr3/...: fxe8=N is best (97 %); Qf4 and Be7 keep 92-93 % and win nothing at once: still right, never "Not this"
test('a move within 7 % of the best that stays winning is right, whatever it wins', async () => {
  const fen = 'r2qr3/pb2nPbk/1p1Q2pp/2n5/2B4B/5N2/P1P2PPP/1R2R1K1 w - - 1 19', cp = w => Math.round(Math.log(w / (100 - w)) / 0.00368208);
  const best = { uci: 'f7e8n', win: 97, pv: ['f7e8n'] };
  const judge = (uci, w, top = best) => judgeWin({ rec: rec(top), fen, uci, me: 'w', depth: 16, floor: 14,
    search: async (f, o) => ({ l: o.only ? [line(cp(top.win), 'f7e8n'), line(cp(w), uci, 'g7f8')] : [line(cp(w), 'g7f8')] }) });
  for (const [uci, w] of [['d6f4', 92], ['h4e7', 93]]) {
    const J = await judge(uci, w);
    assert.equal(J.ok, true, uci); assert.ok(J.gap > 2 && J.gap <= 7, 'gap ' + J.gap);
  }
  assert.equal((await judge('d6f4', 88)).ok, false);                       // 9 under: it has to win something
  const low = { ...best, win: 75 };                                        // winning, but not by 80: a move as good still counts
  assert.equal(mayWin(rec(low), fen, 'd6f4'), true);
  // a move the record does not hold is no better than its last line: under that bar, nothing to search
  assert.equal(mayWin(rec(low, { uci: 'h4e7', win: 60, pv: ['h4e7'] }), fen, 'd6f4'), false);
  assert.equal((await judge('d6f4', 71, low)).ok, true);
  assert.equal((await judge('d6f4', 66, { ...best, win: 72 })).ok, false); // the win is gone
  assert.equal((await judgeWin({ rec: rec(low, { uci: 'd6f4', win: 71, pv: ['d6f4'] }), fen, uci: 'd6f4', me: 'w', search: noSearch })).ok, true);
});

test('a moment where the move of the game wins too is not a question', () => {
  const e = { ply: 1, best: 'd1d5', oppJustBlundered: true };
  const won = game('b1b6', 'Qxb6', line(800, 'd5d1', 'e1d1'));
  assert.equal(mineWinsToo(won, 1), true);
  assert.equal(punishItem(won, e), null);
  const kept = game('e1e2', 'Ke2', line(800, 'g8g7'));
  assert.equal(mineWinsToo(kept, 1), false);
  assert.equal(punishItem(kept, e).mine, 'e1e2');
});

// Black to move; Bg5 is best and Bd6 was played in the game. Bd6 wins a piece too, but only after his fifth move: the first search's line does
// not reach it, so the line is searched on from its end before the move is refused
const PIN = 'r2qr1k1/p1p1bbpp/1n6/4Q3/3PB3/2P5/P2N1PPP/R1B1K2R b KQ - 2 17';
const BD6 = ['e7d6', 'e5f5', 'f7g6', 'f5g4', 'g6e4', 'd2e4', 'd8d7', 'g4e2'];   // (8 plies, as the app's engine gives it)
const bd6 = (more, o = {}) => {
  const search = async (fen, so) => so.only ? { l: [line(-500, 'e7g5'), line(o.v ?? -400, ...BD6)] } : { l: [line(-400, ...more)] };
  return judgeWin({ rec: { top: 91.4, lines: [{ uci: 'e7g5', win: 91.4 }, { uci: 'e7d6', win: o.stored ?? 74.8 }] }, fen: PIN, uci: 'e7d6', me: 'b', search, depth: 16, floor: 14 });
};

test('a move that also wins material later, and keeps the win, is right', async () => {
  assert.equal(winsClearly(PIN, 'e7d6', { win: 85, pv: BD6 }), false);          // (the short line shows nothing yet)
  const J = await bd6(['e8e4', 'c1e3', 'b6d5', 'e1g1']);
  assert.equal(J.ok, true);
  assert.ok(J.gain >= 3, 'gain ' + J.gain);
  assert.ok(J.gap > 5);
});

test('and one that throws the point away is wrong: nothing won however far the line goes, or no longer winning', async () => {
  assert.equal((await bd6(['h7h6', 'e1g1', 'a7a6', 'a2a3'])).ok, false);        // the line goes on and wins nothing
  assert.equal((await bd6(['e8e4', 'c1e3', 'b6d5', 'e1g1'], { stored: 56 })).ok, false);
  // clearly winning already, a quiet move that lets the loose pieces go: refused
  const search = async (fen, o) => o.only ? { l: [line(900, 'd1d5'), line(450, 'e1e2', 'g8g7')] } : { l: [line(450, 'b1c2', 'g7g8')] };
  assert.equal((await ask('e1e2', { search })).ok, false);
});

test('a proof says what is won, in one sentence: the piece and its square, a trade by name, mate', () => {
  const says = (fen, pv) => proofSays(T, fen, realPunish(fen, pv, '', 0));
  assert.deepEqual(says(TWO, 'd1d5'), { right: 'Rxd5 wins the rook on d5.', answer: 'The punishment: Rxd5. It wins the rook on d5.' });
  assert.equal(says(TWO, 'b1b6').right, 'Qxb6 wins the bishop on b6.');
  assert.equal(says(MATE, 'd1d8').answer, 'The punishment: Qd8#. It is checkmate.');
  // Bxa8 is taken back by the other rook: the exchange, never "wins the rook"
  const EXCH = 'r2r2k1/5ppp/8/8/8/8/6BP/6K1 w - - 0 1';
  assert.equal(says(EXCH, 'g2a8 d8a8').answer, 'The punishment: Bxa8. It wins the exchange.');
  assert.equal(says(EXCH, 'g2a8 d8a8').right, 'Bxa8 wins the exchange.');
});

// The line wins two pawns only if he answers as it does: against every answer one pawn is proved, so no count is claimed
test('a count that is not proved against every answer is not claimed', () => {
  const FEN = 'r1b2k1r/3q2b1/p2p1pn1/1p1PpNpp/P1p1P3/1PP2P1P/2Q3PN/R1B1R1K1 w - - 0 20', pv = 'a4b5 g6e7 f5e7 d7e7 b3c4';
  const r = realPunish(FEN, pv, 'c', 300);
  assert.ok(r);
  assert.deepEqual(proofSays(T, FEN, r), { right: 'axb5 wins material.', answer: 'The punishment: axb5. It wins material.' });
});

// The size of the win stands, but which pieces go is the defender's choice: nothing is named. Named stays what every such answer loses.
test('pieces are named only when every answer that holds the loss to that size loses them', () => {
  const won = (fen, pv, credit = '') => provenWin(fen, { mate: false, gain: 2, pv: pv.split(' ') }, credit);
  // Be3: "a knight for a pawn" is one answer of several; Bxc2: "two pawns" is one as well
  assert.deepEqual(won('r3kb1r/5ppp/p1p1pn2/3pNb2/3q4/P1N3Q1/1PP2PPP/R1B2RK1 w kq - 0 14', 'c1e3 f6h5 e3d4 h5g3 f2g3', 'p'), { words: 'material' });
  assert.deepEqual(won('rn2kbnr/ppp1pppp/6q1/5b2/8/2N2N2/PPPPBPPP/R1BQK1R1 b Qkq - 7 6', 'f5c2 f3h4 c2d1'), { words: 'material' });
  assert.deepEqual(provenWin(TWO, realPunish(TWO, 'd1d5', '', 0)), { words: 'a rook', piece: 'r', square: 'd5' });
  // a fork: the king steps out of the check and the rook goes, whatever he plays
  assert.equal(won('r3k3/8/8/3N4/8/8/5PPP/6K1 w - - 0 1', 'd5c7 e8d7 c7a8').words, 'a rook');
});

test('the line of a proof is shown to the end of the exchange, never stopping where the next move takes back', () => {
  // Rxd8+ takes the queen and the king takes the rook back: the take-back is part of what is shown, and of what is said
  const fen = '3qk3/8/8/8/8/8/6PP/3R2K1 w - - 0 1';
  const r = realPunish(fen, 'd1d8 e8d8 g1f2 d8d7', '', 0);
  assert.deepEqual(r.pv, ['d1d8', 'e8d8']);
  assert.equal(proofSays(T, fen, r).answer, 'The punishment: Rxd8+. It wins a queen for a rook.');
});
