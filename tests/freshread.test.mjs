// A second, blind reading of the review's words (2027-01-01): what it found on the built-in seed games. Positions and stored lines from those games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allowsLine, allowedMate, missedGain, coachFace, narrate, explain, _answerLine } = await import('../js/explain.js');
const { classifyGame } = await import('../js/core.js');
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

// 16.Bxg5 takes a pawn and uncovers the queen trade
const TAKE = { fen: 'r2q1rk1/pp3p2/4pn1p/2b3p1/2Bn3B/2N1Q2P/PP3PP1/3R1RK1 w - - 0 16', uci: 'b2b4', me: 'w',
  best: line(433, 'h4g5 f6d5 g5d8 d5e3 f2e3 f8d8 e3d4 d8d4'), reply: line(0, 'c5b6 h4g5 h6g5 c3a4 f6d7 a4b6 d4f5 e3e2') };

test('on a Miss the missed gain comes first, named, and what the move allows goes under More', () => {
  assert.equal(missedGain(TAKE.fen, TAKE.uci, TAKE.best, TAKE.reply, 'w'), 'a pawn');
  const allows = 'After Be3, his line starting with Nxf3+ wins him a pawn.', gain = 'a pawn';
  const open = coachFace({ one: 'Best was g4.', told: 'Best was g4.', best: 'g4', san: 'Be3', allows, miss: true, gain });
  assert.deepEqual(open, ['Better was g4: it wins a pawn.', '', allows]);
  // while the move is a question, the better move is not named
  assert.deepEqual(coachFace({ one: 'Best was g4.', best: 'g4', san: 'Be3', allows, miss: true, gain, secret: true }), ['Be3 misses a move that wins a pawn.', '', allows]);
  // a Miss with nothing proved keeps its sentence, and what it allows still goes under More
  assert.deepEqual(coachFace({ one: 'You were winning.', best: 'g4', san: 'Be3', allows, miss: true }), ['You were winning.', '', allows]);
  for (const t of ['g4 wins a pawn.', 'Be3 misses a move that wins a pawn.']) assert.ok(HE[mask(t).t], `no Hebrew for: ${mask(t).t}`);
});

test('nothing is "missed" when the played line gets as much, or the evaluation does not agree', () => {
  assert.equal(missedGain(TAKE.fen, TAKE.uci, TAKE.best, line(430, TAKE.reply.pv.join(' ')), 'w'), '');
  assert.equal(missedGain(TAKE.fen, 'h4g5', TAKE.best, TAKE.reply, 'w'), '');
});

test('a gain is named only for a capture or a check that has it by the third half-move, against a move that takes nothing', () => {
  // 15.g4 takes nothing (15...Bg6 saves the bishop), and 34.f5 wins no pawn
  assert.equal(missedGain(MISS.fen, MISS.uci, MISS.best, MISS.reply, 'w'), '');
  assert.equal(missedGain('8/2p5/8/Npk4p/5P2/4K1P1/1P5P/5b2 w - - 1 34', 'a5b3', line(270, 'f4f5 c5d6 e3f4 f1g2 f4g5 g2d5 g5h5 c7c5'), line(107, 'c5d5 b3d4 c7c5 d4f5 f1h3 f5g7 h3g4 g7e8'), 'w'), '');
  // 24.Qxe7 is only a queen trade after three half-moves: c3 falls later
  assert.equal(missedGain('5b2/4qppk/7p/3P4/6b1/2P1Q3/P3pPPP/R5K1 w - - 2 24', 'a2a4', line(53, 'e3e7 f8e7 a1e1 e7g5 f2f3 g4f5 e1e2 g5f6'), line(-129, 'e7c7 h2h3 g4h5 g2g4 h5g6 a1e1 c7c4 e1e2'), 'w'), '');
  // 9.dxc5 leaves White only 1.5 up: a deeper search finds the pawn at one move and not at the next
  assert.equal(missedGain('1rbqkb1r/3p1ppp/p1p1p1n1/2p5/3PP3/2P1BN2/PP3PPP/RN1Q1RK1 w k - 3 9', 'd1d2', line(149, 'd4c5 f8e7 e4e5 e8g8 b1d2 a6a5 f1e1 c8a6'), line(0, 'c5d4 c3d4 f8e7 b1c3 e8g8 f3e5 f7f6 e5g6'), 'w'), '');
  // 37.Bxb6 took a pawn as well
  assert.equal(missedGain('6r1/rp2Rppk/1p6/8/b2B1PP1/4R2P/8/6K1 w - - 0 37', 'd4b6', line(244, 'e7f7 a4c6 e3e7 a7a3 f7g7 g8g7 e7g7 h7h6'), line(-11, 'a7a6 b6c7 g8f8 h3h4 b7b5 f4f5 b5b4 g4g5'), 'w'), '');
});

test('the story on the face is his first move and how it ends: both can be read on the board shown', () => {
  const story = ['Here is what happens:', 'He plays Nc6.', 'You play Nd2.', 'Then Kf8.', 'You play Nxb3.', 'cxb3 takes your knight.', 'In the end he wins a knight for a pawn.'];
  assert.deepEqual(coachFace({ one: story, best: 'f4' })[0], ['He plays Nc6.', 'In the end he wins a knight for a pawn.']);
});

test('the story does not count a piece I can still take back', () => {
  // 5...e5 Qxe5+ Be6 ... Bxe6, and the stored line castles instead of ...fxe6
  const n = narrate('rnbqkb1r/ppp2ppp/8/4p3/8/2Q5/PPPP1PPP/R1B1KBNR w KQkq - 0 6', 'c3e5 c8e6 f1c4 b8c6 e5e4 f8c5 c4e6 e8g8'.split(' '), 'b');
  assert.equal(n.lines[n.lines.length - 1], 'In the end he wins a pawn.');
});

