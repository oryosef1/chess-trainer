// "Is it safe?": a safe move is one that cost nothing, not one after which no reply takes anything. In a position that was
// already bad his reply can still win a pawn, so the sentence must not say that no reply hurts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeWrongText } from '../js/bc.js';
import { T } from '../js/bctext.js';

const game = (color, before, after) => ({ color, ev: [{ l: [{ t: 'c', v: before, pv: [] }] }, { l: [{ t: 'c', v: after, pv: [] }] }] });
const it = { ply: 0 };

test('no sentence of a safe item claims that no reply hurts', () => {
  for (const t of [T.safeWrong, T.safeWorse]) assert.doesNotMatch(t, /no reply/i);
});

test('already worse before the move, and still so: it says that the move changed nothing about it', () => {
  assert.equal(safeWrongText(game('b', 310, 330), it), T.safeWorse);
  assert.equal(safeWrongText(game('w', -310, -330), it), T.safeWorse);
});

test('a level or better position: it says only that the move did not make it worse', () => {
  assert.equal(safeWrongText(game('w', 30, 20), it), T.safeWrong);
  assert.equal(safeWrongText(game('b', -250, -260), it), T.safeWrong);
  assert.equal(safeWrongText(game('w', -200, 0), it), T.safeWrong, 'it was bad but is level now');
});
