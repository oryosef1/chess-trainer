// The one sentence that says why a move is bad: each class of claim that was found false or empty on real games (tools/check_reasons.mjs),
// on made-up positions. js/facts.js, and the material claims of js/explain.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { threatLine, betterFact, missedFact, threatStands } = await import('../js/facts.js');
const { _answerLine, narrate, whyNotText, explainBetter, laterSteps } = await import('../js/explain.js');
const { puzzleWhy } = await import('../js/bscreen.js');
const { bcShownLine } = await import('../js/bc.js');
const { HE_EXPLAIN } = await import('../js/i18n-he-explain.js');
const { mask } = await import('../js/i18n.js');

const hasHebrew = s => assert.ok(HE_EXPLAIN[mask(s).t], `no Hebrew for: ${mask(s).t}`);
// white has just taken the knight on c6 with his bishop; d7 takes back
const TRADED = 'r1bqkbnr/pppp1ppp/2B5/4p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 4';
const CASTLE = 'r3k2r/p6p/8/8/8/8/P6P/R3K2R w KQkq - 0 1';

test('taking back after your own capture is not "taking your bishop"', () => {
  assert.doesNotMatch(_answerLine(TRADED, 'd7c6', 'w', ['d7c6', 'e1g1'], 'n'), /taking your/);
  // the same capture when nothing was taken for the bishop is a loss
  assert.match(_answerLine(TRADED, 'd7c6', 'w', ['d7c6', 'e1g1']), /taking your bishop on c6/);
});

test('a line cut inside an exchange does not say he wins the rook', () => {
  const N = narrate('3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 b - - 0 1', ['d8d1'], 'w');
  assert.equal(N.loss, 0);
  assert.doesNotMatch(N.lines.join(' '), /In the end|wins/);
});

test('a puzzle miss that is an even trade does not say he takes your bishop', () => {
  const before = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 3 3';
  const s = puzzleWhy({ before, after: TRADED, uci: 'b5c6', san: 'Bxc6', me: 'w', mine: { b: 'e1g1', l: [{ t: 'c', v: 80, pv: ['e1g1', 'g8f6'] }] },
    reply: { t: 'c', v: -20, pv: ['d7c6', 'e1g1'] }, hide: ['O-O'], w0: 57, w1: 48 });
  assert.doesNotMatch(s, /takes your|taking your|wins him|you can no longer castle/);
});

test('an answer that threatens mate is said to', () => {
  const fen = 'rnbqkbnr/1ppp1ppp/p7/4p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3';
  assert.equal(threatLine(fen, 'd1h5', 'b'), 'He answers Qh5, threatening mate.');
  assert.equal(threatLine(fen, 'b1c3', 'b'), '');
  assert.equal(betterFact(fen, 'd1h5'), 'Qh5 threatens mate.');
  hasHebrew(threatLine(fen, 'd1h5', 'b'));
  hasHebrew(betterFact(fen, 'd1h5'));
});

test('what the better move does, only when the board shows it and the played move does not do it too', () => {
  const danger = '4k3/8/8/3p4/4N3/8/8/4K3 w - - 0 1';
  assert.equal(betterFact(danger, 'e4c3', 'e1d2'), 'Nc3 moves your knight out of danger.');
  assert.equal(betterFact(danger, 'e4c3', 'e4g3'), '');
  assert.equal(betterFact(CASTLE, 'e1g1', 'a2a3'), 'O-O takes your king out of the centre.');
  const file = '6k1/pp3pp1/7p/8/8/8/PP3PPP/R5K1 w - - 0 1';
  assert.equal(betterFact(file, 'a1e1', 'b2b3'), 'Re1 puts your rook on an open file.');
  for (const s of [betterFact(danger, 'e4c3', 'e1d2'), betterFact(CASTLE, 'e1g1'), betterFact(file, 'a1e1')]) hasHebrew(s);
  const lines = explainBetter({ fenBefore: danger, best: 'e4c3', betterLine: ['e4c3', 'e8d7'], betterEval: { t: 'c', v: 0, pv: ['e4c3'] }, me: 'w',
    punishFirst: 'd5e4', punishSan: 'dxe4', fenAfterBad: '4k3/8/8/3p4/4N3/8/3K4/8 b - - 1 1' });
  assert.ok(lines.includes('Nc3 moves your knight out of danger.'), lines.join(' | '));
});

test('what the move gave up: castling, without naming the better move', () => {
  assert.equal(missedFact(CASTLE, 'e1e2', 'e1g1', 'Ke2'), 'After Ke2 you can no longer castle.');
  assert.equal(missedFact(CASTLE, 'a2a3', 'e1g1', 'a3'), 'a3 misses a chance to castle.');
  assert.equal(missedFact(CASTLE, 'e1g1', 'e1g1', 'O-O'), '');
  assert.equal(missedFact(CASTLE, 'a2a3', 'a2a4', 'a3'), '');
  hasHebrew('After Ke2 you can no longer castle.');
  hasHebrew('a3 misses a chance to castle.');
});

