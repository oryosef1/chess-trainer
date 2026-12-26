// The one sentence that says why a move is bad: each class of claim that was found false or empty on real games (tools/check_reasons.mjs),
// on made-up positions. js/facts.js, and the material claims of js/explain.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { threatLine, betterFact, missedFact, threatStands, punSay, punFacts, extendLine, winLine, winsSurely, shapeLine, trapped, pinnedAlready } = await import('../js/facts.js');
const { T: CT } = await import('../js/convtext.js');
const { HE } = await import('../js/i18n-he.js'); // the whole dictionary: a trade named by piece has its Hebrew in another file
const { Chess } = await import('../lib/chess.js');
const { _answerLine, narrate, whyNotText, wrongWhy, explainBetter, laterSteps, endgameWhy } = await import('../js/explain.js');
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
  assert.equal(betterFact(danger, 'e4c3', 'e4g3'), 'Nc3 attacks his pawn on d5.'); // both get away: that is not said, what only c3 does is
  assert.equal(betterFact(danger, 'e4c3', 'e4f6'), ''); // Nf6+ gets away and hits d5 too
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

const ucis = (fen, sans) => { const c = new Chess(fen); return sans.split(' ').map(x => { const m = c.move(x); return m.from + m.to; }); };
const conv = s => assert.ok(HE[mask(s).t], `no Hebrew for: ${mask(s).t}`);
// his rook came to h5 and hits the bishop on g5; the bishop steps back and the knight on g4 is left to the f3 pawn
const PUN = 'r3k3/pp3pp1/2p1p1n1/3pP1Br/3P2n1/2N2P2/PPP3P1/R4RK1 w q - 1 17';
const PUN_SIX = 'Bd2 Nh6 g4 Rh3 Kg2 Rh4', PUN_END = 'Bg5 Nxg4 Bxh4 Ne3+ Kh3 Nxc2';

test('punish: a move that saves a piece and leaves his attacked is not "quiet", and its line runs until the win is on the board', () => {
  const pv = ucis(PUN, `${PUN_SIX} ${PUN_END}`);
  const W = punSay(CT, PUN, { loose: null, label: 'quiet' }, pv, null);
  assert.equal(W.lead, 'Bd2 moves your bishop out of danger, and his knight on g4 is still attacked.');
  assert.deepEqual(W.rows, ['The punishment: Bd2.', W.lead, `The line ${PUN_SIX} ${PUN_END} wins a rook for two pawns.`]);
  assert.equal(W.pv.length, 12);
  for (const s of W.rows) conv(s);
});

test('punish: nothing is claimed that the shown line does not reach', () => {
  const W = punSay(CT, PUN, { loose: null, label: 'quiet' }, ucis(PUN, PUN_SIX), null);
  assert.doesNotMatch(W.rows.join(' '), /wins|quiet/);
  assert.equal(W.pv.length, 6);
});

test('punish: a short line is searched on from its end, up to twelve moves', async () => {
  const seen = [], more = async fen => { seen.push(fen); const c = new Chess(PUN); for (const x of PUN_SIX.split(' ')) c.move(x); assert.equal(fen, c.fen()); return { l: [{ pv: ucis(fen, `${PUN_END} Rad1 Ne3`) }] }; };
  const long = await extendLine(PUN, ucis(PUN, PUN_SIX), more);
  assert.equal(long.length, 12);
  assert.equal(seen.length, 1);
  assert.deepEqual(await extendLine(PUN, ucis(PUN, PUN_SIX), async () => { throw new Error('busy'); }), ucis(PUN, PUN_SIX));
});

test('punish: "quiet" is said only of a move with no threat and no win, and a check does not make a piece safe', () => {
  const fen = '4k3/8/8/8/8/8/P7/4K3 w - - 0 1';
  const W = punSay(CT, fen, { loose: null, label: 'quiet' }, ucis(fen, 'a3 Kd7'), null);
  assert.deepEqual(W.rows, ['The punishment: a3.', CT.isQuiet()]);
  for (const s of [...W.rows, CT.isCapture(), CT.isCheck()]) conv(s);
  // white's knight on a4 hangs to the rook; a check elsewhere does not save it
  assert.equal(punFacts('4k3/8/8/8/N6r/8/8/1Q2K3 w - - 0 1', 'b1g6').saved, null);
});

