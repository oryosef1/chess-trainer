// js/reason.js: a row of moves is a reason only when something shows at its end; else what the best move won, or the evaluation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { shownLater, costLine, bestWins } = await import('../js/reason.js');
const { explain, tellsWhy } = await import('../js/explain.js');
const { classifyGame } = await import('../js/core.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { Chess } = await import('../lib/chess.js');

// Black moved Qb4 where Bxd3 won a pawn; his line after it trades and gives nothing to see at once
const QB4 = '2kr1b1r/ppp1qppp/2n2n2/5b2/Q1P5/2NP1N2/PP2BPPP/R1B1K2R b KQ - 0 9';
const BEST = { t: 'c', v: -97, pv: 'f5d3 c1e3 f6g4 c3d5 e7e4 e2d3 e4d3 a1d1'.split(' ') };
const AFTER = { t: 'c', v: 49, pv: 'a4d1 b4d6 e1g1 f5d3 c3b5 d6d7 c1f4 d3e2'.split(' ') };
const sentences = (fen, uci, best, after) => {
  const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  const g = { startFen: fen, color: fen.split(' ')[1], san: [m.san], uci: [uci], clk: [], tc: '0', ev: [{ b: best.pv[0], l: [best] }, { b: after.pv[0], l: [after] }] };
  const e = classifyGame(g).events[0];
  return explain(g, e).lines.filter(l => !/not counted/.test(l));
};
const hebrew = s => assert.ok(HE[mask(s).t], `no Hebrew for: ${s}`);

test('an even row of moves is not shown: the move that won a pawn is named', () => {
  const lines = sentences(QB4, 'e7b4', BEST, AFTER);
  assert.deepEqual(lines, ['Qb4 misses a move that wins a pawn.']);
  lines.forEach(hebrew);
});

test('nothing proved: how the evaluation changed, in words', () => {
  const lines = sentences('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 'g8h6',
    { t: 'c', v: 28, pv: ['e7e6', 'd2d4', 'd7d5'] }, { t: 'c', v: 125, pv: ['d2d4', 'c7c6', 'g1f3', 'd7d5'] });
  assert.deepEqual(lines, ['After Nh6 you are a bit worse, instead of about equal.']);
  lines.forEach(hebrew);
});

test('a row of moves is shown when it ends with something to see', () => {
  // material: ...Nxa4 and the rook stays gone
  assert.equal(shownLater('4k3/8/8/8/R7/2n5/8/6K1 b - - 0 1', ['e8e7', 'g1f1', 'e7e6'], 'w'), null, 'nothing taken');
  assert.deepEqual(shownLater('4k3/8/8/8/R7/2n5/8/6K1 b - - 0 1', ['e8e7', 'g1f1', 'c3a4', 'f1e2'], 'w'), ['e8e7', 'g1f1', 'c3a4']);
  // mate
  assert.equal(shownLater('6k1/8/8/8/8/8/r4PPP/1r4K1 b - - 0 1', ['b1d1'], 'w').length, 1);
  // a pawn one step from queening that cannot be taken
  assert.deepEqual(shownLater('7k/8/8/8/8/1p6/8/6K1 b - - 0 1', ['b3b2', 'g1g2'], 'w'), ['b3b2']);
  // the same pawn, but it is taken: nothing
  assert.equal(shownLater('7k/8/8/8/8/1p6/8/1R4K1 w - - 0 1', ['g1g2', 'h8g8'], 'b'), null);
});

test('the evaluation sentence is said only of a move that really scores lower', () => {
  const l = v => ({ t: 'c', v, pv: [] });
  assert.equal(costLine('Kb8', 'Qc5', l(20), l(30), 'w', 'about equal'), '');
  const same = costLine('Kb8', 'Qc5', l(30), l(-20), 'w', 'about equal');
  assert.equal(same, 'After Kb8 you are still about equal, but a little worse off than after Qc5.');
  assert.equal(costLine('g4', 'e4', l(400), l(350), 'w', 'still winning'), 'After g4 you are still winning, but a little worse off than after e4.');
  for (const s of [same, 'After g4 you are only a bit better, instead of winning.', 'After g4 you are still winning, but 4.4 up instead of 7.8.',
    'After g4 you are getting mated in 3, instead of losing.']) hebrew(s);
});

test('how the evaluation changed is not a reason: a reason the board shows comes first', () => {
  assert.equal(tellsWhy('After a3 you are about equal, instead of a bit better.'), false);
  assert.equal(tellsWhy('After O-O you are still winning, but a little worse off than after e4.'), false);
  assert.equal(tellsWhy('He answers Bg4, pinning your knight on f3 against your queen on d1.'), true);
});

test('a missed win is not told of a move that wins it too', () => {
  const line = { t: 'c', v: -97, pv: ['e2d3', 'd8d3'] };
  assert.equal(bestWins(QB4, 'd8d3', 'Rxd3', 'b', line, BEST), '');
});

test('a win still there for the taking is not called missed', () => {
  // Bxf3 first takes the d5 pawn for good, but after Bh5 that pawn still stands unguarded
  const fen = 'rn1qkb1r/ppp1pppp/5n2/3P4/6b1/5N1P/PPPP1PP1/RNBQKB1R b KQkq - 0 4';
  const best = { t: 'c', v: 28, pv: ['g4f3', 'd1f3', 'd8d5', 'f3d5', 'f6d5'] }, line = { t: 'c', v: 131, pv: ['f1b5', 'c7c6', 'd5c6', 'b8c6'] };
  assert.equal(bestWins(fen, 'g4h5', 'Bh5', 'b', line, best), '');
});