test('a pawn is not what a move "allows" when the evaluation falls by far more', () => {
  assert.equal(allowsLine('rnbqkb1r/ppp2ppp/4Pn2/8/2B5/8/PPPP1PPP/RNBQK1NR b KQkq - 0 4', 'c8d7',
    line(165, 'c8e6 c4e6 f7e6 g1f3 b8c6 d2d4 e6e5 f3e5'), line(847, 'e6f7 e8e7 g1f3 d7g4 d1e2 e7d7 f3e5 d7c8'), 'b'), '');
});

// the review's lines for one move, from the two stored searches
const told = (fen, uci, me, best, reply) => {
  const now = after(fen, uci), san = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san;
  const mini = { startFen: fen, color: me, san: [san], uci: [uci], clk: [], tc: '0', ev: [{ b: best.pv[0], l: [best] }, { b: reply.pv[0], l: [reply] }] };
  const e = classifyGame(mini).events[0];
  assert.ok(e, 'the move is counted');
  return explain(mini, e).lines.map(l => [].concat(l).join(' '));
};

test('his answer is still told where nothing else says what is wrong', () => {
  // 8...h6 d5 hits the knight (d5 comes after the best move too, but then the knight has a square)
  const h6 = told('r1bqkb1r/p1p2ppp/1pn1pn2/8/2PP4/2N2N2/PP2BPPP/R1BQ1RK1 b kq - 1 8', 'h7h6', 'b',
    line(122, 'f8d6 d4d5 c6e7 d5e6 c8e6 c3b5 e8g8 b5d6'), line(290, 'd4d5 c6e7 d5e6 c8e6 f3d4 d8d7 c1f4 e7f5'));
  assert.ok(h6.includes('He answers d5, attacking your knight on c6.'), h6.join(' | '));
  // 10.Qa4 Nxd4 is taken back, and it attacks the bishop
  const qa4 = told('3rkbnr/pp1b1ppp/2n1p3/1B6/3N4/2P1B3/PP3PqP/RN1QKR2 w Qk - 2 10', 'd1a4', 'w',
    line(-119, 'd4f3 c6e5 b5d7 d8d7 b1d2 e5d3 e1e2 g2g4'), line(-292, 'c6d4 c3d4 g8f6 b1c3 f8e7 d4d5 e8g8 b5d7'));
  assert.ok(qa4.includes('He answers Nxd4, attacking your bishop on b5.'), qa4.join(' | '));
  // 20...e5 dxe5 is taken back, and it attacks the queen
  assert.equal(_answerLine(after('2r2rk1/p1b3p1/1p1qpp1p/8/3P4/2P1BQPP/PP3P2/4RRK1 b - - 1 20', 'e6e5'), 'd4e5', 'b', 'd4e5 f6e5 f3g4 d6f6'.split(' ')),
    'He answers dxe5, attacking your queen on d6.');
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

test('a recapture the line puts off for a bigger one is still counted as the line counts it', () => {
  // 24.Bxg7: after Bxf5 the line takes a piece elsewhere before anything comes back to f5
  const n = narrate('1kbr1qr1/2p3B1/p5R1/1p1pnB2/3P4/N1P5/PPQ4P/6RK b - - 0 24', 'g8g7 g6g7 c8f5 d4e5 f5c2 a3c2 f8f3 g7g2'.split(' '), 'w', 16, 'p');
  assert.match(n.lines[n.lines.length - 1], /^In the end you get only .* for your queen\.$/);
});

test('"take it with this one, not with that one" where you did take the loose man', async () => {
  const { namesCause } = await import('../js/explain.js');
  // 11.Bxd4 Bxd4: the bishop on d4 was there to take with the pawn
  const g = { startFen: 'r2q1rk1/pppb1ppp/5n2/2bPp3/3nP3/P1NQB3/1P3PPP/R3KBNR w KQ - 5 11', color: 'b', san: ['Bxd4', 'Bxd4'], uci: ['e3d4', 'c5d4'], clk: [], tc: '0',
    ev: [{ b: 'e3d4', l: [line(-130, 'e3d4 e5d4')] }, { b: 'e5d4', l: [line(-429, 'e5d4 c3e2 f8e8 e2g3 c7c6 b2b4')] }, { b: 'g1f3', l: [line(-134, 'g1f3 d4c3 b2c3 c7c6 f3e5 c6d5 e5d7 d8d7')] }] };
  const e = classifyGame(g).events.find(x => x.ply === 1);
  assert.ok(e, 'the move is counted');
  const l = explain(g, e).lines.map(x => [].concat(x).join(' ')), s = 'Take the bishop on d4 with exd4, not with Bxd4.';
  assert.ok(l.includes(s), l.join(' | '));
  assert.ok(namesCause(s));
  assert.ok(HE[mask(s).t], `no Hebrew for: ${mask(s).t}`);
});

test('"he could already play it" stays where the man he hits is worth more than his: the guard you took away changes nothing', async () => {
  const { cause } = await import('../js/cause.js');
  // 22.Be4 Nc3: the queen was his target before the move too
  const r = cause({ fenBefore: 'r3k3/3qbp2/3p1pp1/1p1r4/nP3B2/3B1P2/P3Q1PP/R3R1K1 w q - 0 22', uci: 'd3e4', me: 'w',
    mine: line(287, 'a1c1 f6f5 a2a3 a8a7 f4g5 d5e5 d3b5 e5b5'), reply: line(174, 'a4c3 e4d5 c3e2 e1e2 d7a7 f4e3 a7a6 a1e1') });
  assert.equal(r && r.kind, 'already');
});