test('punish: a mate in one is named by its move and said to be a check', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  const W = punSay(CT, fen, { loose: null }, ['d1d8'], null);
  assert.deepEqual(W.rows, ['The punishment: Rd8#.', CT.isCheck(), 'The line Rd8# ends in checkmate.']);
  for (const s of W.rows) conv(s);
});

test('punish: a win is claimed only when it stands on the board at the end of the shown line, and a pawn about to queen is not quiet', () => {
  // the rook falls only after the line: nothing is shown as won yet
  const later = winLine('6k1/5ppp/8/3r4/8/8/5PPP/3Q2K1 w - - 0 1', ['g1f1']);
  assert.equal(later.words, '');
  const now = winLine('6k1/5ppp/8/3r4/8/8/5PPP/3Q2K1 w - - 0 1', ['d1d5']);
  assert.deepEqual([now.words, now.pv], ['a rook', ['d1d5']]);
  const push = punSay(CT, '7k/8/8/8/8/1p6/6K1/8 b - - 0 1', { loose: null }, ['b3b2'], null);
  assert.ok(!push.rows.includes(CT.isQuiet()), push.rows.join(' '));
});

// the wrong-move sentence, as the screens ask for it: my move, his answer searched after it, and the best move of the position before
const wrong = (before, uci, replyPv, bestPv, v = -300, bestV = 30) => {
  const c = new Chess(before), me = c.turn(), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) }), w = me === 'w' ? 1 : -1;
  return wrongWhy({ before, after: c.fen(), uci, me, san: m.san, reply: { t: 'c', v: w * v, pv: replyPv }, mine: { b: bestPv[0], l: [{ t: 'c', v: w * bestV, pv: bestPv }] } });
};

test('winning material is proved on the board against every answer', () => {
  assert.equal(winsSurely('r3k3/8/8/1N6/8/8/8/4K3 w q - 0 1', 'b5c7', 4), true);    // the knight forks king and rook
  assert.equal(winsSurely('4k3/8/8/3n4/8/2P5/8/4K3 b - - 0 1', 'd5c3', 1), true);   // the pawn is not defended
  assert.equal(winsSurely('4k3/8/8/3n4/8/2P5/1P6/4K3 b - - 0 1', 'd5c3', 1), false); // it is: the knight is lost for it
});

test('a grab is not "won" when a quiet answer takes it back, or a check comes before the recapture', () => {
  // Qxd5: ...Rd8 pins the queen to the king, and it goes for the rook
  assert.equal(winsSurely('r7/4k3/8/3p4/8/8/3Q4/3K4 w - - 0 1', 'd2d5', 1), false);
  // Qxe4: ...Re7 hits the queen, and the knight on e1 cannot be held
  assert.equal(winsSurely('5k2/p2r1pp1/8/q6p/P3p3/7P/2Q2PP1/3rNRK1 w - - 1 32', 'c2e4', 1), false);
  // ...Ne2+ and ...Nxc3 look like the queen for two knights, but Ne7+ comes before Kxc3 and picks up more
  assert.equal(winsSurely('2kr1q1r/1pp2p2/p1Np1P1p/5P2/5n2/P1Q4P/BPP2P2/2KR3R b - - 0 23', 'f4e2', 9), false);
  // a quiet answer that threatens nothing leaves the pawn won
  assert.equal(winsSurely('4k3/8/8/3p4/8/8/3Q4/3K4 w - - 0 1', 'd2d5', 1), true);
  // out of nodes is "not sure"
  assert.equal(winsSurely('4k3/8/8/3n4/8/2P5/8/4K3 b - - 0 1', 'd5c3', 1, null, 1, 1), false);
});

test('a pawn is not "won" because the searched line happens not to take back', () => {
  assert.doesNotMatch(wrong('4k3/8/8/3n4/8/2P5/1P4P1/4K3 w - - 0 1', 'g2g3', ['d5c3', 'e1f1', 'e8e7', 'f1e1'], ['e1d2']), /wins|lose/);
  assert.match(wrong('4k3/8/8/3n4/8/2P5/6P1/4K3 w - - 0 1', 'g2g3', ['d5c3', 'e1f2', 'e8e7'], ['c3c4']), /He answers Nxc3 and wins a pawn\./);
});

