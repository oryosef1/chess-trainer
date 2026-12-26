// A promotion is named by its piece as well as its squares: c1=Q is one move and c1=N another. Cutting a move to its first four
// letters once made a lesson offer the knight promotion (which lost) as "another good move" beside the queen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameMove } from '../js/core.js';
import { goodSans, pzAccepts } from '../js/bc.js';

const FEN = '6k1/8/8/8/8/8/2p3PP/7K b - - 0 1';

test('the same squares with another promotion piece is another move; no piece named means a queen', () => {
  assert.equal(sameMove('c2c1q', 'c2c1'), true);
  assert.equal(sameMove('c2c1q', 'c2c1n'), false);
  assert.equal(sameMove('e2e4', 'e2e4'), true);
});

test('the good moves of a promotion are named with their own piece', () => {
  const ev = { l: [{ pv: ['c2c1q'], t: 'm', v: 1 }] };
  assert.deepEqual(goodSans(FEN, ev, 'b'), ['c1=Q#']);
});

test('a puzzle answered by a queen promotion does not take the knight for it', () => {
  const it = { fenAfter: FEN, answer: 'c2c1q' };
  assert.equal(pzAccepts(it, 'c2c1q'), true);
  assert.equal(pzAccepts(it, 'c2c1n'), false);
  assert.equal(pzAccepts(it, 'c2c1b'), false);
});
