import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, nextStep } from '../js/srs.js';

test('ladder is 1, 3, 7, 14, 30, 60', () => assert.deepEqual(STEPS, [1, 3, 7, 14, 30, 60]));

test('a fresh item: success -> 3 days, then 7, 14, 30, 60, then stays at 60', () => {
  const it = { step: -1, reps: 0, lapses: 0 };
  const days = [];
  for (let i = 0; i < 7; i++) { const n = nextStep(it, true); Object.assign(it, n); days.push(n.days); }
  assert.deepEqual(days, [3, 7, 14, 30, 60, 60, 60]);
  assert.equal(it.reps, 7);
});

test('step 0 (egDone items) succeeds to step 1, 3 days', () => {
  const n = nextStep({ step: 0, reps: 1, lapses: 0 }, true);
  assert.equal(n.step, 1); assert.equal(n.days, 3);
});

test('a failure goes back to -1, due in 1 day, counts a lapse', () => {
  const n = nextStep({ step: 4, reps: 5, lapses: 1 }, false);
  assert.deepEqual(n, { step: -1, days: 1, reps: 5, lapses: 2 });
});

test('missing step is treated as new', () => {
  assert.equal(nextStep({}, true).days, 3);
});