test('an even trade is named only when he takes back on the same square', () => {
  assert.doesNotMatch(wrong('7k/8/2n5/1B2p3/5N2/8/8/4K3 w - - 0 1', 'b5c6', ['e5f4', 'e1e2', 'h8g7'], ['f4d5'], -20, 90), /even trade/);
});

test('a pin and a pawn one step from queening are said, with their Hebrew', () => {
  const pin = wrong('2b1k3/8/8/8/8/5N2/P7/3QK3 w - - 0 1', 'a2a3', ['c8g4', 'e1f2'], ['d1d4'], -20, 90);
  assert.equal(pin, 'He answers Bg4, pinning your knight on f3 to your queen.');
  assert.equal(shapeLine('2b1k3/8/8/8/8/5N1P/8/3QK3 b - - 0 1', 'c8g4', 'w'), ''); // a bishop I can take pins nothing
  const run = shapeLine('4k3/8/8/8/8/p7/8/5K2 b - - 0 1', 'a3a2', 'w');
  assert.equal(run, 'He answers a2, and his pawn is one step from queening.');
  hasHebrew(pin); hasHebrew(run);
});

test('a trap is said only when no square is safe: proved for the punishment, the reply and the better move, pins to the king named so', () => {
  // ...b6 hits the knight on c5: every square it has is covered, and staying loses it too
  const trap = 'r1b2rk1/1p4pp/p1p1p1n1/2N1bp2/P7/1PPB2P1/1BP2P2/R4RK1 b - - 1 18';
  assert.deepEqual(trapped(trap, 'b7b6'), { piece: 'n', square: 'c5', pinned: false });
  // ...Bg5 pins the queen to the king on d2
  const pin = '6k1/pp2bpp1/4p2p/q3N3/4bQ2/2N5/PPPK1PPP/8 b - - 1 20';
  assert.deepEqual(trapped(pin, 'e7g5'), { piece: 'q', square: 'f4', pinned: true });
  // a pawn hits the knight, and it has squares to go to
  assert.equal(trapped('4k3/8/8/2n5/8/8/1P6/4K3 w - - 0 1', 'b2b4'), null);
  // the bishop was held before h3 and the queen before the king stepped out of check: neither move traps it
  assert.equal(trapped('1R3bk1/2R5/6p1/p7/7p/n7/P1P2PPP/6K1 w - - 0 29', 'h2h3'), null);
  assert.equal(trapped('8/pk1qR3/2p5/1p6/5P1P/1P4P1/P3RP2/3r2K1 w - - 4 35', 'g1g2'), null);
  // ...while d5-d6 only opens the bishop's line to the rook, and that traps it
  assert.equal(trapped('r5k1/1ppb1rp1/p6p/3P1p1q/P1B1pQ2/7P/1PP2PP1/R3R1K1 w - - 0 22', 'd5d6')?.square, 'f7');
  const P = punSay(CT, trap, { loose: null }, ['b7b6'], null);
  assert.ok(P.rows.includes('b6 traps his knight on c5.'), P.rows.join(' '));
  assert.ok(!P.rows.includes(CT.isQuiet()));
  assert.equal(betterFact(pin, 'e7g5'), 'Bg5 pins his queen on f4 to his king.');
  assert.equal(_answerLine(trap, 'b7b6', 'w'), 'He answers b6, trapping your knight on c5.');
  assert.equal(_answerLine(pin, 'e7g5', 'w'), 'He answers Bg5, pinning your queen on f4 to your king.');
  // the knight was pinned before h4: the pawn traps it, it does not pin it
  assert.deepEqual(trapped('r4r1k/ppp3p1/2nb1nq1/2N4p/3p4/PB1P2NP/1PQ2P1K/R1B2R2 b - - 1 19', 'h5h4'), { piece: 'n', square: 'g3', pinned: false });
  for (const s of ['He answers b6, trapping your knight on c5.', 'He answers Bg5, pinning your queen on f4 to your king.', 'After Nc5, b6 traps your knight on c5.', 'After Qf4, Bg5 pins your queen on f4 to your king.', 'b6 traps his knight on c5.', 'Bg5 pins his queen on f4 to his king.', 'Nc5? He answers b6, trapping your knight on c5.', 'Qf4? He answers Bg5, pinning your queen on f4 to your king.']) hasHebrew(s);
});

