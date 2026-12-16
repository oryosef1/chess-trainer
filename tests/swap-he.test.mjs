// Every sentence of "Count the swap" has Hebrew in js/i18n-he-swap.js, and every Hebrew string keeps its placeholders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_SWAP } = await import('../js/i18n-he-swap.js');
const { allSamples } = await import('../js/swaptext.js');

test('every sentence of Count the swap has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 100);
});
test('Hebrew keeps the placeholders of its English key, has Hebrew letters, and every key is used', () => {
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_SWAP)) {
    assert.equal((v.match(/⟦\d+⟧/g) || []).sort().join(), (k.match(/⟦\d+⟧/g) || []).sort().join(), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k) || HE[k], 'unused key ' + k);
  }
});
test('the swap story the review reuses has Hebrew: the sentences made from real swaps', async () => {
  const { swapOf } = await import('../js/see.js');
  const { swapSteps, swapExplain, swapReview } = await import('../js/swaptext.js');
  const rows = JSON.parse((await import('node:fs')).readFileSync(new URL('./fixtures/see.json', import.meta.url), 'utf8')).rows, miss = new Set();
  for (const r of rows) {
    const S = swapOf(r.fen, r.uci), me = r.fen.split(' ')[1];
    const lines = [...swapSteps(S, me).map(x => x.text), ...swapExplain(S, me, { fen: r.fen }), ...swapReview(S, { kind: S.net < 0 ? 'miscount' : 'trade', san: S.seq[0].san }, me, { fen: r.fen, wb: 70, wa: 50 }).lines];
    for (const l of lines) { const t = mask(l).t; if (!HE[t]) miss.add(t + '   e.g. ' + l); }
  }
  assert.deepEqual([...miss], []);
});
