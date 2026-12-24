// The analysis board's coach and threat line (js/anacoach.js): mate goes before every other description, a threat that does not matter is not
// shown, a capture is worth what it really wins, the other side's move is never told as yours. Positions are made up; the engine lines are given.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { moveWords, threatWords } from '../js/anacoach.js';

const START = new Chess().fen();
const fenAfter = (sans, start = START) => { const c = new Chess(start); for (const m of sans) c.move(m); return c.fen(); };
const cp = (v, ...pv) => ({ b: pv[0], l: [{ t: 'c', v, pv }] });
const mate = (v, ...pv) => ({ b: pv[0], l: [{ t: 'm', v, pv }] });
// a move as the analysis board hands it over
function words(fenBefore, san, before, after, { label = 'blunder', loss = 50, wb = 50, wa = 0, mine = true, top = false } = {}) {
  const c = new Chess(fenBefore), m = c.move(san);
  return moveWords({ fenBefore, fenAfter: c.fen(), uci: m.lan, san: m.san, before, after, label, loss, wb, wa, best: before.l[0].pv[0], mine, top }).lines.flat();
}

// 1.e4 e5 2.Bc4 Nc6 3.Qh5: Black to move, Qxf7 is threatened
const SCHOLAR = fenAfter(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5']);

test('a move that allows mate in 1 says so, first, with the move; never "lets him attack your king"', () => {
  const l = words(SCHOLAR, 'Nf6', cp(20, 'g7g6', 'h5f3'), mate(1, 'h5f7'));
  assert.deepEqual(l, ['Nf6 allows checkmate: Qxf7#.', 'Best was g6.']);
  // the board proves a mate in one without the engine saying it, and whatever the label
  assert.equal(words(SCHOLAR, 'Nf6', cp(20, 'g7g6'), cp(0, 'h5f3'), { label: 'good', loss: 1 })[0], 'Nf6 allows checkmate: Qxf7#.');
});

test('no threat line while the side to move mates', () => {
  const after = fenAfter(['Nf6'], SCHOLAR);
  // with the turn passed back Black "threatens Nxh5", but White mates first
  assert.equal(threatWords({ fenAfter: after, mover: 'b', after: mate(1, 'h5f7'), line: { t: 'c', v: -900, pv: ['f6h5'] } }), '');
  assert.equal(threatWords({ fenAfter: after, mover: 'b', after: mate(3, 'c4f7'), line: { t: 'c', v: -900, pv: ['f6h5'] } }), '');
});

test('a longer forced mate is named with its length and its first move', () => {
  const fen = '8/7k/8/8/8/8/R7/1R4K1 b - - 0 1';
  assert.deepEqual(words(fen, 'Kh8', cp(900, 'h7h6'), mate(2, 'a2a7', 'h8g8', 'b1b8')), ['Kh8 allows mate in 2: Ra7 starts it.', 'Best was Kh6.']);
  // already mated before the move: nothing was "allowed"
  assert.ok(!words(fen, 'Kh8', mate(3, 'h7h6'), mate(2, 'a2a7')).some(x => /allows/.test(x)));
});

test('a missed mate is said first, never "just as good"', () => {
  const fen = fenAfter(['Nf6'], SCHOLAR);
  assert.deepEqual(words(fen, 'd3', mate(1, 'h5f7'), cp(-500, 'f6h5'), { label: 'good', loss: 1, wb: 100 }), ['d3 misses checkmate: Qxf7#.']);
  assert.deepEqual(words(fen, 'd3', mate(3, 'c4f7', 'e8f7', 'h5f5'), cp(300, 'f6h5'), { label: 'excellent', loss: 1 }), ['d3 misses a forced mate in 3.', 'Best was Bxf7+.']);
  // another mate that is still forced is not a miss
  assert.ok(!words(fen, 'd3', mate(1, 'h5f7'), mate(4, 'a7a6'), { label: 'excellent', loss: 0 }).some(x => /misses/.test(x)));
});

test('no threat line when the side to move wins far more at once', () => {
  // White takes the queen now (exd5); Black "threatens" the pawn
  const fen = '4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1';
  assert.equal(threatWords({ fenAfter: fen, mover: 'b', after: cp(800, 'e4d5'), line: { t: 'c', v: -900, pv: ['d5e4'] } }), '');
});

test('a threat that wins nothing on the board is not one', () => {
  // Nxd5 would be taken back by the e4 pawn: an even trade
  const trade = '4k3/8/8/3N4/4P3/2n5/8/4K3 w - - 0 1';
  assert.equal(threatWords({ fenAfter: trade, mover: 'b', after: cp(100, 'e1f1'), line: { t: 'c', v: -100, pv: ['c3d5'] } }), '');
  // a quiet move whose line takes nothing
  assert.equal(threatWords({ fenAfter: '4k3/8/8/8/1b6/2N5/8/6K1 w - - 0 1', mover: 'b', after: cp(300, 'g1f1'), line: { t: 'c', v: -100, pv: ['b4a5', 'g1f1'] } }), '');
});

test('a real threat stays, and a capture is worth what it wins', () => {
  const t = (fen, after, line) => threatWords({ fenAfter: fen, mover: 'b', after, line });
  assert.equal(t('4k3/8/8/8/1b6/2N5/8/6K1 w - - 0 1', cp(0, 'g1f1'), { t: 'c', v: -300, pv: ['b4c3'] }), 'Threat: Black now threatens Bxc3, winning the knight on c3.');
  // a rook for a knight wins material, not "the rook"
  assert.equal(t('6k1/8/4n3/8/3R4/2P5/8/6K1 w - - 0 1', cp(200, 'g1f1'), { t: 'c', v: -200, pv: ['e6d4', 'c3d4'] }), 'Threat: Black now threatens Nxd4, winning material.');
  assert.equal(t('6k1/5ppp/8/8/8/8/r4PPP/6K1 w - - 0 1', cp(200, 'h2h3'), { t: 'm', v: -1, pv: ['a2a1'] }), 'Threat: Black now threatens Ra1#.');
});

test('a quiet move is a threat only when the move after it takes something', () => {
  // the knight can come to c3 and hit the queen
  const fen = '4k3/8/8/3q4/8/8/4N3/4K3 b - - 0 1', black = cp(-500, 'd5d8');
  assert.equal(threatWords({ fenAfter: fen, mover: 'w', after: black, line: { t: 'c', v: 0, pv: ['e2c3', 'e8e7', 'c3d5', 'e7d6'] } }), 'Threat: White now threatens Nc3.');
  // Ng3 attacks nothing that matters: the line only takes the queen because Black steps in the way later
  assert.equal(threatWords({ fenAfter: fen, mover: 'w', after: black, line: { t: 'c', v: 0, pv: ['e2g3', 'd5f5', 'g3f5', 'e8e7'] } }), '');
});

test('of a swap, the moves and how it ends are kept, not its first half', () => {
  const fen = 'r1bqk1nr/ppp2pp1/1bnp3p/8/2BPP3/5N2/PP3PPP/RNBQ1RK1 w kq - 1 8';
  const l = words(fen, 'Bxh6', cp(101, 'h2h3', 'g8e7', 'b1c3', 'e8g8'), cp(-617, 'g8h6', 'a2a4', 'a7a5', 'h2h3'), { loss: 60, wb: 59, wa: 9 });
  assert.deepEqual(l, ['Best was h3.', 'The swap: Bxh6 gxh6.', 'You end 2 points down.']);
});

test('a pawn won straight back after a check is not told as lost', () => {
  // 1.e4 c6 2.d4 c5 3.dxc5 Qa5+ 4.Nc3 e6 5.Bd2 Bxc5
  const l = words(fenAfter(['e4', 'c6', 'd4']), 'c5', cp(31, 'd7d5', 'e4e5', 'c8f5', 'g2g4', 'f5d7', 'c2c4'),
    cp(162, 'd4c5', 'd8a5', 'b1c3', 'e7e6', 'c1d2', 'f8c5'), { label: 'mistake', loss: 12, wb: 47, wa: 35 });
  assert.ok(l.length && !l.some(x => /wins a pawn|takes your pawn/.test(x)), l.join(' / '));
});

test('the move of the other side is not told as yours', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'; // Black is not his side here
  const l = words(fen, 'Qe7', cp(20, 'g7g6'), cp(400, 'h5e5'), { mine: false, loss: 30, wa: 20 });
  assert.equal(l[0], 'Best was g6.');
  assert.ok(l.slice(1).every(x => /^(Your best answer was|His last move)/.test(x)), l.join(' '));
});

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
test('Hebrew for every new sentence, with the same placeholders', async () => {
  const { HE } = await import('../js/i18n-he.js'), { mask } = await import('../js/i18n.js');
  const ph = s => (s.match(/⟦\d+⟧/g) || []).sort().join();
  for (const s of ['Nf6 allows checkmate: Qxf7#.', 'Kh8 allows mate in 2: Ra7 starts it.', 'Re8 allows a back-rank mate: Ra1#.', 'd3 misses checkmate: Qxf7#.',
    'd3 misses a forced mate in 3.', 'Threat: White now threatens Nxd4, winning material.', 'Threat: Black now threatens Nxd4, winning material.']) {
    const { t } = mask(s);
    assert.ok(HE[t], `no Hebrew for: ${t}`); assert.equal(ph(HE[t]), ph(t), t); assert.match(HE[t], /[א-ת]/);
  }
});