test('a better move with nothing to take, check or fork still says what it does on the board, and only when the move made does not', () => {
  const cases = [
    // the knight goes to c3 and guards the e4 pawn his knight hits
    ['4k3/8/5n2/8/4P3/3P4/N7/4K3 w - - 0 30', 'a2c3', 'e1d2', 'Nc3 adds a defender to your pawn on e4.'],
    // the move made took the guard away from e4; this one leaves it there
    ['4k3/8/5n2/8/4P3/2N5/8/4K3 w - - 0 30', 'e1d2', 'c3a2', 'Kd2 keeps your pawn on e4 defended.'],
    // a level trade on offer, not wanted: the knight leaves
    ['4k3/8/4n3/8/3N4/2P5/8/4K3 w - - 0 30', 'd4f3', 'e1d2', 'Nf3 moves your knight away from his knight.'],
    ['3rk3/8/8/8/8/8/5PPP/6K1 w - - 0 30', 'h2h3', 'g1h1', 'h3 gives your king an escape square.'],
    ['4k3/3p4/8/8/8/8/P7/R3K2R w - - 0 30', 'a1d1', 'e1f2', 'Rd1 puts your rook on a half-open file.'],
    ['4k3/8/8/8/8/8/6K1/R2B3R w - - 0 30', 'd1e2', 'a1b1', 'Be2 connects your rooks.'],
  ];
  for (const [fen, best, played, want] of cases) { assert.equal(betterFact(fen, best, played), want); hasHebrew(want); }
  // the move made guards e4 as well: that is not why the other one is better
  assert.notEqual(betterFact('4k3/8/5n2/8/4P3/3P4/N7/4K3 w - - 0 30', 'a2c3', 'e1e2'), '');
  assert.equal(betterFact('3rk3/8/8/8/8/8/5PPP/6K1 w - - 0 30', 'h2h3', 'g2g3'), '');
  // the rook steps in front of the queen that guarded f3: no defender more than before
  assert.equal(betterFact('3r3k/p4Bp1/5qQp/4r3/1b6/2N2n2/PP3PPP/R4RK1 b - - 0 1', 'e5f5', 'f6h4'), '');
  // a bishop back at home in an endgame is not being "brought out"
  assert.equal(betterFact('5b2/2R2kp1/8/p5PK/P2r4/8/8/8 b - - 0 31', 'f8e7', 'f7g8'), '');
  // an f-pawn is pushed for other things than the king's air
  assert.equal(betterFact('3rk3/8/8/8/8/8/5PPP/6K1 w - - 0 30', 'f2f3', 'g1h1'), '');
});


/* ---------- what was true before the move is not what the move does ---------- */
const better = (fenBefore, best, o = {}) => explainBetter({ fenBefore, best, betterLine: [best], betterEval: { t: 'cp', v: 0, pv: [best] }, me: fenBefore.split(' ')[1],
  afterBadLine: null, punishFirst: null, punishSan: null, ...o }).join(' ');

test('a pin that was there already is not said again: explainBetter and his reply', () => {
  // the g2 pawn is pinned by the rook on g6; the same rook comes one square nearer
  assert.doesNotMatch(better('4r1k1/pp1N2p1/4p1rp/3pR2q/1b1P4/3Q3P/PP3PP1/2R3K1 b - - 0 1', 'g6g5'), /pins/);
  assert.match(better('4k3/8/2n5/8/8/8/4B3/4K3 w - - 0 1', 'e2b5'), /pins his knight on c6 to his king/, 'a new pin is still said');
  // his bishop pins my knight from b4; from a5 it is the same pin
  assert.equal(shapeLine('4k3/8/8/8/1b6/2N5/8/4K3 b - - 0 1', 'b4a5', 'w'), '');
  assert.match(shapeLine('4kb2/8/8/8/8/2N5/8/4K3 b - - 0 1', 'f8b4', 'w'), /pinning your knight on c3 to your king/);
  const at = (fen, front, back, by) => pinnedAlready(new Chess(fen), front, back, by);
  assert.equal(at('4k3/8/4n3/8/8/8/8/4R1K1 w - - 0 1', 'e6', 'e8', 'w'), true);
  assert.equal(at('4k3/4p3/4n3/8/8/8/8/4R1K1 w - - 0 1', 'e6', 'e8', 'w'), false, 'a piece between');
  assert.equal(at('4k3/8/4n3/4P3/8/8/8/4R1K1 w - - 0 1', 'e6', 'e8', 'w'), false, 'the line is blocked');
  assert.equal(at('4k3/8/4n3/8/8/8/8/4B1K1 w - - 0 1', 'e6', 'e8', 'w'), false, 'a bishop does not look along a file');
});

