// The coach's two-sentence words (js/coachwords.js): each fact on a position that has it and on a near miss that does not, the two boxes,
// and Hebrew for every sentence they can say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { positionFact, habitFact, replyDoes, coachWhy, coachBetter, moveFault, HINT } = await import('../js/coachwords.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_COACH } = await import('../js/i18n-he-coach.js');
const { mask } = await import('../js/i18n.js');
const { Chess } = await import('../lib/chess.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const L = (...pv) => ({ pv });
const said = []; // every sentence the tests saw, for the Hebrew test
const keep = s => { [].concat(s).filter(Boolean).forEach(x => said.push(x)); return s; };
const fact = (fenBefore, uci, reply, best) => keep(positionFact({ fenBefore, uci, me: 'w', reply: L(...reply), best: L(...best) }));

test('castling lost: said when the better move keeps it, not when both give it up', () => {
  const fen = '3qk3/8/8/8/8/8/PPP2PPP/3QK2R w K - 0 10';
  assert.equal(fact(fen, 'e1f1', ['d8d7', 'd1d2', 'd7d6', 'd2d3'], ['e1g1', 'd8d7', 'd1d2']), 'After Kf1 you can no longer castle.');
  assert.equal(fact(fen, 'e1f1', ['d8d7', 'd1d2', 'd7d6', 'd2d3'], ['e1e2', 'd8d7', 'd1d2']), '');
});

test('an outpost for his knight, and none when a pawn of yours can still chase it', () => {
  const reply = ['c6d4', 'g1f1', 'g8f8', 'f1e1'], best = ['c3e2', 'g8f8', 'g1f1'];
  assert.equal(fact('6k1/pp3ppp/2n5/2p5/4P3/2N5/PP3PPP/6K1 w - - 0 20', 'a2a3', reply, best),
    'In the line after a3, his knight stands on d4, and none of your pawns can chase it away.');
  assert.equal(fact('6k1/pp3ppp/2n5/2p5/4P3/2N5/PPP2PPP/6K1 w - - 0 20', 'a2a3', reply, best), '');
});

test('the pawn in front of your king gone, only with the queens on', () => {
  const reply = ['h7h6', 'g1h1', 'g8h7', 'h1g1'];
  assert.equal(fact('3q2k1/5ppp/8/8/8/5b2/5PPP/3Q2K1 w - - 0 20', 'g2f3', reply, ['d1f3', 'h7h6', 'g1f1']),
    'After gxf3, your king has lost the pawn from g2 that covered it.');
  assert.doesNotMatch(fact('3r2k1/5ppp/8/8/8/5b2/5PPP/3R2K1 w - - 0 20', 'g2f3', reply, ['d1d8', 'g8h7', 'g1f1']), /covered/);
});

test('a bishop shut in: only when it has no move at all', () => {
  const reply = ['e8d7', 'a2a3', 'd7e7', 'a3a4'];
  assert.equal(fact('4k3/8/8/8/8/8/P4PPB/6K1 w - - 0 30', 'g2g3', reply, ['h2f4', 'e8d7', 'a2a3']),
    'After g3, your bishop on h2 is shut in: it has no square to move to.');
  assert.equal(fact('4k3/8/8/8/8/8/5PPB/5K2 w - - 0 30', 'g2g3', ['e8d7', 'f1e1', 'd7e7', 'e1f1'], ['h2f4', 'e8d7', 'f1e1']), '');
});

test('an isolated pawn, and not one with a neighbour left', () => {
  const reply = ['e7c5', 'e1e2', 'e8e7', 'e2d3'], best = ['e1e2', 'e8d7', 'e2d3', 'd7c6'];
  assert.equal(fact('4k3/4b3/8/2p5/3P4/4P3/8/4K3 w - - 0 30', 'd4c5', reply, best),
    'After dxc5, your pawn on e3 is left with no pawn beside it to protect it.');
  assert.doesNotMatch(fact('4k3/4b3/8/2p5/3P4/4P3/5P2/4K3 w - - 0 30', 'd4c5', reply, best), /e3 is left/);
});

test('an isolated pawn that only moves to another file is no news, and a passed pawn that only walks on is not a new one', () => {
  const black = (fenBefore, uci, reply, best) => keep(positionFact({ fenBefore, uci, me: 'b', reply: L(...reply), best: L(...best) }));
  assert.doesNotMatch(black('r4b1r/2k3pp/1pn2p2/3Bpb2/8/2P1B3/P1PN1PPP/2KR3R b - - 1 14', 'f8c5', ['e3c5', 'b6c5', 'd2f1', 'h8e8', 'd5f7', 'e8b8', 'f1e3'],
    ['h7h5', 'c1b1', 'h5h4', 'd2c4', 'a8a6', 'f2f4', 'b6b5']), /no pawn beside/);
  assert.doesNotMatch(black('8/3kpp1p/8/3P4/1B6/3rbpP1/P6P/4RK2 b - - 1 30', 'f3f2', ['e1b1', 'd3d5', 'a2a4', 'f7f6', 'f1e2', 'e3a7', 'e2d2'],
    ['e7e5', 'd5e6', 'f7e6', 'e1b1', 'e6e5', 'b4e1', 'e3d4']), /passed/);
});

test('a backward pawn, and not behind his own pawn on the file', () => {
  const reply = ['e8d7', 'e1d2', 'd7c6', 'd2c3'], best = ['e1d2', 'e8d7', 'd2c3'];
  assert.equal(fact('4k3/8/8/2p5/2P5/3P4/4P3/4K3 w - - 0 30', 'e2e4', reply, best),
    'After e4, your pawn on d3 is left behind: no pawn of yours can help it forward.');
  assert.equal(fact('4k3/3p4/8/2p5/2P5/3P4/4P3/4K3 w - - 0 30', 'e2e4', ['e8e7', 'e1d2', 'e7e6', 'd2c3'], ['e1d2', 'e8e7', 'd2c3']), '');
});

test('doubled pawns, and not when the better move doubles them too', () => {
  const fen = '4k3/8/8/8/2P5/2n5/1P1P4/2R1K3 w - - 0 30', reply = ['e8d7', 'e1e2', 'd7d6', 'e2e3'];
  assert.equal(fact(fen, 'b2c3', reply, ['c1c3', 'e8d7', 'e1e2']), 'After bxc3, your pawns are doubled, on c3 and c4.');
  assert.equal(fact(fen, 'b2c3', reply, ['d2c3', 'e8d7', 'e1e2']), '');
});

test('the bishop pair given up, only when he has two', () => {
  const reply = ['e7f6', 'e1e2', 'e8e7', 'e2e3'], best = ['g5e3', 'e8d7', 'e1e2', 'd7c7'];
  assert.equal(fact('2b1k3/4bp2/5n2/6B1/8/3B4/8/4K3 w - - 0 20', 'g5f6', reply, best), 'In the line after Bxf6, he has both bishops and you do not.'); // (only once he takes back)
  assert.equal(fact('4k3/4bp2/5n2/6B1/8/3B4/8/4K3 w - - 0 20', 'g5f6', reply, best), '');
});

test('his rook on your second rank, and not when it gets there anyway', () => {
  const fen = '3r2k1/5ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 25', reply = ['d8d2', 'g1f1', 'g8f8', 'f1g1'];
  assert.equal(fact(fen, 'd1e1', reply, ['g1f1', 'g8f8', 'f1e2']), 'In the line after Re1, his rook gets to your second rank, on d2.');
  assert.equal(fact(fen, 'd1e1', reply, ['h2h3', 'd8d2', 'd1d2']), '');
});

test('an open file for his rook, and not with your rook still on it', () => {
  const fen = '1r4k1/pp3ppp/8/8/8/8/PP3PPP/2R3K1 w - - 0 25', reply = ['b8c8', 'g1f1', 'g8f8', 'f1e1'], best = ['g1f1', 'g8f8', 'f1e2'];
  assert.equal(fact(fen, 'c1a1', reply, best), 'In the line after Ra1, his rook on c8 holds an open file.');
  assert.equal(fact(fen, 'h2h3', reply, best), '');
  assert.equal(fact('1r4k1/5ppp/8/8/8/8/5PPP/2R3K1 w - - 0 25', 'c1a1', reply, best), ''); // (few pawns: an open file is nothing special)
});

test('a passed pawn for him, and not with a pawn of yours still in its way', () => {
  const reply = ['d5d4', 'e1d2', 'e8d7', 'd2d3'], best = ['c2c3', 'e8d7', 'e1d2'];
  assert.equal(fact('4k3/8/8/3p4/8/8/2P3PP/4K3 w - - 0 30', 'c2c4', reply, best), 'In the line after c4, he gets a passed pawn on d4.');
  assert.doesNotMatch(fact('4k3/8/8/3p4/8/8/2P1P1PP/4K3 w - - 0 30', 'c2c4', ['d5d4', 'e1f2', 'e8d7', 'f2f3'], ['c2c3', 'e8d7', 'e1f2']), /passed/);
});

test('the centre given up, and not while a pawn of yours stands in it', () => {
  const reply = ['e7e5', 'd2d3', 'e8d7', 'd3c3'], best = ['e3e4', 'e8d7', 'e1d2'];
  assert.equal(fact('4k3/4p3/8/3p4/8/4P3/8/4K3 w - - 0 30', 'e1d2', reply, best),
    'In the line after Kd2, he has pawns on d5 and e5 and you have none in the centre.');
  assert.equal(fact('4k3/4p3/8/3p4/3P4/4P3/8/4K3 w - - 0 30', 'e1d2', reply, best), '');
});

test('a developed piece moved again while others wait', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const say = best => keep(habitFact({ fenBefore: fen, uci: 'f3g5', me: 'w', reply: L('d8g5'), best: L(best) }));
  assert.equal(say('b1c3'), 'Ng5 moves your knight again while 3 of your knights and bishops have not moved yet.');
  assert.equal(say('d2d4'), '');
});

