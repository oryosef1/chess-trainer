// Brilliant and Great (js/review.js labelMove, LABV 2, 2026-12-18) on hand-made positions: a real sacrifice, a pseudo-sacrifice, an obvious
// recapture, the capture of a hanging piece, a promotion, en passant, a king walk, a short line. The engine's lines are written by hand (White's
// view, centipawns); ev.q is the quick search's move (QUICK_DEPTH), Brilliant's "a glance does not see it" test. Great has no quick search:
// the only move (the next best GREAT_GAP = 20 or more worse) that is not obvious (no check, no capture that wins material, no recapture).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { labelMove, sacrifice, recapture, quickPlies, labelGame, LABV } from '../js/review.js';

const after = (fen, uci) => { const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return c.fen(); };
const line = (v, pv) => ({ t: 'c', v, pv });
// labelMove for `uci` from `fen`: best = [cp, pv] of the engine's first line, second = [cp, pv], reply = [cp, pv] of the position after it
function label(fen, uci, { best, second, reply, q, prevCapTo = null, greatOK = true, prevFens = [] }) {
  const ev = { b: best[1][0], l: [line(best[0], best[1]), ...(second ? [line(second[0], second[1])] : [])], ...(q !== undefined ? { q } : {}) };
  const fenAfter = after(fen, uci), evNext = { b: reply[1][0], l: [line(reply[0], reply[1])] };
  return labelMove({ fen, fenAfter, uci, ev, evNext, ply: 40, greatOK, prevCapTo, prevFens });
}

// the Greek gift: Bxh7+ Kxh7 Ng5+ Kg8 Qh5, a bishop given for a pawn and an attack (White's chances 63% before and after; the next best 52%)
const GREEK = 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/RNBQK2R w KQ - 0 8';
const greek = o => label(GREEK, 'd3h7', { best: [150, ['d3h7', 'g8h7', 'f3g5']], second: [20, ['e1g1']], reply: [150, ['g8h7', 'f3g5', 'h7g8', 'd1h5', 'f8e8', 'h5h7']], ...o });

test('a real sacrifice the quick search does not see is Brilliant', () => {
  assert.equal(LABV, 2);
  assert.equal(greek({ q: 'e1g1' }).label, 'brilliant');
  // the deficits: +1 after Bxh7+ (a pawn taken), then 2 down after Kxh7 and still 2 after Ng5+
  assert.deepEqual(sacrifice(GREEK, after(GREEK, 'd3h7'), line(150, ['g8h7', 'f3g5', 'h7g8'])).deficits, [-1, 2, 2]);
});
test('the same sacrifice is only Best when the quick search finds it, and waits for the quick search when it has not run', () => {
  assert.equal(greek({ q: 'd3h7' }).label, 'best');
  const r = greek({});
  assert.equal(r.label, 'best'); assert.equal(r.quick, 'brilliant');
});
test('no Brilliant when the game is decided, when another move is nearly as good, or when the move loses', () => {
  assert.notEqual(greek({ q: 'e1g1', best: [600, ['d3h7']], reply: [600, ['g8h7', 'f3g5', 'h7g8']] }).label, 'brilliant'); // 86% before: decided
  assert.equal(greek({ q: 'e1g1', second: [120, ['e1g1']] }).label, 'best'); // the next best only 2.5 worse: not the only good move
  assert.equal(greek({ q: 'e1g1', reply: [100, ['g8h7', 'f3g5', 'h7g8']] }).label, 'best'); // loses 4.5 by the line after it: the engine's move, Best, not Brilliant
});

