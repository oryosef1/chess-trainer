// Brilliant and Great (js/review.js labelMove, LABV 3, 2026-12-20) on hand-made positions: a real sacrifice, a pseudo-sacrifice, an obvious
// recapture, the capture of a hanging piece, a promotion, en passant, a king walk, a short line. The engine's lines are written by hand (White's
// view, centipawns); ev.q is the quick search's move (QUICK_DEPTH), Brilliant's "a glance does not see it" test. Great has no quick search:
// the only move (the next best GREAT_GAP = 20 or more worse) that is not obvious (no check, no capture that wins material, no recapture).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { labelMove, sacrifice, recapture, quickPlies, labelGame, sigOf, s2Of, LABV, S2_LO, S2_HI } from '../js/review.js';
import { winFor } from '../js/core.js';

const after = (fen, uci) => { const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return c.fen(); };
const line = (v, pv) => ({ t: 'c', v, pv });
// labelMove for `uci` from `fen`: best = [cp, pv] of the engine's first line, second = [cp, pv], reply = [cp, pv] of the position after it
// s2: the deep second line (ev.s2, LABV 3): by default the deep search confirms the stored lines (an ev.s2 of the same two lines); `s2: null` = not searched yet
function label(fen, uci, { best, second, reply, q, s2, prevCapTo = null, greatOK = true, prevFens = [] }) {
  const ev = { b: best[1][0], l: [line(best[0], best[1]), ...(second ? [line(second[0], second[1])] : [])], ...(q !== undefined ? { q } : {}) };
  if (s2 !== null && second) ev.s2 = s2 || { b: ev.b, t: { t: 'c', v: best[0] }, l: { ...ev.l[1] } };
  const fenAfter = after(fen, uci), evNext = { b: reply[1][0], l: [line(reply[0], reply[1])] };
  return labelMove({ fen, fenAfter, uci, ev, evNext, ply: 40, greatOK, prevCapTo, prevFens });
}

// the Greek gift: Bxh7+ Kxh7 Ng5+ Kg8 Qh5, a bishop given for a pawn and an attack (White's chances 63% before and after; the next best 52%)
const GREEK = 'r1bq1rk1/pppn1ppp/4p3/3pP3/3P4/3B1N2/PPP2PPP/RNBQK2R w KQ - 0 8';
const greek = o => label(GREEK, 'd3h7', { best: [150, ['d3h7', 'g8h7', 'f3g5']], second: [20, ['e1g1']], reply: [150, ['g8h7', 'f3g5', 'h7g8', 'd1h5', 'f8e8', 'h5h7']], ...o });

