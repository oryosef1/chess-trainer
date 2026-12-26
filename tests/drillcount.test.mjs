// A drill that asks a missed one again: the first round counts to its own end, the repeats are counted by themselves (js/core.js askedAt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { askedAt } = await import('../js/core.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');

test('the total he started with does not grow while he misses', () => {
  const q = [{ replay: false }, { replay: false }, { replay: false }];
  assert.deepEqual(askedAt(q, 0), { again: false, at: 1, of: 3 });
  q.push({ replay: true }); q.push({ replay: true }); // two misses
  assert.deepEqual(askedAt(q, 1), { again: false, at: 2, of: 3 });
  assert.deepEqual(askedAt(q, 2), { again: false, at: 3, of: 3 });
  assert.deepEqual(askedAt(q, 3), { again: true, at: 1, of: 2 });
  assert.deepEqual(askedAt(q, 4), { again: true, at: 2, of: 2 });
});
test('the repeat counter has Hebrew', () => {
  const m = mask('Again: 1 of 5');
  assert.equal(HE[m.t], 'שוב: ⟦0⟧ מתוך ⟦1⟧', m.t);
});