test('queens traded while behind, and not when the material is level', () => {
  const say = fen => keep(habitFact({ fenBefore: fen, uci: 'd1d8', me: 'w', reply: L('e8d8'), best: L('d1e2', 'd8d7') }));
  assert.equal(say('r2qk3/pp6/8/8/8/8/PP6/3QK3 w - - 0 30'), 'Qxd8+ trades queens while you are behind in material, and that helps him.');
  assert.equal(say('3qk3/pp6/8/8/8/8/PP6/3QK3 w - - 0 30'), '');
});

test('a discovered attack on a defended rook by a rook is nothing to report', () => {
  const say = fen => keep(replyDoes(fen, L('d2f4'), 'b'));
  assert.match(say('3r2k1/8/8/8/8/8/3Q4/3R2K1 w - - 0 1'), /a discovered attack/);
  assert.doesNotMatch(say('3rr1k1/8/8/8/8/8/3Q4/3R2K1 w - - 0 1'), /a discovered attack/);
});

test('a pawn that hits your centre pawn', () => {
  assert.equal(keep(replyDoes('4k3/3p4/8/8/4P3/3P4/8/4K3 b - - 0 1', L('d7d5'), 'w')), 'He answers d5, challenging your pawn on e4.');
  assert.equal(replyDoes('4k3/3p4/8/8/7P/8/8/4K3 b - - 0 1', L('d7d5'), 'w'), '');
});