// a pseudo-sacrifice: Bxf7+ Kxf7 Rxd8, the bishop comes straight back with a rook (equal material before: White R+B, Black R+N)
const PSEUDO = '3rk3/5ppp/n7/8/2B5/8/5PPP/3R2K1 w - - 0 1';
const pseudo = q => label(PSEUDO, 'c4f7', { best: [300, ['c4f7', 'e8f7', 'd1d8']], second: [0, ['d1d8']], reply: [300, ['e8f7', 'd1d8', 'a6c7', 'd8d7']], q });
test('a pseudo-sacrifice whose material comes straight back is never Brilliant (Bxf7+ is a check: not Great either)', () => {
  assert.deepEqual(sacrifice(PSEUDO, after(PSEUDO, 'c4f7'), line(300, ['e8f7', 'd1d8'])), { sac: false, deficits: [-1, 2, -3] });
  assert.equal(pseudo('d1d8').label, 'best');
  assert.equal(pseudo('c4f7').label, 'best');
});
test('an obvious recapture is not Great, even as the only move the quick search misses', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/8/3pP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 4'; // 1.e4 e5 2.Nf3 Nc6 3.d4 exd4: Nxd4
  const r = label(fen, 'f3d4', { best: [30, ['f3d4']], second: [-200, ['c2c3']], reply: [30, ['g8f6', 'd4c6']], q: 'c2c3', prevCapTo: 'd4' });
  assert.equal(r.label, 'best');
});
test('taking a hanging piece is not Great', () => {
  const fen = 'rnbqkb1r/pppppppp/8/8/4n3/8/PPPPQPPP/RNB1KBNR w KQkq - 0 3'; // 1.e4 Nf6 2.Qe2 Nxe4: Qxe4 wins a knight for nothing
  const r = label(fen, 'e2e4', { best: [300, ['e2e4']], second: [0, ['g1f3']], reply: [300, ['e7e6', 'g1f3']], q: 'g1f3' });
  assert.equal(r.label, 'best');
  // a quiet only move is Great (the control for the two above)
  const q = label(fen, 'g1f3', { best: [300, ['g1f3']], second: [0, ['e2e4']], reply: [300, ['e7e6', 'e2e4']] });
  assert.equal(q.label, 'great');
});
test('a piece left in an exchange still going on is no sacrifice (the balance before the exchange counts)', () => {
  // Black took on f3 (Bxf3) and White answered with a check instead of taking back: leaving the bishop to gxf3 gives nothing up
  const before2 = 'r2qkb1r/p4ppp/2Q1p3/3p4/3P1Pb1/2N2N2/PP3PPP/R3K2R b KQkq - 0 11'; // before Bxf3: the bishop on g4, White's knight on f3
  const fen = 'r2qkb1r/p4ppp/2Q1p3/3p4/3P1P2/2N2b2/PP3PPP/R3K2R b KQkq - 0 12';
  const fa = after(fen, 'e8e7');
  assert.equal(sacrifice(fen, fa, line(0, ['g2f3', 'e7f6', 'c3e2'])).sac, true); // against the position before the move alone it looks like one
  assert.equal(sacrifice(fen, fa, line(0, ['g2f3', 'e7f6', 'c3e2']), [null, before2]).sac, false); // against the balance before Bxf3 it is not
});
test('labelGame passes the quick search through: quickPlies lists the moves that wait on it', () => {
  const g = { id: 'x', color: 'w', startFen: GREEK, san: ['Bxh7+'], uci: ['d3h7'], clk: [], tc: '600',
    ev: [{ b: 'd3h7', l: [line(150, ['d3h7', 'g8h7']), line(20, ['e1g1'])] }, { b: 'g8h7', l: [line(150, ['g8h7', 'f3g5', 'h7g8'])] }] };
  assert.deepEqual(quickPlies(labelGame(g)), [0]);
  g.ev[0].q = 'e1g1';
  assert.deepEqual(quickPlies(labelGame(g)), []);
  assert.equal(labelGame(g)[0].label, 'brilliant');
});

