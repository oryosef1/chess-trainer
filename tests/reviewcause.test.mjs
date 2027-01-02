// The face of the coach on a bad move says what the move allows when its sentence names no cause, and no reason is said that the board does
// not bear out (release audit, 2027-01-01). Positions and lines from the built-in seed games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allowsLine, coachFace, namesCause, _answerLine } = await import('../js/explain.js');
const { setUpClaim } = await import('../js/core.js');
const { betterFact, afterBestToo } = await import('../js/facts.js');
const { cause } = await import('../js/cause.js');
const { HE } = await import('../js/i18n-he.js');
await import('../js/i18n-he-facts.js');
const { mask } = await import('../js/i18n.js');
const { Chess } = await import('../lib/chess.js');

const line = (v, pv) => ({ t: 'c', v, pv: pv.split(' ') });
const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); };

const PAWN = { fen: '2r1r3/5k2/p3pbp1/1p1n1p1p/2qP1P2/P1P2R1P/1PB3PK/2B1QR2 b - - 3 29', uci: 'b5b4',
  best: line(124, 'f6e7 e1d1 e7d6 c2b3 c4c7 f3f2 h5h4 h2g1'), reply: line(358, 'a3b4 c4c7 h2h1 a6a5 b4a5 c7a5 e1e2 c8a8') };
const QUEEN = { fen: '2rq1rk1/pp1bppbp/2np1np1/8/2BNP3/2N1B2P/PPPQ1PP1/R4RK1 w - - 7 11', uci: 'f2f4',
  best: line(11, 'd4f3 a7a6 a1d1 b7b5 c4d3 d8a5 a2a3 d7e6'), reply: line(-532, 'c6d4 d2d4 f6g4 d4g7 g8g7 h3g4 c8c4 g4g5') };

test('what a bad move allows is one sentence the stored line proves, in English and Hebrew', () => {
  const pawn = allowsLine(PAWN.fen, PAWN.uci, PAWN.best, PAWN.reply, 'b');
  assert.equal(pawn, 'b4 allows axb4, and he wins a pawn.');
  // (an answer that wins nothing at once says nothing: the stored line may win it later only because I play badly in it)
  assert.equal(allowsLine(QUEEN.fen, QUEEN.uci, QUEEN.best, QUEEN.reply, 'w'), '');
  for (const s of [pawn]) assert.ok(HE[mask(s).t], `no Hebrew for: ${mask(s).t}`);
});

test('nothing is "allowed" when the best move loses the same, or the evaluation does not agree', () => {
  // the same loss along the best line (here: the move itself first, so the line is the same)
  assert.equal(allowsLine(PAWN.fen, PAWN.uci, line(124, 'c4d3 c2d3'), line(358, 'f3d3 c8c7'), 'b'), '');
  assert.equal(allowsLine(PAWN.fen, PAWN.uci, line(340, PAWN.best.pv.join(' ')), PAWN.reply, 'b'), '');
});

test('the face of the coach: the cause where the sentence names none, and the better move never while it is a question', () => {
  const verdict = 'You were winning. After b4 you are about equal.', allows = 'b4 allows axb4, and he wins a pawn.', told = 'Best was Be7.';
  assert.deepEqual(coachFace({ one: verdict, told, best: 'Be7', allows }), [allows, told]);
  assert.deepEqual(coachFace({ one: told, best: 'Be7', allows, secret: true }), [allows, '']);
  assert.deepEqual(coachFace({ one: 'Better was Be7: it attacks his queen.', best: 'Be7', allows, secret: true }), [allows, '']);
  // a sentence that says what is wrong stays; without anything proved, as before
  assert.deepEqual(coachFace({ one: 'After b4, your knight on d5 can be taken.', told, allows }), ['After b4, your knight on d5 can be taken.', told]);
  assert.deepEqual(coachFace({ one: verdict, told }), [verdict, told]);
  assert.ok(!namesCause('Better was Bf6: it attacks his pawn on b2.'), 'what the other move does is not what is wrong');
  assert.ok(namesCause('A threat was on the board: Rxf4. Your move did not stop it.'));
});

test('"his last move set this up" only where the reply did not work without it', () => {
  const g = { uci: [], ev: [] };
  // 14...Bxe2: before Qd3 the queen on c2 took back on e2 all the same
  const before = '2r2rk1/pp2ppbp/1qn3p1/8/3PBPb1/2P5/PPQ1N1PP/R1B2RK1 w - - 1 14', now = '2r2rk1/pp2ppbp/1qn3p1/8/3PBPb1/2PQ4/PP2N1PP/R1B2RK1 b - - 2 14';
  g.uci = ['c2d3', 'g4e2'];
  assert.equal(setUpClaim(g, [before, now, after(now, 'g4e2')], 1, 'd3e2'), false);
  // 13...f6: Nxd7 needs the knight that had just gone to e5
  const b2 = '1rbqk2r/p2n1ppp/2B5/2b1p3/4P3/2P2N2/P4PPP/R1BQK2R w KQk - 1 13', n2 = '1rbqk2r/p2n1ppp/2B5/2b1N3/4P3/2P5/P4PPP/R1BQK2R b KQk - 0 13';
  g.uci = ['f3e5', 'f7f6'];
  assert.equal(setUpClaim(g, [b2, n2, after(n2, 'f7f6')], 1, 'e5d7'), true);
});