test('a gain a dozen moves deep in his line is not claimed', () => {
  const x = { fenBefore: 'r2qkb1r/ppp2ppp/2n1bn2/3pp3/8/1P2P1P1/PBPPNPBP/RN1QK2R b KQkq - 2 6', uci: 'f8e7', me: 'b',
    mine: { t: 'c', v: -105, pv: ['h7h5', 'd2d4', 'e5e4', 'h2h3', 'f8d6', 'd1d2', 'c6e7', 'b2a3'] },
    reply: { t: 'c', v: -28, pv: ['d2d4', 'e5e4', 'a2a3', 'd8d7', 'b1d2', 'e7d6', 'c2c4', 'e6h3', 'g2h3', 'd7h3', 'd1c2', 'c6e7', 'c4d5', 'e8g8', 'e2c3'] } };
  assert.doesNotMatch(keep(coachBetter(x)).join(' '), /wins him/);
  assert.doesNotMatch(keep(coachWhy(x).lines).join(' '), /wins him/);
});

test('the same word for the standing says which way it moved', () => {
  const at = (v, w) => coachWhy({ fenBefore: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', uci: 'e1d2', me: 'w', mine: { t: 'c', v, pv: ['a1a2', 'e8d7'] }, reply: { t: 'c', v: w, pv: ['e8d7', 'd2e3'] } });
  assert.deepEqual(keep(at(900, 500).lines), ['His best answer is Kd7; you are still winning, but by less than before.']);
  assert.deepEqual(keep(at(-500, -900).lines), ['His best answer is Kd7; you are still losing, and now by more.']);
});

const hung = { fenBefore: '4k3/1b6/8/8/8/8/8/R3K3 w - - 0 1', uci: 'a1a6', me: 'w', mine: { t: 'c', v: 200, pv: ['a1b1', 'e8d7'] }, reply: { t: 'c', v: -300, pv: ['b7a6', 'e1d2'] } };

test('a piece left to be taken: two sentences, never the better move; the better move only once it is kept', () => {
  const why = coachWhy(hung);
  assert.deepEqual(keep(why.lines), ['After Ra6, your rook on a6 can be taken.', 'He captures it with Bxa6, and the line wins him a rook.']);
  assert.ok(why.plies >= 4);
  assert.doesNotMatch(why.lines.join(' '), /Rb1/);
  const better = keep(coachBetter(hung));
  assert.ok(better.length >= 1 && better.length <= 2, better.join(' | '));
  assert.ok(better.includes('After Ra6, his line wins him a rook.'), better.join(' | '));
});

test('nothing to point at: his best answer and how you stand, in one sentence', () => {
  const x = { fenBefore: '4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 30', uci: 'a2a3', me: 'w', mine: { t: 'c', v: 0, pv: ['e1e2', 'e8e7'] }, reply: { t: 'c', v: -200, pv: ['e8e7', 'e1e2'] } };
  assert.deepEqual(keep(coachWhy(x).lines), ['His best answer is Ke7, and after it you are clearly worse, instead of about equal.']);
  keep(coachBetter(x));
});

test('a move that stalemates is said so', () => {
  const x = { fenBefore: '7k/8/5Q2/8/8/8/8/K7 w - - 0 60', uci: 'f6f7', me: 'w', mine: { t: 'm', v: 2, pv: ['a1b2'] }, reply: { t: 'c', v: 0, pv: [] } };
  assert.deepEqual(keep(coachWhy(x).lines), ['Qf7 is stalemate: the game is drawn.']);
  const bare = { fenBefore: '4k3/8/8/8/8/8/3r4/2B1K3 w - - 0 1', uci: 'e1d2', me: 'w', mine: { t: 'c', v: 0, pv: ['c1d2'] }, reply: { t: 'c', v: 0, pv: [] } };
  assert.deepEqual(keep(coachWhy(bare).lines), ['After Kxd2 neither side can mate: the game is drawn.']);
});

// Positions from a review of the boxes, each with the engine lines it was read with.
const boxes = x => ({ why: keep(coachWhy(x).lines).join(' '), better: keep(coachBetter(x)).join(' ') });

const P1 = { fenBefore: '2k3r1/p1p4p/1pqbb2Q/3r4/5p2/2PP1P2/P1P1N1PP/R1B2R1K b - - 1 19', uci: 'd5g5', me: 'b',
  mine: { t: 'c', v: -38, pv: 'd5e5 f1f2 g8g6 h6h7 c6c3 h7g6 c3a1 h2h3 d6c5 d3d4 c5d4 e2d4 e5e1 h1h2'.split(' ') },
  reply: { t: 'c', v: 606, pv: 'h6e6 c8b7 c1f4 g5g2 f4d6 g8e8 e6h3 e8e2 d6g3 c6c3 h3g2 e2g2 h1g2 c3c2 f1f2 c2c3'.split(' ') } };
test('a piece that is simply taken is said before the fork the capture makes, and the better move defends it', () => {
  const { why, better } = boxes(P1);
  assert.match(why, /Your bishop on e6 was already under attack.*He captures it with Qxe6\+, and the line wins him a piece\./);
  assert.doesNotMatch(why, /double attack|fork/);
  assert.match(better, /^Re5 defends your bishop on e6\./);
});

const P2 = { fenBefore: 'r3k2r/ppp2ppp/4bn2/4N3/2Pb4/1PN5/P1QPBPPP/q1B2RK1 b kq - 3 11', uci: 'd4c3', me: 'b',
  mine: { t: 'c', v: 263, pv: 'd4e5 c1a3 a1f1 e2f1 e8c8 a3c5 g7g6 h2h3 e6f5 d2d3 g6g5 g2g3 g5g4 h3h4 h8e8 c5e3 a7a6'.split(' ') },
  reply: { t: 'c', v: 672, pv: 'd2c3 a8d8 c1g5 e6f5 c2f5 a1c3 g5f6 g7f6'.split(' ') } };
test('what is lost after both moves is not blamed on the move, and his recapture is not called a loss', () => {
  const { why, better } = boxes(P2);
  // (the piece is down on the board only while his capture of a pawn is still to come: no quiet point shows it, so no material is named)
  assert.equal(why, 'His best answer is dxc3, and after it you are losing, instead of clearly worse.');
  assert.doesNotMatch(why + better, /queen|taking your bishop/);
});

const P3 = { fenBefore: 'r3kb1r/p4ppp/4p3/1ppq4/1n2N3/1PQP3P/1PP2PP1/R1B1K2R b KQkq - 0 15', uci: 'f8e7', me: 'b',
  mine: { t: 'c', v: -186, pv: 'f7f5 e4g5 d5g2 h1f1 g2d5 e1d1 e6e5 f2f4 f8d6 f4e5 d6e7 c3e1 e8g8 c1d2 a7a5 e1e2 e7g5 d2g5 c5c4 b3c4 b5c4'.split(' ') },
  reply: { t: 'c', v: -41, pv: 'e1g1 e8g8 c1e3 a7a5 c3d2 e6e5 e4c3 d5d7 f2f4'.split(' ') } };
test('a gain that is gone by the end of the line is not a missed win', () => {
  const { why, better } = boxes(P3);
  assert.doesNotMatch(why + better, /misses|wins a pawn/);
});

const P4 = { fenBefore: 'r2qkb1r/ppp3pp/2np4/4p1N1/3Pb3/8/PPP2PPP/RNBQ2K1 w - - 2 10', uci: 'd1h5', me: 'w',
  mine: { t: 'c', v: -385, pv: 'g5e4 c6d4 c1e3 d4f5 d1d5 f8e7 d5b7 a8b8 b7a7 d6d5 e4g3 f5g3 h2g3 d8c8 b1c3 c7c6 a2a3 b8a8'.split(' ') },
  reply: { t: 'c', v: -840, pv: 'e4g6 h5h3 c6d4 c2c3 d4f5 g2g4 f5h6 g5e6 d8d7 c1h6 d7e6'.split(' ') } };
test('a pawn that drops after either move is not one the move lost', () => {
  const { why, better } = boxes(P4);
  assert.doesNotMatch(why + better, /also wins him|wins him a pawn/);
  assert.match(better, /misses a move that wins a bishop for a pawn/);
});

test('a missed capture is only hinted while the retry is open, and a missed quiet move is not hinted at all', () => {
  assert.equal(coachWhy(P4).lines[0], HINT);
  assert.doesNotMatch(coachWhy(P4).lines.join(' '), /Nxe4|wins a/);
  assert.ok(!coachWhy(P3).lines.includes(HINT)); // (f5 takes nothing)
});

const P5 = { fenBefore: 'r2qkb1r/ppp4p/2np2p1/4p1NQ/3Pb3/8/PPP2PPP/RNB3K1 w - - 0 11', uci: 'h5g4', me: 'w',
  mine: { t: 'c', v: -625, pv: 'h5h3 e4c2 b1c3 c6d4 c3d5 c2f5 g2g4 f5e6 g5e6 d4e6 f2f4 e6c5 c1e3 f8g7'.split(' ') },
  reply: { t: 'c', v: -837, pv: 'e4f5 g4d1 h7h6 g5f3 e5e4 d4d5 c6e5 f3e5 d6e5 b1c3 c7c6 d5c6 d8d1 c3d1'.split(' ') } };
test('his reply that hits the queen after the better move too is not what this move did', () => {
  const { why } = boxes(P5);
  assert.equal(why, 'His best answer is Bf5; you are still losing, and now by more.');
});

const P6 = { fenBefore: 'rn1qr1k1/pppb1ppp/8/2bPN3/2BP2n1/2N5/PPP2PPP/R1BQ1RK1 b - - 2 9', uci: 'd8h4', me: 'b',
  mine: { t: 'c', v: 353, pv: 'g4e5 d4e5 d8h4 d1e2 d7g4 e2e4 b8d7 c1f4 d7e5 f4e5 h4h5 a1e1 c5d6 f2f4 f7f6 h2h3 g4d7 c4b5 d7b5 c3b5 f6e5 b5d6 c7d6 e4b4 e5f4 b4d6 e8e1 f1e1'.split(' ') },
  reply: { t: 'c', v: 786, pv: 'e5f3 c5d6 f3h4 e8e3 c1e3 d6h2 g1h1 h2d6 h4f3'.split(' ') } };
test('the larger thing first, and a much smaller missed pawn is left out', () => {
  const { why, better } = boxes(P6);
  assert.match(why, /wins him a queen and a rook for a pawn/);
  assert.doesNotMatch(why + better, /misses a move that wins a pawn/);
});

const P7 = { fenBefore: 'rn2kb1r/ppp2ppp/8/3qp3/6b1/5N1P/PPPPBPP1/R1BQK2R b KQkq - 0 7', uci: 'g4f3', me: 'b',
  mine: { t: 'c', v: 7, pv: 'g4d7 d2d4 e5d4 d1d4 d5d4 f3d4 b8c6 c1e3 e8c8 d4c6 d7c6 e1g1 f8d6 f1e1 f7f6'.split(' ') },
  reply: { t: 'c', v: 144, pv: 'e2f3 d5b5 a2a4 b5a6 d2d3 f8e7 c2c3 b8d7 e1g1 a8d8 b2b4 e8g8 f1e1 c7c5'.split(' ') } };
test('only a sound recapture makes his capture a trade: here it hits the queen', () => {
  assert.equal(boxes(P7).why, 'He answers Bxf3, attacking your queen on d5. In the line after Bxf3, he has both bishops and you do not.');
});

const P8 = { fenBefore: 'r2qkb1r/ppp4p/2n1b1p1/3pp1P1/5P2/1P2P1n1/PBPPB2R/RN1QK1N1 b Qkq - 2 11', uci: 'e5f4', me: 'b',
  mine: { t: 'c', v: -325, pv: 'f8g7 e2g4 d8e7 g4e6 e7e6 b1c3 e5f4 c3d5 e8g8 b2g7 g8g7 d5f6 f8f6 g5f6 e6f6 g1e2'.split(' ') },
  reply: { t: 'c', v: 124, pv: 'b2h8 d8g5 g1f3 g5e7 b1c3 h7h5 f3e5 e8c8 e5c6 b7c6 e3f4'.split(' ') } };
test('the pieces are counted where the line is quiet', () => {
  const { why, better } = boxes(P8);
  assert.match(why, /wins him a rook for a pawn/);
  assert.doesNotMatch(why + better, /two pawns/);
});

test('a check alone is no reason for the better move', () => {
  const x = { fenBefore: '4k3/pppp4/8/8/8/8/PPPP4/4K2R w - - 0 30', uci: 'a2a3', me: 'w', mine: { t: 'c', v: 300, pv: ['h1h8', 'e8e7'] }, reply: { t: 'c', v: 0, pv: ['e8e7', 'e1e2'] } };
  assert.doesNotMatch(keep(coachBetter(x)).join(' '), /gives check/);
});

const Q1 = { fenBefore: '2kr1b1r/1ppb2pp/p1n1p3/5pN1/B7/3PB3/PPP2PPP/R4RK1 b - - 1 12', uci: 'c6e5', me: 'b', mine: { t: 'c', v: 2, pv: 'd8e8 f2f4 h7h6 g5f3 g7g5 a1e1 g5g4 a4c6 d7c6 f3e5 h6h5'.split(' ') }, reply: { t: 'c', v: 132, pv: 'a4d7 d8d7 g5e6 f8d6 e3d2 g7g6 e6d4 c7c5 d4b3'.split(' ') } };
test('a capture that only swaps equal pieces is not called a piece taken', () => {
  const { why } = boxes(Q1);
  assert.equal(why, 'His best answer is Bxd7+, and the line that follows wins him a pawn.');
});

const Q2 = { fenBefore: '3b4/1p1P1ppk/p6p/1pP5/8/2BR4/2r3PP/6K1 w - - 0 36', uci: 'c3e5', me: 'w', mine: { t: 'c', v: -214, pv: 'g1f1 a6a5 d3g3 f7f6 c5c6 b7c6 g3e3 a5a4 c3e1 c2c1 f1e2 d8b6 e1d2'.split(' ') }, reply: { t: 'c', v: -488, pv: 'c2c5 e5d6 c5c4 g1f2 a6a5 f2e2 b5b4 g2g3 c4c6 e2e3 f7f6'.split(' ') } };
test('the better box holds two sentences even when one reason is itself two', () => {
  const lines = keep(coachBetter(Q2));
  assert.equal(lines.join(' '), 'Your move allowed Rxc5. Kf1 does not.');
});

const Q3 = { fenBefore: '5rk1/p5p1/Q3b3/5pBp/3p1RnP/3P4/Pr2P1P1/R3KBq1 b - - 1 24', uci: 'g4e3', me: 'b', mine: { t: 'c', v: -870, pv: 'f8e8 g5e7 e8e7 a6d6 b2b7 a1c1 g4e3'.split(' ') }, reply: { t: 'c', v: -128, pv: 'a6e6 g8h8 f4f3 e3c2 e1d1 c2a1 g5c1 b2c2 c1f4 f8c8 e2e4 d4e3 f4e3'.split(' ') } };
test('a piece the better move keeps is told once', () => {
  assert.equal(keep(coachBetter(Q3)).join(' '), 'Re8 keeps your bishop on e6 safe.');
});

const Q4 = { fenBefore: 'r3r1k1/p4ppp/2p2nb1/4R3/3q2P1/2N4P/PPPPQP2/R1B3K1 w - - 3 15', uci: 'e5e8', me: 'w', mine: { t: 'c', v: 109, pv: 'e5e3 d4d7 d2d3 h7h5 f2f3 f6d5 e3e8 a8e8 c3e4 h5g4 h3g4 f7f5 g4f5 d7f5 e2g2'.split(' ') }, reply: { t: 'c', v: -80, pv: 'a8e8 e2f3 e8e1 g1g2 g6c2 d2d3 d4d8 g4g5 f6d7 f3g3 d7c5 g5g6 d8f8 c1e3 e1a1 e3c5 f8c5'.split(' ') } };
const Q5 = { fenBefore: 'r1bqk2r/pppp1pp1/2n5/2b1p3/4P1p1/3P1N2/PPP1BPP1/RNBQ1RK1 w kq - 0 8', uci: 'c1g5', me: 'w', mine: { t: 'c', v: 0, pv: 'f3g5 c5e7 g5f7 e8f7 e2g4 d8g8 d1f3 f7e8 c1e3 g8h7 f3h3 h7g8 h3g3 g8h7'.split(' ') }, reply: { t: 'c', v: -106, pv: 'f7f6 f3h2 f6g5 g2g3 d8f6 h2g4 f6g6 g1g2 c6d4 f1h1 h8h1 d1h1 d4e2'.split(' ') } };
test('a count far above what the evaluation lost is cut back to the near part of the line', () => {
  assert.match(boxes(Q4).why, /The line wins him a pawn\./);
  assert.match(boxes(Q5).why, /attacking your bishop on g5\. The line wins him a bishop for a pawn\./);
});

// A second review of boxes: false, misleading and lost ones. Each position with the engine lines it was read with.
const R = {
  '1': { fenBefore: 'r1b2r2/p3npk1/2pp1np1/qp1Pp2p/4P1PP/2N2P2/PPPQB3/2KR2NR w - - 1 14', uci: 'g4h5', me: 'w', mine: { t: 'c', v: 0, pv: 'g4g5 f6e8 d5c6 b5b4 c3d5 e7c6 e2c4 a5c5 b2b3 a7a5 g1e2 a5a4 d2e3 a4b3 a2b3 c8e6 c1b2 c5a5'.split(' ') }, reply: { t: 'c', v: -61, pv: 'b5b4 h5h6 g7h7 c3b1 c6d5 d2g5 f6g8 h4h5 f7f6 h5g6 e7g6 g5d2'.split(' ') } },
  '2': { fenBefore: 'r2q1rk1/pp2ppbp/3p4/2pN1bp1/2P5/1P1nP1P1/PB1P1PBP/R1Q2RK1 w - - 1 16', uci: 'b2g7', me: 'w', mine: { t: 'c', v: -204, pv: 'c1c2 g7b2 a1b1 b2d4 e3e4 d4f2 f1f2 d3f2 e4f5 f2g4 b1e1 f8e8 h2h3 g4e5 f5f6 e7e6 d5e7 e8e7'.split(' ') }, reply: { t: 'c', v: -650, pv: 'd3c1 g7f8 c1e2 g1h1 g8f8 f1e1 f5d3 e1e2 d3e2 d5c3 e2d3'.split(' ') } },
  '3': { fenBefore: 'r6k/ppp3pp/3bN1r1/Q4p1q/2BPpB2/7P/PPP2PP1/R3R1K1 b - - 2 19', uci: 'h5f3', me: 'b', mine: { t: 'c', v: 619, pv: 'h5h3 c4f1 h3h4 e1e3 d6f4 e6f4 h4f4 a5e5 f4e5 d4e5 a8f8 e3c3 g6c6 c3c6'.split(' ') }, reply: { t: 'c', v: 876, pv: 'f4g5 f3h5 a5f5 h7h6 f5e4 g6g5 e6g5 h5g5 e1e2 g5f6 c4d3'.split(' ') } },
  '4a': { fenBefore: '8/8/8/5K2/8/B1p4Q/1pk2P2/4r3 w - - 0 54', uci: 'a3b2', me: 'w', mine: { t: 'c', v: 13, pv: 'a3b4 b2b1q h3c3 c2d1 f5g5 e1g1 g5f4 b1c1 c3c1 d1c1 b4c5 g1h1 c5e3 c1b1 f4g3'.split(' ') }, reply: { t: 'c', v: -310, pv: 'c3b2 f5g4 b2b1q h3h7 c2d2 h7h6 d2d1'.split(' ') } },
  '4b': { fenBefore: '6r1/p4PP1/1p4KP/3b4/8/2p5/P2k4/8 b - - 0 46', uci: 'c3c2', me: 'b', mine: { t: 'c', v: -250, pv: 'd5f7 g6f7 g8c8 h6h7 c3c2 h7h8q c2c1q h8h2 d2c3 g7g8q c1f1 f7g7 c8g8 g7g8 f1c4 g8f8 a7a5 f8e7 c4d4 h2g3 c3b2 g3b3 b2a1 e7f7'.split(' ') }, reply: { t: 'c', v: 0, pv: 'f7f8q d5e4 g6h5 e4h7 f8f4 d2c3 f4e5 c3b4 e5b2 b4c4 b2b3 c4d4 b3b4 d4d3 b4d6 d3c4 d6c7 c4b5'.split(' ') } },
  '5a': { fenBefore: 'r3k2r/pp3p1p/6p1/2bnP3/3NbPn1/4P2N/PP2K1PP/R1B2B1R w kq - 9 14', uci: 'h3f2', me: 'w', mine: { t: 'c', v: 398, pv: 'h3g5 c5d4 e3d4 e4c2 h2h3 f7f6 g5e6 e8e7 e6c5 b7b6 h3g4 b6c5 d4c5 a8b8'.split(' ') }, reply: { t: 'c', v: 85, pv: 'g4f2 e2f2 c5d4 e3d4 a8c8 f1b5 e8e7 h1e1 c8c2 e1e2 h8c8 b5a4 c2e2 f2e2 e4g2 a4b3 h7h5'.split(' ') } },
  '5b': { fenBefore: 'rnbqkbnr/ppp2ppp/8/8/3Q4/2N2N2/PPP2PPP/R1B1KB1R b KQkq - 0 6', uci: 'd8f6', me: 'b', mine: { t: 'c', v: 126, pv: 'b8c6 d4e4 f8e7 c1g5 e8f8 g5e7 d8e7 e1c1 e7e4 c3e4 g7g6 f1b5 g8e7 h1e1 f8g7 e4c5'.split(' ') }, reply: { t: 'c', v: 359, pv: 'c1f4 f6d4 f3d4 c7c6 e1c1 b8d7 f1c4 f8e7 c3e4 d7b6 c4b3 b6d5 e4d6 e8f8 b3d5 c6d5 d4b5 g7g5 f4g3'.split(' ') } },
  '5c': { fenBefore: '1k5r/ppp3pp/4B3/8/5r2/1P1P1n2/P4PK1/R4R2 w - - 1 28', uci: 'g2g3', me: 'w', mine: { t: 'c', v: -328, pv: 'e6d5 h8f8 d5f3 f4f3 a1e1 f3f7 f2f3 b7b6 e1e3 b8b7 g2f2 g7g6 f1e1 f8d8 e3e7 f7e7 e1e7 d8d3 f2e2'.split(' ') }, reply: { t: 'c', v: -472, pv: 'h8f8 e6g4 f4f6 f1h1 h7h6 h1h5 a7a6 a1f1 f6g6 f1d1 f3d4 h5d5 d4e2 g3h4 f8f2'.split(' ') } },
  '6': { fenBefore: '2kr3r/1pp2ppp/2n1pn2/7q/1b1P2b1/2N1BN1P/4BPP1/R2QK2R w KQ - 0 14', uci: 'a1a8', me: 'w', mine: { t: 'c', v: 175, pv: 'e1g1 g4f3 e2f3 h5f5 f3c6 b7c6 d1a4 b4c3 a4c6 c3a1 f1a1'.split(' ') }, reply: { t: 'c', v: -249, pv: 'c8d7 a8d8 h8d8 e1g1 g4f3 e2f3 h5a5 c3e4 f6d5 d1c2 d7e8 e4g3 g7g6 f1b1 d5c3'.split(' ') } },
  '7': { fenBefore: 'r6r/pp1k3p/2n1p2p/2bNP1q1/5N2/3Q2P1/PPP4P/R3K2R b KQ - 0 15', uci: 'e6d5', me: 'b', mine: { t: 'c', v: -280, pv: 'g5e5 e1f1 e6d5 a1e1 e5g5 h2h4 g5f6 d3d5 f6d6 d5h5 d7c7 b2b4 c6b4 c2c3 b4d3 h5f7 c7b8 e1e8 h8e8 f7e8 b8c7'.split(' ') }, reply: { t: 'c', v: 498, pv: 'd3d5 d7c8 d5c5 g5e5 c5e5 c6e5 e1c1 e5f3 h2h4 h8d8 d1d8 c8d8'.split(' ') } },
  '8': { fenBefore: 'r1q1r3/ppp2kb1/2npNp1p/5P2/4P3/1Q6/P5PP/RN2K2R b KQ - 0 17', uci: 'f7g8', me: 'b', mine: { t: 'c', v: 174, pv: 'e8e6 e1g1 f7g8 f5e6 c6d4 b3d3 c8e6 b1c3 c7c5 f1f4 a7a6 a2a4 a8b8 a4a5 b7b5'.split(' ') }, reply: { t: 'c', v: 310, pv: 'e6c7 g8f8 c7e8 c6d4 b3c3 f8e8 c3d4 c8c1 d4d1 c1e3 e1f1 e3f4 f1e2 f4e4 e2f2'.split(' ') } },
  '9': { fenBefore: 'r1bqkb1r/pppp1ppp/2n5/8/2Bpn3/5N2/PPP2PPP/RNBQR1K1 b kq - 1 6', uci: 'd7d6', me: 'b', mine: { t: 'c', v: -9, pv: 'd7d5 c4d5 d8d5 b1c3 d5d8 e1e4 f8e7 f3d4 f7f5 e4f4 e8g8 d4c6 d8d1 c3d1 b7c6 f4a4 f8e8 c1f4 e7f6 d1c3 g7g5 f4c7'.split(' ') }, reply: { t: 'c', v: 525, pv: 'e1e4 f8e7 c4d5 e8g8 f3d4 c6d4 e4d4 e7f6 d4d2 c7c6'.split(' ') } },
};
const r = id => boxes(R[id]);

test('a square named with "after X" is true right after X', () => {
  const { better } = r('1');
  assert.match(better, /After gxh5, your pawn on h5 is left with no pawn beside it/);
  assert.doesNotMatch(better, /h6/);
});

test('material is named only as it stands on the board at a quiet point, and as far as the evaluation agrees', () => {
  assert.match(r('2').why, /the line wins him a queen for a rook\./);
  assert.match(r('2').better, /his line wins him a queen for a rook\./);
  assert.doesNotMatch(r('2').why + r('2').better, /rook and a knight/);
  assert.doesNotMatch(r('3').why + r('3').better, /rook and a pawn for a knight|wins him|worth/);
  assert.equal(r('3').better, 'Qxh3 takes his pawn.');
});

test('a pawn that queens is said as that, never as a count of pawns', () => {
  assert.equal(r('4a').why, 'He answers cxb2, taking your bishop on b2. That leaves you losing, instead of about equal.');
  assert.equal(r('4b').why, 'He answers f8=Q, and his pawn becomes a queen. That leaves you about equal, instead of clearly better.');
  for (const id of ['4a', '4b']) assert.doesNotMatch(r(id).why + r(id).better, /worth|\d pawns/);
});

test('what the move played also attacks is not the better move\'s merit', () => {
  for (const id of ['5a', '5b', '5c']) assert.doesNotMatch(r(id).better, /attacks his/);
  assert.equal(r('5b').why, 'Qf6 brings your queen out before your knights and bishops.');
});

test('a tactic is named only when its line wins material', () => {
  assert.doesNotMatch(r('6').why + r('6').better, /discovered|double attack|fork/);
});

test('a double attack, a fork and a piece that is taken are explained', () => {
  assert.match(r('7').why, /^After exd5, Qxd5\+ is a double attack: it hits your bishop on c5 and king on d7\./);
  assert.match(r('8').why, /^After Kg8, Nxc7\+ is a knight fork: it hits your rook on e8 and rook on a8\./);
  assert.equal(r('9').why, 'Your knight on e4 was already under attack, and d6 didn\'t deal with it. He captures it with Rxe4+, winning a piece.');
});

// The plain faults of a move: each one on a position that has it, and on a near miss that does not.
const fault = (fen, uci, best, me = 'w') => keep(moveFault(fen, uci, me, best));
const OPENING = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';

test('a piece left attacked with nothing protecting it, and not when a pawn protects it', () => {
  assert.equal(fault('4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 20', 'c3e4', 'c3a4'), 'After Ne4, your knight on e4 is attacked and nothing protects it.');
  assert.equal(fault('4k3/8/8/3p4/8/2N2P2/8/4K3 w - - 0 20', 'c3e4', 'c3a4'), '');
});

test('castling given up on one side or both, and not when the better move gives it up too', () => {
  const one = '3qk3/pppppppp/8/8/8/8/PPPPPPPP/3QK2R w K - 0 10', both = '3qk3/pppppppp/8/8/8/8/PPPPPPPP/R2QK2R w KQ - 0 10';
  assert.equal(fault(one, 'h1g1', 'a2a3'), 'After Rg1 you can no longer castle.');
  assert.equal(fault(both, 'h1g1', 'a2a3'), "After Rg1 you can no longer castle on the king's side.");
  assert.equal(fault(one, 'h1g1', 'e1f1'), '');
});

test('a pawn in front of your king moved, only with the queens on', () => {
  assert.equal(fault('3q2k1/5ppp/8/8/8/8/5PPP/3Q2K1 w - - 0 20', 'g2g4', 'd1d2'), 'g4 moves one of the pawns in front of your king.');
  assert.equal(fault('3r2k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 20', 'g2g4', 'd1d2'), '');
});

test('a knight moved again while others wait, and not when the better move moves one again too', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R w KQkq - 0 4';
  assert.equal(fault(fen, 'f3g5', 'd2d4'), 'Ng5 moves your knight again while 3 of your knights and bishops have not moved yet.');
  assert.equal(fault(fen, 'f3g5', 'f3e5'), '');
});

test('the queen out early, and not when the better move is a queen move', () => {
  assert.equal(fault(OPENING, 'd1h5', 'g1f3'), 'Qh5 brings your queen out before your knights and bishops.');
  assert.equal(fault(OPENING, 'd1h5', 'd1f3'), '');
});

test('a pawn move at the side that develops nothing, and not one that makes a bishop its square', () => {
  assert.equal(fault(OPENING, 'a2a3', 'g1f3'), 'a3 brings out no knight or bishop, and 4 of yours have not moved yet.');
  assert.equal(fault(OPENING, 'a2a3', 'd2d4'), '');
  assert.equal(fault(OPENING, 'g2g3', 'g1f3'), '');
});

const SHORT = [{ fenBefore: '4rkr1/pp2q2p/2p2n2/4NQp1/8/7P/PPP2PP1/3RR1K1 b - - 0 20', uci: 'e7g7', me: 'b',
  mine: { t: 'c', v: 601, pv: 'f8g7 e5f3 e7f7 f5g5 f7g6 g5g6 h7g6 g1f1 f6d5 e1e8 g8e8 d1d4 a7a5 a2a3 e8d8 c2c3 g7f6'.split(' ') }, reply: { t: 'c', v: 1074, pv: 'd1d6 f8e7 d6f6 g7f6 e5g4 e7d8 f5f6 d8c8'.split(' ') } },
  { fenBefore: 'r1b1k2r/1pp1bppp/p3n3/8/8/5N1P/qP1B1PP1/2RQR1K1 w kq - 0 16', uci: 'b2b3', me: 'w',
  mine: { t: 'c', v: -501, pv: 'd2c3 e8g8 f3e5 c7c6 b2b3 a2a3 e5c4 a3c5 e1e5 c5a7 e5h5 b7b5 c4e5 a7c7'.split(' ') }, reply: { t: 'c', v: -612, pv: 'a2a3 c1c4 b7b5 c4g4 a3d6 g4g3 e8g8 d2h6 d6d1 h6g7 e6g7'.split(' ') } }];
test('a short line is not counted past its last move: no capture that was never played', () => {
  const [eight, none] = SHORT.map(x => boxes(x));
  assert.doesNotMatch(eight.why + eight.better, /eight pawns/); // (the board at the end of the line is seven ahead, not eight)
  assert.doesNotMatch(none.why + none.better, /wins him|worth|pawns? better/); // (nothing is taken in the whole line)
});

test('every sentence has Hebrew with the same placeholders', () => {
  const bad = Object.entries(HE_COACH).filter(([k, v]) => !keepsPlaceholders(k, v) || !/[א-ת]/.test(v)).map(([k]) => k);
  assert.deepEqual(bad, []);
  const more = [ // the frames no test position reaches
    'After Nf3, he answers Na5, attacking your queen on b3.', 'After Nf3, he answers Bxc6+, taking your knight on c6 with check.',
    'He answers Bxc6, taking your knight on c6, and the line wins him a rook and a pawn for a knight.', 'His best answer is Re7, and the line that follows wins him a pawn.',
    'His line also wins him a pawn.', 'After g3, his line wins him two pawns.', 'After Nd2, Qxb2 is a double attack: it hits your knight on e5 and rook on a1.',
    'After Qd7, d5 is a pawn fork: it hits your knight on c6 and bishop on e6.', 'In the line after Nh6, you lose the right to castle.',
    'Qxd6+ trades queens.', 'Qd2 misses a checkmate in one.', 'Qd2 misses a forced mate.', 'With Qh5 you have a forced mate in 3.',
    'That leaves you about equal, instead of a bit better.', 'Both moves leave you losing; Bb3 is a little more accurate.', 'With Na5 you are a bit better; after Kh8 you are about equal.',
    'Qd2 was a blunder (−20%). Better was Nc3.',
  ];
  const missing = [...said, ...more].filter(s => !HE[mask(s).t]);
  assert.deepEqual(missing, []);
});

test('the words are about the board they were asked about', () => {
  for (const x of [hung]) assert.ok(new Chess(x.fenBefore).moves({ verbose: true }).some(m => m.from + m.to === x.uci));
});