test('a far mate never hides a piece left to be taken, and is not held against a good move', () => {
  const at = (fenBefore, uci, best, reply, label) => { // (searches given: a rook ending won by mate in 7 or in 12)
    const c = new Chess(fenBefore), san = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) }).san;
    return moveWords({ fenBefore, fenAfter: c.fen(), uci, san, before: { b: best.pv[0], l: [best] }, after: { b: reply.pv[0], l: [reply] }, label, loss: label === 'blunder' ? 40 : 1, wb: 100, wa: label === 'blunder' ? 60 : 99, best: best.pv[0] }).lines.flat().join(' ');
  };
  const hung = at('8/8/p3k2p/P3p1pP/1p2Pp2/1Pp2P2/2R4r/4K3 b - - 11 52', 'e6d7', { t: 'm', v: -7, pv: ['h2c2'] }, { t: 'c', v: 300, pv: ['c2h2'] }, 'blunder');
  assert.match(hung, /your rook on h2 can be taken/); assert.doesNotMatch(hung, /forced mate/);
  const fine = at('8/8/p4k1p/P3p1pP/1p2Pp2/1Pp2P1K/3r4/2R5 b - - 3 48', 'd2d3', { t: 'm', v: -12, pv: ['c3c2'] }, { t: 'c', v: -900, pv: ['h3g2'] }, 'excellent');
  assert.doesNotMatch(fine, /mate/);
  const near = at('8/8/p4k1p/P3p1pP/1p2Pp2/1Pp2P1K/3r4/2R5 b - - 3 48', 'd2d3', { t: 'm', v: -3, pv: ['c3c2'] }, { t: 'c', v: -900, pv: ['h3g2'] }, 'excellent');
  assert.match(near, /misses a forced mate in 3/);
});