test('"he could already play it" is not said when your move is what let him', () => {
  // 23...Qb3: before it the queen on b6 covered b5
  const r = cause({ fenBefore: '2r1r1k1/pp4b1/1q2p1p1/3n1p1p/3P1P2/P1PB1R2/1P2Q1PP/2B2R1K b - - 5 23', uci: 'b6b3', me: 'b',
    mine: line(118, 'a7a6 h2h3 b6c6 c1e3 b7b5 e3g1 g8f7 d3c2'), reply: line(367, 'd3b5 d5f6 b5e8 c8e8 c3c4 b3a2 c1e3 e8c8') });
  assert.notEqual(r && r.kind, 'already');
});

test('a piece is "kept" or "moved away" only when his line takes it', () => {
  // 28.b4: nobody takes the a2 pawn in his line
  const fen = '4rn1k/pp6/2p1qppp/8/3P1P2/2PQP1R1/PPBK4/8 w - - 0 28';
  assert.doesNotMatch(betterFact(fen, 'c2b3', 'b2b4', 'f6f5 c2b3 e6f6 d3c4 f8d7 a2a4'.split(' ')), /a2|safe|defended/);
  // 12.Qf3: the bishop on b5 is defended, his queen is not why Be2 is better
  const f2 = 'r1b1k1nr/pp1p1ppp/1q1b4/1B6/PP1pP3/2P5/3P1PPP/R1BQ1RK1 w kq - 2 12';
  assert.doesNotMatch(betterFact(f2, 'b5e2', 'd1f3', 'g8e7 c1b2 e8g8 c3d4 d6b4 d4d5'.split(' ')), /away from/);
});

test('an answer that takes a piece for good says so', () => {
  // 49...Ke6 Rxe5+ takes the rook; 14.Nd6+ Bxd6 takes the knight
  const rook = after('8/3k1p2/8/4rRKP/8/7P/8/8 b - - 6 49', 'd7e6');
  assert.equal(_answerLine(rook, 'f5e5', 'b', ['f5e5', 'e6d6', 'h5h6', 'd6e5']), 'He answers Rxe5+, taking your rook on e5 with check.');
  const knight = after('r3kbnr/p4ppp/1pp5/2pqPN2/8/5Q2/PPP2PPP/R1B2RK1 w kq - 2 14', 'f5d6');
  // (a piece I take back at once is no loss: what it then attacks is the answer)
  assert.doesNotMatch(_answerLine(knight, 'f8d6', 'w', 'f8d6 e5d6 d5f3 f1e1'.split(' ')), /taking your/);
});

test('his piece is not "left loose" when your move is the one that took there', async () => {
  const { explain } = await import('../js/explain.js');
  const { classifyGame } = await import('../js/core.js');
  // 11.Bxd4 Bxd4: the bishop was taken, with another piece than the best move's pawn
  const start = 'r2q1rk1/pppb1ppp/5n2/2bPp3/3nP3/P1NQB3/1P3PPP/R3KBNR w KQ - 5 11';
  const mini = { startFen: start, color: 'b', san: ['Bxd4', 'Bxd4'], uci: ['e3d4', 'c5d4'], clk: [], tc: '0',
    ev: [{ b: 'e3d4', l: [line(-130, 'e3d4 e5d4')] }, { b: 'e5d4', l: [line(-429, 'e5d4 c3e2 f8e8 e2g3 c7c6 b2b4')] }, { b: 'g1f3', l: [line(-134, 'g1f3 d4c3 b2c3 c7c6 f3e5 c6d5 e5d7 d8d7')] }] };
  const e = classifyGame(mini).events.find(x => x.ply === 1);
  assert.ok(e, 'the move is counted');
  assert.ok(!explain(mini, e).lines.some(l => [].concat(l).some(t => /left the \w+ on d4 loose/.test(t))));
});

test('an answer the better line gets too is not what the move gave him', () => {
  // 33...Rd8 "He answers g3, attacking your knight": the best line 33...Rd1 has the same g3
  const fen = '4r1k1/2R2pp1/7p/3Pp3/4Pn2/5P2/1R3KPP/r4B2 b - - 2 33';
  assert.equal(afterBestToo(fen, ['a1d1', 'g2g3'], 'g2g3', 'b')?.piece, 'n');
  assert.equal(afterBestToo(fen, ['a1d1', 'h2h4'], 'g2g3', 'b'), null);
});
