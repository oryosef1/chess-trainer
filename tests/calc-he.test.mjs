// Every sentence of the calculation module has Hebrew in js/i18n-he-calc.js (js/bctext.js lists them).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_CALC } = await import('../js/i18n-he-calc.js');
const { allSamples } = await import('../js/bctext.js');

test('every calculation sentence has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t] && !HE_CALC[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 80);
});
test('Hebrew keeps the placeholders of its English key, and has Hebrew letters', () => {
  for (const [k, v] of Object.entries(HE_CALC)) {
    const a = (k.match(/⟦\d+⟧/g) || []).sort().join(), b = (v.match(/⟦\d+⟧/g) || []).sort().join();
    assert.equal(b, a, k); assert.match(v, /[֐-׿]/, k);
  }
});
test('the refutation story the lesson and drill A reuse has Hebrew', () => {
  assert.ok(HE['Here is what happens:']);
});
