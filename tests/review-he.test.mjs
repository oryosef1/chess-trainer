// Hebrew for the game review (lane R, spec test 6): every sentence of js/reviewtext.js has Hebrew, every Hebrew string keeps the placeholders of its key and is used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_REVIEW } = await import('../js/i18n-he-review.js');
const { allSamples, T, LABEL_EN } = await import('../js/reviewtext.js');

const { keepsPlaceholders } = await import('./he-ph.mjs');

test('every sentence of the game review has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 40);
});
test('Hebrew keeps the placeholders of its English key, has Hebrew letters, and every key is used', () => {
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_REVIEW)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k), 'unused key ' + k);
  }
});
test('the label names use the words the app already uses for blunder, mistake and inaccuracy', () => {
  assert.equal(HE_REVIEW[LABEL_EN.blunder], 'טעות גסה'); assert.equal(HE_REVIEW[LABEL_EN.mistake], 'טעות'); assert.equal(HE_REVIEW[LABEL_EN.inaccuracy], 'לא מדויק');
  void T;
});