test('a promotion whose queen is taken at once gives only a pawn: not Brilliant (a quiet only move: Great)', () => {
  const fen = '2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1'; // b8=Q, Rxb8: one pawn down
  assert.deepEqual(sacrifice(fen, after(fen, 'b7b8q'), line(0, ['c8b8', 'e1d2'])), { sac: false, deficits: [-8, 1, 1] });
  const r = label(fen, 'b7b8q', { best: [100, ['b7b8q']], second: [-150, ['e1d2']], reply: [100, ['c8b8', 'e1d2', 'h8g7']], q: 'e1d2' });
  assert.equal(r.label, 'great');
});
test('en passant: the pawn taken counts in the balance, and a pawn taken en passant for nothing is a hanging piece (not Great)', () => {
  const fen = 'k7/8/8/3pP3/8/8/8/K7 w - d6 0 1'; // ...d5 was just played: exd6 takes it for nothing
  assert.deepEqual(sacrifice(fen, after(fen, 'e5d6'), line(300, ['a8b7', 'd6d7'])).deficits, [-1, -1, -1]);
  const r = label(fen, 'e5d6', { best: [300, ['e5d6']], second: [0, ['a1b1']], reply: [300, ['a8b7', 'd6d7', 'b7c7']], q: 'a1b1' });
  assert.equal(r.label, 'best');
});
test('a king walk that leaves the rook to be taken is a real sacrifice', () => {
  const fen = '2r4k/8/8/8/8/8/1K6/2R5 w - - 0 1'; // Ka3: Rxc1, and White walks on instead of taking back
  assert.deepEqual(sacrifice(fen, after(fen, 'b2a3'), line(150, ['c8c1', 'a3b4', 'c1c2'])), { sac: true, deficits: [0, 5, 5] });
  const r = label(fen, 'b2a3', { best: [150, ['b2a3']], second: [-100, ['c1c8']], reply: [150, ['c8c1', 'a3b4', 'c1c2']], q: 'c1c8' });
  assert.equal(r.label, 'brilliant');
});
test('a line after the move under 2 plies: Best for now, marked to be labelled again when a longer line comes', () => {
  const r = greek({ q: 'e1g1', reply: [150, ['g8h7']] });
  assert.equal(r.label, 'best'); assert.equal(r.retry, 'line');
  assert.equal(sacrifice(GREEK, after(GREEK, 'd3h7'), line(150, ['g8h7'])).sac, null);
  // the quick search is still asked for it, so the label is ready the moment the line is
  assert.equal(greek({ reply: [150, ['g8h7']] }).quick, 'brilliant');
});
test('a recapture also covers taking back the material elsewhere: Bxc3 then Qxd4 is no Great', () => {
  const prev = 'k7/8/8/8/1b1n4/2N5/8/3Q3K b - - 0 1', fen = 'k7/8/8/8/3n4/2b5/8/3Q3K w - - 0 1'; // ...Bxc3 took the knight
  assert.equal(recapture(fen, after(fen, 'd1d4'), 'd1d4', 'c3', prev), true); // the knight on d4 back for the one on c3
  assert.equal(recapture(fen, after(fen, 'd1d3'), 'd1d3', 'c3', prev), false); // a quiet move
  const r = label(fen, 'd1d4', { best: [100, ['d1d4']], second: [-200, ['d1d3']], reply: [100, ['c3e5', 'd4d8', 'a8b7']], q: 'd1d3', prevCapTo: 'c3', prevFens: [prev] });
  assert.equal(r.label, 'best');
});

test('an only move a glance finds is Great now (2026-12-18: the quick search is Brilliant\'s test only)', () => {
  // the quiet Nf3 above with the quick search playing it too: before, Best (found at depth 4); now Great
  const fen = 'rnbqkb1r/pppppppp/8/8/4n3/8/PPPPQPPP/RNB1KBNR w KQkq - 0 3';
  const r = label(fen, 'g1f3', { best: [300, ['g1f3']], second: [0, ['e2e4']], reply: [300, ['e7e6', 'e2e4']], q: 'g1f3' });
  assert.equal(r.label, 'great'); assert.equal(r.quick, undefined);
  // the next best only 19 worse: not the only move
  assert.equal(label(fen, 'g1f3', { best: [300, ['g1f3']], second: [140, ['e2e4']], reply: [300, ['e7e6', 'e2e4']] }).label, 'best');
  // a check is never Great: Bxf7+ in the pseudo-sacrifice above, however much better than the rest
  assert.equal(pseudo('d1d8').label, 'best');
});
