// The broken and insider sentences of the release audit (2027-01-01) are gone, and what stands in their place has Hebrew (the *-he tests).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T as SW } from '../js/swaptext.js';
import { T as CV } from '../js/convtext.js';
import { T as TH } from '../js/thrtext.js';
import { T as BC } from '../js/bctext.js';
import { insightText } from '../js/skilltext.js';
import { endgameWhy, narrate, tellsWhy } from '../js/explain.js';
import { HE } from '../js/i18n-he.js';

test('a drill is named as a drill, not as a finder', () => {
  assert.equal(SW.finds, 'The "Count the swap" drill trains this.');
  assert.equal(CV.finds, 'The "Punish his mistake" drill trains this.');
  assert.equal(TH.revFinds, 'The "His threats" drill trains this: ask what his last move wants.');
  assert.equal(BC.finds('Qh4+', 'check'), 'Checking his replies would catch this: Qh4+ is a check.');
  assert.equal(BC.finds('Nd5', 'quiet'), 'Checking his replies would catch this. Nd5 is not a check or a capture, so look at quiet moves too.');
});

test('material is counted in points, one point and many', () => {
  assert.equal(SW.youTake(3), 'You win 3 points of material.');
  assert.equal(SW.youTake(1), 'You win 1 point of material.');
  assert.equal(SW.heTakes(3), 'He wins 3 points back.');
  assert.equal(SW.heTakes(1), 'He wins 1 point back.');
  assert.equal(SW.tradeHead, 'An even trade, but it made your position worse.');
  assert.ok(HE['You win ⟦0⟧ point of material.'] && !HE['You win ⟦0⟧ point of material.'].includes('⟦'), 'one is written after its noun');
});

test('a skill with "His threats" in its name is not "is above your level"', () => {
  const p = { d: 74, se: 49, n: 20 };
  for (const [key, word] of [['high.threats', 'above'], ['low.threats', 'below']]) {
    const s = insightText({ key, params: p });
    assert.ok(s.startsWith(`His threats: you are ${word} your level here, 74 ${word}`), s);
  }
});

test('no story opens "Here is what happens: Then a3.", and no line names only the kind of the better move', () => {
  // his first move shows nothing on the board
  const N = narrate('8/5k1p/8/2PP1pp1/ppP5/4KP1P/P5P1/8 b - - 1 38', ['a4a3', 'e3d4', 'b4b3', 'a2b3'], 'w');
  assert.equal(N.lines[1], 'He plays a3.');
  assert.ok(!tellsWhy('He plays a3.'), 'a bare move is no reason');
  const rooks = 'r5k1/8/8/8/8/8/6PP/R5K1 b - - 0 1';
  assert.deepEqual(endgameWhy('r5k1/8/8/8/8/8/6PP/R5K1 w - - 0 1', rooks, ['a8a7'], ['a1a7'], 'w', true), []);
});
