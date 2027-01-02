// A second, blind reading of the review's words (2027-01-01): what it found on the built-in seed games. Positions and stored lines from those games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allowsLine, allowedMate, missedGain, coachFace, _answerLine } = await import('../js/explain.js');
const { HE } = await import('../js/i18n-he.js');
await import('../js/i18n-he-facts.js');
const { mask } = await import('../js/i18n.js');
const { Chess } = await import('../lib/chess.js');

const line = (v, pv, t = 'c') => ({ t, v, pv: pv.split(' ') });
const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); };

// 15.Be3, a Miss: g4 hits the bishop on h5, and by the end of the exchanges White has a knight for a pawn
const MISS = { fen: 'r4rk1/pp2bppp/1q6/3B3b/3n4/3P1N1P/PPPB1PP1/R2Q1RK1 w - - 1 15', uci: 'd2e3', me: 'w',
  best: line(362, 'g2g4 a8d8 d5b3 d4b3 a2b3 d8d5 g4h5 d5h5'), reply: line(148, 'd4f3 d5f3 h5f3 d1f3 b6b2 c2c4 b7b6 d3d4') };

test('nothing is "allowed" when he answers the best move the same way', () => {
  // 20.Kd3 "allows Bxb4": 20.Kc2 is met by Bxb4 too
  assert.equal(allowsLine('2r3k1/p3pp1p/3p2p1/1P6/1P2P3/2b1B3/b2KB1PP/7R w - - 3 21', 'd2d3',
    line(-206, 'd2c2 c3b4 c2b2 a2e6 e3a7 b4c3 b2b1 c3g7'), line(-396, 'c3b4 h1c1 c8c1 e3c1 b4c5 d3c3 g8g7 e2c4'), 'w'), '');
  // 37...Rb3: Bc1 comes after 37...Ra5 as well
  assert.equal(allowsLine('8/1p6/2p1k3/1r3pK1/5B1P/p7/R4P2/8 b - - 1 38', 'b5b3',
    line(344, 'b5a5 f4c1 a5a8 a2a3 a8g8 g5h5 g8h8 c1h6'), line(471, 'f4c1 b7b5 a2a3 b3b1 a3c3 e6d5 c1e3 b5b4'), 'b'), '');
});

