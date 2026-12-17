// Strict Brilliant and Great (js/review.js labelMove, LABV 2, 2026-12-18) on hand-made positions: a real sacrifice, a pseudo-sacrifice, an
// obvious recapture and the capture of a hanging piece. The engine's lines are written by hand (White's view, centipawns); ev.q is the quick
// search's move (QUICK_DEPTH), the "a glance does not see it" test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { labelMove, sacrifice, quickPlies, labelGame, LABV } from '../js/review.js';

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
test('a pseudo-sacrifice whose material comes straight back is Great at most, never Brilliant', () => {
  assert.deepEqual(sacrifice(PSEUDO, after(PSEUDO, 'c4f7'), line(300, ['e8f7', 'd1d8'])), { sac: false, deficits: [-1, 2, -3] });
  assert.equal(pseudo('d1d8').label, 'great'); // the only move, missed by the quick search
  assert.equal(pseudo('c4f7').label, 'best'); // a glance sees it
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
  // a quiet only move the quick search misses is Great (the control for the two above)
  const q = label(fen, 'g1f3', { best: [300, ['g1f3']], second: [0, ['e2e4']], reply: [300, ['e7e6', 'e2e4']], q: 'e2e4' });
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
