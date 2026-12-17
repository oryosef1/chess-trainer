// Calculation puzzles with the line in the head (js/calcline.js, learning review 2026-12-17): the board stays still while he enters a
// line, each tap pair is read against the position after his line so far, and a peek halves the credit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { lineFen, canPick, tapMove, peekDelta, PEEK_MS } from '../js/calcline.js';

// the puzzle gjG6T of data/puzzles.json after its setup move ...e6: White to move; the line is cxb7 exd5 bxa8=Q
const START = 'r1b1kb1r/1pp2ppp/2P1pq2/1p1Q4/4p3/2N5/PPP2PPP/R3K1NR w KQkq - 0 10';

test('taps are read against the line\'s position, which is never the board\'s', () => {
  // 1. cxb7 (the pawn on c6 takes on b7)
  const a = tapMove(START, [], 'c6', 'b7'); assert.deepEqual(a, { uci: 'c6b7', san: 'cxb7' });
  // 1...exd5: Black's e6 pawn takes the queen; in the board's position White is to move, so this is legal only in the line's position
  const b = tapMove(START, ['c6b7'], 'e6', 'd5'); assert.deepEqual(b, { uci: 'e6d5', san: 'exd5' });
  // 2. bxa8=Q: the pawn now stands on b7 in the line, not on c6 where the board shows it
  assert.deepEqual(tapMove(START, ['c6b7', 'e6d5'], 'c6', 'b7'), { error: 'nopiece' }, 'the board\'s square is empty in the line');
  assert.deepEqual(tapMove(START, ['c6b7', 'e6d5'], 'b7', 'a8', 'b7a8q'), { uci: 'b7a8q', san: 'bxa8=Q' });
  assert.equal(lineFen(START, ['c6b7', 'e6d5', 'b7a8q']), (() => { const c = new Chess(START); for (const u of ['c6b7', 'e6d5', 'b7a8q']) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return c.fen(); })());
});
test('a tap on the wrong side\'s piece or an illegal target is refused; a first tap picks only the side to move', () => {
  assert.deepEqual(tapMove(START, [], 'e6', 'e5'), { error: 'nopiece' }, 'Black\'s pawn: White is to move');
  assert.deepEqual(tapMove(START, [], 'd5', 'e7'), { error: 'illegal' }, 'a queen does not jump like a knight');
  assert.ok(canPick(START, [], 'd5')); assert.ok(!canPick(START, [], 'e6')); assert.ok(canPick(START, ['c6b7'], 'e6')); assert.ok(!canPick(START, ['c6b7'], 'c6'));
  assert.equal(lineFen(START, ['a1a8']), null, 'an illegal line has no position');
});
test('promotion: the solution\'s piece on the same squares, else a queen; the king onto his rook castles', () => {
  const P = '8/2P5/8/8/8/8/5k2/K7 w - - 0 1';
  assert.equal(tapMove(P, [], 'c7', 'c8', 'c7c8n').uci, 'c7c8n');
  assert.equal(tapMove(P, [], 'c7', 'c8', 'a1a2').uci, 'c7c8q');
  assert.equal(tapMove(P, [], 'c7', 'c8').uci, 'c7c8q');
  const K = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1';
  assert.deepEqual(tapMove(K, [], 'e1', 'h1'), { uci: 'e1g1', san: 'O-O' });
  assert.deepEqual(tapMove(K, [], 'e1', 'c1'), { uci: 'e1c1', san: 'O-O-O' });
  assert.deepEqual(tapMove(K, ['e1g1'], 'e8', 'a8'), { uci: 'e8c8', san: 'O-O-O' });
});
test('a peek gives half credit: half the gain of a solved line; a miss loses in full', () => {
  assert.equal(peekDelta(12, true, true), 6); assert.equal(peekDelta(13, true, true), 6); assert.equal(peekDelta(12, true, false), 12);
  assert.equal(peekDelta(-9, false, true), -9); assert.equal(peekDelta(-9, false, false), -9);
  assert.equal(PEEK_MS, 3000);
});