test('a threat from before the move is named only when it still works', () => {
  assert.ok(threatStands('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', [], 'd1d5'));
  assert.ok(!threatStands('4k3/8/5n2/8/8/8/8/3RK3 w - - 0 1', [], 'd1d5'));   // the knight left
  assert.ok(!threatStands('4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1', [], 'd1d5')); // now defended: taking it loses the rook
  assert.ok(threatStands('4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1', ['d1d5'], 'd1d5'));
});

test('whyNotText does not say a level exchange wins material', () => {
  const before = '3r2k1/5ppp/8/8/8/8/5PPP/2R1R1K1 w - - 0 1';
  const s = whyNotText({ fen: before, uci: 'c1d1', san: 'Rcd1', me: 'w', line: { t: 'c', v: -90, pv: ['d8d1'] }, mine: { l: [{ t: 'c', v: 20, pv: ['g2g3'] }] } });
  assert.doesNotMatch(String(s), /wins a rook|rook's worth/);
});

test('a card that tells his tempting try steps that try and the answer, not his best line', () => {
  const pv = ['g8f6', 'd2d3', 'b8c6'];
  assert.deepEqual(bcShownLine({ kind: 'safe', tempt: 'f7f5' }, { answer: 'e4f5' }, pv, null), ['f7f5', 'e4f5']);
  assert.deepEqual(bcShownLine({ kind: 'safe', tempt: 'f7f5' }, null, pv, null), pv);
  assert.deepEqual(bcShownLine({ kind: 'blunder' }, null, pv, { moves: ['Nf6'] }), ['g8f6']);
});

test('a later step of the story is never the one sentence alone, and a mate threat stands only while it mates', () => {
  const x = { storyAt: 0, storyLen: 4, lines: ['Here is what happens:', 'Bb5 gives check.', 'Bd3 attacks your bishop on b5.', 'In the end he wins a pawn.'] };
  assert.deepEqual([...laterSteps(x)], ['Bd3 attacks your bishop on b5.']);
  assert.equal(laterSteps(null).size, 0);
  assert.ok(threatStands('6k1/8/8/8/8/8/5PPP/3r3K b - - 0 1', ['d1d8'], 'd1d8'));
  assert.ok(!threatStands('6k1/3r4/8/8/8/5P2/6PP/6K1 b - - 0 1', ['d7d1'], 'd7d1', true));
});

test('an attack is named only when it is a threat, and "now safe" only when the piece could be won', () => {
  // Qd5 meets the queen on f3 with a queen that only offers a trade: no "attacking your queen"
  const queens = '2kr1b1r/pppq1ppp/2n1p3/3B4/3P4/2P2Q1P/PP3PP1/RNB2RK1 b - - 0 10';
  assert.equal(_answerLine(queens, 'd7d5', 'w', ['d7d5'], 'n'), 'His best answer is Qxd5.');
  // the bishop on g5 is defended by the queen: taking it won nothing before either
  const fen = 'r5rk/5ppp/p1p1pb2/6B1/3P1R2/2P3QP/P2q1PP1/4R1K1 w - - 6 23';
  const bad = 'r5rk/5ppp/p1p1pb2/6B1/3P1R2/2P3QP/P2q1PP1/5RK1 b - - 7 23';
  const lines = explainBetter({ fenBefore: fen, best: 'e1e3', betterLine: ['e1e3'], betterEval: null, me: 'w', punishFirst: 'f6g5', punishSan: 'Bxg5', fenAfterBad: bad });
  assert.doesNotMatch(lines.join(' '), /now safe/);
});

test('a puzzle miss that he only takes back on the same square does not say he takes your pawn', () => {
  const before = '8/8/6p1/2pkPp2/ppp2P1P/P1P2K2/1P6/8 w - - 0 33';
  const after = '8/8/6p1/2pkPp2/pPp2P1P/2P2K2/1P6/8 b - - 0 33';
  const s = puzzleWhy({ before, after, uci: 'a3b4', san: 'axb4', me: 'w', mine: { b: 'h4h5', l: [{ t: 'c', v: 600, pv: ['h4h5', 'g6h5'] }] },
    reply: { t: 'c', v: -540, pv: ['c5b4', 'c3b4', 'c4c3', 'b2c3', 'a4a3'] }, hide: ['h5'], w0: 90, w1: 12 });
  assert.doesNotMatch(s, /takes your pawn/);
});