test('a rook that already stood on an open file is not put on one', () => {
  const fen = '6k1/5pp1/7p/8/8/8/5PPP/R5K1 w - - 0 1';
  assert.doesNotMatch(betterFact(fen, 'a1d1'), /open file/);
  assert.match(betterFact('6k1/5pp1/7p/8/8/8/P4PPP/R5K1 w - - 0 1', 'a1d1'), /puts your rook on an open file/, 'from a closed file it is');
});

test('"attacking" and "attacks" only for an attack the move makes', () => {
  // his rook on d8 attacks the knight already; the bishop joining it is not the news
  assert.equal(threatLine('3r1bk1/8/8/8/3N4/8/8/6K1 b - - 0 1', 'f8g7', 'w'), '');
  assert.match(threatLine('5bk1/8/8/8/3N4/8/8/6K1 b - - 0 1', 'f8g7', 'w'), /attacking your knight on d4/);
  // his knight on d5 hangs to my rook already
  assert.doesNotMatch(better('4k3/8/8/3n4/8/8/4B3/3R2K1 w - - 0 1', 'e2f3'), /attacks/);
  assert.match(better('4k3/8/8/3n4/8/8/4B3/6K1 w - - 0 1', 'e2f3'), /attacks his knight on d5/);
  // his queen attacks the rook from h4 and still from g4
  const told = fen => narrate(fen, ['h4g4'], 'w').lines.join(' ');
  assert.doesNotMatch(told('4k3/8/8/8/R6q/8/1K6/8 b - - 0 1'), /attacks your/);
  assert.match(narrate('4k3/7q/8/8/R7/8/1K6/8 b - - 0 1', ['h7h4'], 'w').lines.join(' '), /attacks your rook on a4/);
  // f6 takes the defender's line away; the rook attacked the knight before it too: the pawn does not "attack" it
  assert.deepEqual(punFacts('k6b/8/8/4nP2/8/8/8/4R2K w - - 0 1', 'f5f6').hits.filter(h => h.square === 'e5'), []);
});

test('"now safe" only for a piece that was in danger before; a rook "becomes active" only when it comes over', () => {
  const fen = '4k3/6b1/8/8/8/2N5/1P5P/6K1 w - - 0 1', c = new Chess(fen); c.move('b3');
  const said = better(fen, 'h2h3', { punishFirst: 'g7c3', punishSan: 'Bxc3', fenAfterBad: c.fen() });
  assert.doesNotMatch(said, /now safe/);
  const rooks = 'r5k1/8/8/8/8/8/6PP/R5K1 b - - 0 1', end = (from, to) => endgameWhy(rooks, rooks, [from + to], [], 'w', true).join(' ');
  assert.doesNotMatch(end('a8', 'b8'), /becomes active/);
  assert.match(end('a8', 'a2'), /becomes active/);
});

test('a reason points at the board: "material" is no mate, and a step that only names a move is no reason', async () => {
  const { concrete } = await import('../js/bscreen.js');
  for (const s of ['Then d7.', 'You play Kg8.', 'You take it: Rxd5.', 'You have to move it: Qe2.', 'You must answer the check: Kg8.']) assert.equal(concrete(s), false, s);
  assert.equal(concrete('You win material.'), false);
  for (const s of ['Rxd5 takes your rook.', 'Qxf7 is checkmate.', 'He threatens mate.', 'The square d5 is weak.']) assert.equal(concrete(s), true, s);
});
