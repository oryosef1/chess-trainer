// Every sentence of "Finishing a won game" has Hebrew in js/i18n-he-conv.js, and every Hebrew string keeps its placeholders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_CONV } = await import('../js/i18n-he-conv.js');
const { allSamples, T } = await import('../js/convtext.js');
const { convLessonSteps } = await import('../js/convlesson.js');

test('every sentence of Finishing a won game has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 100);
});
test('Hebrew keeps the placeholders of its English key, has Hebrew letters, and every key is used', () => {
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_CONV)) {
    assert.equal((v.match(/⟦\d+⟧/g) || []).sort().join(), (k.match(/⟦\d+⟧/g) || []).sort().join(), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k) || HE[k], 'unused key ' + k);
  }
});
const DATA = new URL('../data/conv-lesson.json', import.meta.url);
test('the lesson steps made from data/conv-lesson.json have Hebrew in every string', { skip: !existsSync(DATA) && 'data/conv-lesson.json not made yet' }, () => {
  const steps = convLessonSteps(JSON.parse(readFileSync(DATA, 'utf8'))), miss = new Set();
  const strs = [];
  for (const s of steps) {
    for (const t of [s.title, s.q, s.ask, s.hint, ...(s.text || []), ...[].concat(s.why || []), ...(s.points || [])]) if (typeof t === 'string') strs.push(t);
    for (const o of s.options || []) { strs.push(o.t); for (const w of [].concat(o.why)) strs.push(w); }
    for (const w of Object.values(s.wrong || {})) strs.push(w);
  }
  for (const s of strs) { const t = mask(s.trim()).t; if (/[A-Za-z]{3}/.test(t) && !HE[t]) miss.add(t); }
  assert.deepEqual([...miss], []);
});
void T;