test('a move that allows mate in one or two is said to', () => {
  const kf8 = allowedMate('r1b1k2r/pp2npbp/1qnNp1p1/3pP3/B4Q2/5N2/PPPB1PPP/R3K2R b KQkq - 9 13', 'e8f8', line(616, 'e8d8 a4c6'), line(1, 'f4f7', 'm'), 'b');
  assert.equal(kf8, 'Kf8 allows checkmate: Qxf7#.');
  const rxb5 = allowedMate('3r2k1/1p3p1p/1N2b1p1/1p6/4P3/2p5/P4PPP/1R4K1 w - - 0 26', 'b1b5', line(-616, 'b1c1 e6a2'), line(-1, 'd8d1', 'm'), 'w');
  assert.match(rxb5, /^Rxb5 allows .*mate: Rd1#\.$/);
  const two = allowedMate('6r1/pp3krp/2p2p2/3p4/1b6/3B1P2/PPR2P1P/4RK2 w - - 5 23', 'e1e3', line(-557, 'e1c1 g7g1'), line(-2, 'g7g1 f1e2 g1e1', 'm'), 'w');
  assert.equal(two, 'Re3 allows mate in 2: Rg1+ starts it.');
  // not a mate in three or more, and not a move that allows none
  assert.equal(allowedMate('6r1/pp3krp/2p2p2/3p4/1b6/3B1P2/PPR2P1P/4RK2 w - - 5 23', 'e1e3', line(-557, 'e1c1 g7g1'), line(-3, 'g7g1 f1e2 g1e1', 'm'), 'w'), '');
  assert.equal(allowedMate(MISS.fen, MISS.uci, MISS.best, MISS.reply, 'w'), '');
  // it leads the face, whatever else the coach has
  assert.deepEqual(coachFace({ one: 'Best was Kd8.', best: 'Kd8', allows: '', mate: kf8 }), [kf8, '']);
  assert.deepEqual(coachFace({ one: 'Best was Kd8.', told: 'Best was Kd8.', best: 'Kd8', mate: kf8 }), [kf8, 'Best was Kd8.']);
});

test('an even trade with check is not "taking your knight"', () => {
  const now = after('r1b1k1nr/pppq1ppp/3p1bn1/3Q1N2/4PP2/1B6/PPP3PP/RNB1K2R w KQkq - 5 10', 'b1c3');
  assert.equal(_answerLine(now, 'f6c3', 'w', 'f6c3 b2c3 g8f6 d5d3'.split(' ')), 'He answers Bxc3+ with check.');
});

test('on a Miss the missed gain comes first, named, and what the move allows goes under More', () => {
  const gain = missedGain(MISS.fen, MISS.uci, MISS.best, MISS.reply, 'w');
  assert.equal(gain, 'a knight for a pawn');
  const allows = 'After Be3, his line starting with Nxf3+ wins him a pawn.';
  const open = coachFace({ one: 'Best was g4.', told: 'Best was g4.', best: 'g4', san: 'Be3', allows, miss: true, gain });
  assert.deepEqual(open, ['Better was g4: it wins a knight for a pawn.', '', allows]);
  // while the move is a question, the better move is not named
  assert.deepEqual(coachFace({ one: 'Best was g4.', best: 'g4', san: 'Be3', allows, miss: true, gain, secret: true }), ['Be3 misses a move that wins a knight for a pawn.', '', allows]);
  // a Miss with nothing proved keeps its sentence, and what it allows still goes under More
  assert.deepEqual(coachFace({ one: 'You were winning.', best: 'g4', san: 'Be3', allows, miss: true }), ['You were winning.', '', allows]);
  for (const s of ['g4 wins a knight for a pawn.', 'Be3 misses a move that wins a knight for a pawn.']) assert.ok(HE[mask(s).t], `no Hebrew for: ${mask(s).t}`);
});

test('nothing is "missed" when the played line gets as much, or the evaluation does not agree', () => {
  assert.equal(missedGain(MISS.fen, MISS.uci, MISS.best, line(340, MISS.reply.pv.join(' ')), 'w'), '');
  assert.equal(missedGain(MISS.fen, 'g2g4', MISS.best, MISS.reply, 'w'), '');
});

test('the story on the face is two sentences: the blow and how it ends', () => {
  const story = ['Here is what happens:', 'He plays Nc6.', 'You play Nd2.', 'Then Kf8.', 'You play Nxb3.', 'cxb3 takes your knight.', 'In the end he wins a knight for a pawn.'];
  assert.deepEqual(coachFace({ one: story, best: 'f4' })[0], ['cxb3 takes your knight.', 'In the end he wins a knight for a pawn.']);
  // without a closing sentence: his first move and the blow
  assert.deepEqual(coachFace({ one: ['Here is what happens:', 'He plays Nc6.', 'You play Nd2.', 'Nd4 attacks your queen on e2.', 'You have to move it: Qe3.'], best: 'f4' })[0], ['He plays Nc6.', 'Nd4 attacks your queen on e2.']);
});

test('opening words the second reader found wrong', async () => {
  const { SW_PIECES } = await import('../js/starter-white.js');
  const { SK_PIECES } = await import('../js/starter-kid.js');
  const { SQ_PIECES } = await import('../js/starter-qg.js');
  const plan = (P, id) => P.find(x => x.id === id).plan.text;
  // after d3 the pawn closes c4-d3-e2, so h3 comes first and the bishop has b3
  assert.match(plan(SW_PIECES, 'sw-qe7-nc3'), /h3, d3 and Re1\. .* pull it back to e2, or to b3 if your pawn is already on d3\./);
  assert.doesNotMatch(JSON.stringify(SK_PIECES.find(x => x.id === 'sk-f3-d5')), /do not get the pawn back/i);
  assert.doesNotMatch(plan(SQ_PIECES, 'sq-d6-be3'), /Next castle/);
});
