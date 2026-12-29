// The coach's two-sentence words (js/coachwords.js): each fact on a position that has it and on a near miss that does not, the two boxes,
// and Hebrew for every sentence they can say.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { positionFact, habitFact, replyDoes, coachWhy, coachBetter } = await import('../js/coachwords.js');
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
