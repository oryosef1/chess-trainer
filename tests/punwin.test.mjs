// "Punish his mistake": a winning move is never refused, and a right answer says what it does (js/punwin.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { CLEAR_WIN, realGain, winsClearly, matesNow, mineWinsToo, mayWin, judgeWin, realPunish, proofSays } from '../js/punwin.js';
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

test('the move played in the game is never passed, and a lost cause is not searched', async () => {
  const r = rec(BEST, { uci: 'b1b6', win: 60 });
  assert.equal(mayWin(r, TWO, 'b1b6', 'b1b6'), false);
  assert.equal(mayWin(r, TWO, 'b1b6', 'e1e2'), false);                                 // the stored lines say it is not winning
  assert.equal(mayWin(rec({ ...BEST, win: 70 }), TWO, 'b1b6', 'e1e2'), false);         // not even the best move is
  assert.equal(mayWin(r, TWO, 'e1f1', 'e1e2'), true);
  assert.equal((await ask('b1b6', { mine: 'b1b6' })).ok, false);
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
  assert.equal((await ask('e1e2', { mine: 'e1f1', search: async () => ({ l: [line(900, 'd1d5'), line(700, 'e1e2', 'g8g7')] }) })).ok, false);
});

const game = (uci, san, after) => ({
  id: 'x', color: 'w', startFen: '3r2k1/8/1b6/8/8/8/8/1Q1RK3 b - - 0 1', san: ['Rd5', san], uci: ['d8d5', uci],
  ev: [{ l: [line(0, 'b6c5')] }, { l: [line(900, 'd1d5')] }, { l: [after] }],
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

// Black to move; Bg5 is best and Bd6 was played in the game, and its stored line wins no material: Bd6 is no right answer here
test('a move of the game whose line wins nothing stays wrong', () => {
  const fen = 'r2qr1k1/p1p1bbpp/1n6/4Q3/3PB3/2P5/P2N1PPP/R1B1K2R b KQ - 2 17';
  const pv = ['e7d6', 'e5f5', 'f7g6', 'f5g4', 'g6e4', 'd2e4', 'h7h5', 'g4f5', 'd8h4'];
  const c = new Chess(fen); for (const u of pv) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
  assert.equal(winsClearly(fen, 'e7d6', { win: 85, pv }), false);
  assert.equal(mayWin({ top: 91, lines: [{ uci: 'e7g5', win: 91 }] }, fen, 'e7d6', 'e7d6'), false);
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

test('the line of a proof is shown to the end of the exchange, never stopping where the next move takes back', () => {
  // Rxd8+ takes the queen and the king takes the rook back: the take-back is part of what is shown, and of what is said
  const fen = '3qk3/8/8/8/8/8/6PP/3R2K1 w - - 0 1';
  const r = realPunish(fen, 'd1d8 e8d8 g1f2 d8d7', '', 0);
  assert.deepEqual(r.pv, ['d1d8', 'e8d8']);
  assert.equal(proofSays(T, fen, r).answer, 'The punishment: Rxd8+. It wins a queen for a rook.');
});
