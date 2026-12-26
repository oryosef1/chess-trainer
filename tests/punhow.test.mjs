// A punishment found: "Qxc6 punishes it." alone says nothing about how. With no plainer fact, the line and what it wins is the sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { punSay } from '../js/facts.js';
import { howSay } from '../js/punwin.js';
import { T } from '../js/convtext.js';

const FEN = '4k3/8/2n5/8/8/2Q5/8/4K3 w - - 0 1';

test('the stored line that wins is how', () => {
  const W = punSay(T, FEN, { loose: null }, ['c3c6', 'e8e7'], null);
  assert.match(W.how, /^The line Qxc6\+.* wins a piece\.$/);
  assert.equal(howSay(FEN, 'c3c6', W, true), W.how);
});

test('for another right move the stored line is not its line: what the move does on the board, or nothing', () => {
  const fen = '4k3/8/2n5/8/8/8/2Q5/4K3 w - - 0 1', W = punSay(T, fen, { loose: null }, ['c2c6', 'e8e7'], null);
  assert.doesNotMatch(howSay(fen, 'c2a4', W, false), /The line/);
});
