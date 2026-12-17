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

// must-do positions (learning review 2026-12-17): fixed after right answers on two different days; a miss starts over
test('a must-do position is fixed only after right answers on two different days', async () => {
  const { fixStep, rightToday } = await import('../js/srs.js');
  let r = fixStep(null, true, '2026-12-17'); assert.deepEqual(r, { days: ['2026-12-17'], fixed: false }, 'one right answer is not enough');
  assert.ok(rightToday(r, '2026-12-17')); assert.ok(!rightToday(r, '2026-12-18'));
  r = fixStep(r, true, '2026-12-17'); assert.deepEqual(r, { days: ['2026-12-17'], fixed: false }, 'twice on the same day is still one day');
  const miss = fixStep(r, false, '2026-12-18'); assert.deepEqual(miss, { days: [], fixed: false }, 'a miss starts over');
  r = fixStep(r, true, '2026-12-19'); assert.deepEqual(r, { days: ['2026-12-17', '2026-12-19'], fixed: true }, 'right on a later day: fixed');
  assert.deepEqual(fixStep(fixStep(miss, true, '2026-12-19'), true, '2026-12-20').fixed, true);
  assert.ok(!rightToday(undefined, '2026-12-17'));
});