test('a real sacrifice the quick search does not see is Brilliant', () => {
  assert.equal(LABV, 4);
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
  // decided without the move (LABV 3: the SECOND line is what he had; the best line is the position after the sacrifice itself)
  assert.notEqual(greek({ q: 'e1g1', best: [900, ['d3h7']], second: [600, ['e1g1']], reply: [900, ['g8h7', 'f3g5', 'h7g8']] }).label, 'brilliant'); // 86% even without it
  assert.equal(greek({ q: 'e1g1', best: [900, ['d3h7']], second: [600, ['e1g1']], reply: [900, ['g8h7', 'f3g5', 'h7g8']] }).label, 'best');
  assert.equal(greek({ q: 'e1g1', best: [900, ['d3h7']], second: [150, ['e1g1']], reply: [900, ['g8h7', 'f3g5', 'h7g8']] }).label, 'brilliant'); // winning with it, not without: Brilliant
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
  g.ev[0].s2 = { b: 'd3h7', t: { t: 'c', v: 150 }, l: { t: 'c', v: 20, pv: ['e1g1'] } }; // (the deep second line is there: a gray second line waits for it first)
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

/* ---- LABV 3 (2026-12-20): "already winning" is judged by the second line; real games, Stockfish 20 plies, 4 lines (lines in White's view) ---- */
const mate = (v, pv) => ({ t: 'm', v, pv });
function real(fen, uci, lines, next, o = {}) { // lines: the engine's lines before the move; next: the first line after it
  const ev = { b: lines[0].pv[0], l: lines, ...(o.q ? { q: o.q } : {}) };
  if (o.s2 !== null && lines[1]) ev.s2 = o.s2 || { b: lines[0].pv[0], t: { t: lines[0].t, v: lines[0].v }, l: lines[1] }; // (the deep search confirms the lines, unless o.s2 is null)
  return labelMove({ fen, fenAfter: after(fen, uci), uci, ev, evNext: { b: next.pv[0], l: [next] }, ply: 40, greatOK: true, prevCapTo: o.prevCapTo || null, prevFens: o.prevFens || [] });
}
// Game A (Bini's), 23.Qe5 Rh2+!!: a rook given with mate to follow; the king cannot take it (Kxh2 Qxe5+), Kg3 is the engine's reply. The second best, Qxe5, is 0.00.
const RH2 = '2k4r/ppp2p2/4pq1p/4Q3/7P/1NP2p1K/PP3Pr1/R3R3 b - - 3 23';
const rh2 = o => real(RH2, 'g2h2', [mate(-6, ['g2h2', 'h3g3', 'h8g8', 'e5g5', 'h2g2', 'g3h3']), line(42, ['f6e5', 'e1e5', 'g2f2', 'e5e3']), line(214, ['f6d8', 'b3d4'])], mate(-5, ['h3g3', 'h8g8', 'e5g5', 'h2g2', 'g3h3']), o);
test('Game A: Rh2+!! is Brilliant: the best line is mate, but without it he has 0.00 (a rook offered and declined is a sacrifice)', () => {
  assert.equal(rh2({ q: 'f6e5' }).label, 'brilliant');
  assert.equal(sacrifice(RH2, after(RH2, 'g2h2'), mate(-5, ['h3g3', 'h8g8', 'e5g5']), [], 'g2h2').sac, true);
  assert.equal(sacrifice(RH2, after(RH2, 'g2h2'), mate(-5, ['h3g3', 'h8g8', 'e5g5']), []).sac, false); // (by the line alone the rook is not taken)
  assert.equal(rh2({}).quick, 'brilliant'); // it waits for the quick search like any Brilliant
});
// Game A, 16...Nf3+: a real knight sacrifice, the engine's move (+7.0), but he has +5.6 with Rg8 as well: already winning. Not Brilliant, not Great (a check; 3% apart).
const NF3 = '2kr3r/ppp2p1p/4pn2/4nq2/6pP/1NP5/PP3PP1/R1B1RQK1 b - - 0 16';
test('Game A: 16...Nf3+ stays not Brilliant (he was already winning without it)', () => {
  const r = real(NF3, 'e5f3', [line(-701, ['e5f3', 'g1h1', 'h8g8', 'b3d4', 'f5h5', 'd4f3']), line(-558, ['h8g8', 'e1e5', 'f5e5', 'c1g5']), line(-520, ['h7h6', 'e1e5'])], line(-701, ['g2f3', 'h8g8', 'b3d4', 'f5h5']), { q: 'h7h6' });
  assert.equal(r.label, 'best');
});
// Game B (Or's, chess.com 190186890532), 39...Bxc4!!: a bishop given (dxc4 Rxf3); +1.5 against -6.0 for the next best: the only move that does not lose.
const BXC4 = '5k2/5p2/2p1b3/R7/1pPpP2P/pr1P1P2/2K5/3N4 b - - 3 39';
test('Game B: 39...Bxc4!! is Brilliant: the only move that does not lose, and the bishop stays given', () => {
  const r = real(BXC4, 'e6c4', [line(-150, ['e6c4', 'd3c4', 'b3f3', 'c4c5', 'b4b3', 'c2b1']), line(603, ['b3d3', 'c2d3']), line(723, ['b3c3', 'd1c3'])], line(-150, ['d3c4', 'b3f3', 'c4c5', 'b4b3', 'c2b1']), { q: 'b3d3' });
  assert.equal(r.label, 'brilliant');
  // the quick search (depth 4) plays Bxc4 too: still Brilliant, every other move loses (the next best is 7%); never waits for the quick search
  const l = [line(-150, ['e6c4', 'd3c4', 'b3f3', 'c4c5']), line(603, ['b3d3', 'c2d3'])], nx = line(-150, ['d3c4', 'b3f3', 'c4c5', 'b4b3']);
  assert.equal(real(BXC4, 'e6c4', l, nx, { q: 'e6c4' }).label, 'brilliant');
  assert.equal(real(BXC4, 'e6c4', l, nx).quick, undefined);
  // with a next best of 40% a glance that finds it is a Best (the test is waived only when everything else loses)
  assert.equal(real(BXC4, 'e6c4', [l[0], line(40, ['b3d3'])], nx, { q: 'e6c4' }).label, 'best');
});
// Game B, 16...Rxb3: Rxb3 axb3 Qxa1, the exchange won back at once: +2.3 against 0.00. A sacrifice for one move only: Great, not Brilliant.
const RXB3 = '1r2r1k1/p4pbp/2p1bnp1/2ppp3/q1P1P1P1/1P1P1N1P/P1KBQP2/R1N4R b - - 0 16'.replace('R1N4R', 'R2N3R');
test('Game B: 16...Rxb3 is Great (an exchange sacrifice that wins the material back within 2 plies is not Brilliant)', () => {
  const lines = [line(-226, ['b8b3', 'a2b3', 'a4a1', 'd2c3', 'a1a2', 'c3b2']), line(0, ['a4a6', 'd1c3', 'h7h6']), line(11, ['a4a3', 'd1c3', 'a3a6'])];
  const next = line(-226, ['a2b3', 'a4a1', 'd2c3', 'a1a2', 'c3b2']);
  const r = real(RXB3, 'b8b3', lines, next, { q: 'a4a6' });
  assert.equal(r.label, 'great'); assert.equal(r.quick, undefined);
  assert.equal(sacrifice(RXB3, after(RXB3, 'b8b3'), next, [], 'b8b3').sac, false); // the material is back after Qxa1
  assert.equal(real(RXB3, 'b8b3', lines, next, {}).label, 'great'); // never waits on the quick search
  // the same move with the second line already winning for him (87%): nothing to find, Best
  assert.equal(real(RXB3, 'b8b3', [line(-900, ['b8b3', 'a2b3', 'a4a1']), line(-600, ['a4a6'])], next, { q: 'a4a6' }).label, 'best');
});
test('no label from missing data: one stored line, or a second line that is only a bound', () => {
  assert.equal(real(RH2, 'g2h2', [mate(-6, ['g2h2', 'h3g3', 'h8g8'])], mate(-5, ['h3g3', 'h8g8', 'e5g5'])).label, 'best');
  assert.equal(real(RH2, 'g2h2', [mate(-6, ['g2h2', 'h3g3', 'h8g8']), { ...line(42, ['f6e5']), bnd: 'upper' }], mate(-5, ['h3g3', 'h8g8', 'e5g5']), { q: 'f6e5' }).label, 'best');
});

/* ---- the deep second line (ev.s2): a Brilliant in the gray zone waits for it, never Brilliant before it ---- */
// Or's game 190186890532, 39...Bxc4!!: Stockfish 20 plies has Bxc4 +1.7 (Black) and the next best, Rc3+, -5.8; the quick pass stored a second line of 35% (+1.7 White)
const SHALLOW = line(168, ['b3d3', 'c2d3']), BEST = line(-170, ['e6c4', 'd3c4', 'b3f3', 'c4c5']), NEXT = line(-170, ['d3c4', 'b3f3', 'c4c5', 'b4b3']);
const DEEP = { b: 'e6c4', t: { t: 'c', v: -170 }, l: { t: 'c', v: 650, pv: ['b3c3', 'd1c3', 'd4c3'] } }; // Rc3+, about 8%
test('Game B: a shallow second line of 35% is Great until the deep one says 8%, then Brilliant', () => {
  assert.ok(Math.abs(winFor(SHALLOW, 'b') - 35) < 1 && winFor(SHALLOW, 'b') >= S2_LO && winFor(SHALLOW, 'b') <= S2_HI);
  assert.ok(winFor(DEEP.l, 'b') < 10);
  const before = real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: null, q: 'b3d3' });
  assert.equal(before.label, 'great'); assert.equal(before.quick, 's2'); // (waits for the deep line; Great as it was)
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: null }).quick, 's2'); // before the quick search too: the deep line first
  const after2 = real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: DEEP, q: 'b3d3' });
  assert.equal(after2.label, 'brilliant'); assert.equal(after2.quick, undefined);
  // even when the quick search plays it too: the only move that does not lose is the find
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: DEEP, q: 'e6c4' }).label, 'brilliant');
});
test('a Brilliant whose deep second line says it was not losing without the move stays out: the quick search decides, or it is only Great/Best', () => {
  const junk = { ...DEEP, l: { t: 'c', v: 120, pv: ['b3d3'] } }; // the deep second line is 40% for him: not losing without the move
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: junk, q: 'e6c4' }).label, 'great'); // a glance finds it: no find
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: junk, q: 'e6c4' }).quick, undefined);
  // not even best at depth: the deep search has another move first
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: { ...DEEP, b: 'b3d3' }, q: 'b3d3' }).label, 'great');
  assert.notEqual(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: { ...DEEP, b: 'b3d3' }, q: 'b3d3' }).label, 'brilliant');
  // the deep line makes the gap too small (the best at depth is only 5 points better than the second)
  assert.notEqual(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: { b: 'e6c4', t: { t: 'c', v: -170 }, l: { t: 'c', v: -120, pv: ['b3d3'] } }, q: 'b3d3' }).label, 'brilliant');
});
test('a junk case stays non-Brilliant once its deep second line confirms it was not losing (the quick search sees it: Best)', () => {
  // the Greek gift again: the stored second line is 45%, the deep one 46%: not losing without it, and a glance finds the move
  const deep = { b: 'd3h7', t: { t: 'c', v: 150 }, l: { t: 'c', v: -20, pv: ['e1g1'] } };
  assert.ok(winFor(deep.l, 'w') > 45 && winFor(deep.l, 'w') < 50);
  assert.equal(greek({ second: [-40, ['e1g1']], s2: null, q: 'd3h7' }).label, 'best'); // before the deep line: Best
  assert.equal(greek({ second: [-40, ['e1g1']], s2: deep, q: 'd3h7' }).label, 'best'); // after it: still Best
  assert.equal(greek({ second: [-40, ['e1g1']], s2: deep, q: 'd3h7' }).quick, undefined);
  // the deep line does not free it from the quick search (only a second line under LOSING does): it asks for it
  assert.equal(greek({ second: [-40, ['e1g1']], s2: deep }).quick, 'brilliant');
  assert.equal(greek({ second: [-40, ['e1g1']], s2: deep, q: 'e1g1' }).label, 'brilliant'); // (a glance misses it, and nothing else is as good)
});
test('a second line under S2_LO is trusted as it is (no deep search asked), and the deep line is in the labels\' signature', () => {
  assert.equal(real(BXC4, 'e6c4', [BEST, line(603, ['b3d3', 'c2d3'])], NEXT, { s2: null }).quick, undefined);
  assert.equal(real(BXC4, 'e6c4', [BEST, line(603, ['b3d3', 'c2d3'])], NEXT, { s2: null }).label, 'brilliant');
  const g = { ev: [{ l: [] }, { l: [], s2: DEEP }] }, h = { ev: [{ l: [] }, { l: [] }] };
  assert.notEqual(sigOf(g), sigOf(h)); assert.equal(sigOf(h), '2:0:0'); // (a game without deep second lines keeps the old signature)
});
test('labelGame lists the moves that wait on a deep second line (quick: s2), and ev.s2 ends the wait', () => {
  const g = { id: 'x', color: 'b', startFen: BXC4, san: ['Bxc4'], uci: ['e6c4'], clk: [], tc: '600', ev: [{ b: 'e6c4', l: [BEST, SHALLOW] }, { b: 'd3c4', l: [NEXT] }] };
  const L = labelGame(g); assert.equal(L[0].quick, 's2'); assert.equal(L[0].label, 'great');
  g.ev[0].s2 = DEEP; assert.equal(labelGame(g)[0].quick, undefined); assert.equal(labelGame(g)[0].label, 'brilliant');
});
test('s2Of: the top 2 lines of a deep search become ev.s2; a cancelled search gives none, a one-line search is an error', () => {
  const r = { b: 'e6c4', l: [{ t: 'c', v: -170, pv: ['e6c4', 'd3c4'], dp: 20 }, { t: 'c', v: 650, pv: ['b3c3', 'd1c3', 'd4c3', 'c2b3', 'f7f6', 'a5a8', 'f8f7'], dp: 20 }] };
  assert.deepEqual(s2Of(r), { b: 'e6c4', t: { t: 'c', v: -170 }, l: { t: 'c', v: 650, pv: ['b3c3', 'd1c3', 'd4c3', 'c2b3', 'f7f6', 'a5a8'] } });
  assert.equal(s2Of({ b: null, l: [] }), null);
  assert.throws(() => s2Of({ b: 'e6c4', l: [r.l[0]] }));
  // and the label it gives: Bxc4 Brilliant
  assert.equal(real(BXC4, 'e6c4', [BEST, SHALLOW], NEXT, { s2: s2Of(r), q: 'e6c4' }).label, 'brilliant');
});
