// A puzzle's word on a move that is not the solution: one that turns a won game into a level one is not "not bad".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notBestSay } from '../js/retry.js';
import { mask, unmaskHe, hasHebrew } from '../js/i18n.js';
import { HE } from '../js/i18n-he.js';

test('a move that throws the win away is told so, without the solution', () => {
  assert.equal(notBestSay('Kf2', 92, 50), 'With Kf2 the win is gone: after it the game is about level.');
});

test('otherwise the two sentences as before', () => {
  assert.equal(notBestSay('Kf2', 92, 70), 'Kf2 is not bad, but there is something much stronger.');
  assert.equal(notBestSay('Kf2', 60, 50), 'Kf2 is not bad, but there is a stronger move.');
  assert.equal(notBestSay('Kf2', 70, 45), 'Kf2 is not bad, but there is something much stronger.');
});

test('the new sentence has Hebrew, the move kept', () => {
  const { t, keep } = mask(notBestSay('Kf2', 92, 50)), he = HE[t] && unmaskHe(HE[t], keep);
  assert.ok(he && hasHebrew(he) && he.includes('Kf2'), `${t} -> ${he}`);
});
