// Hebrew for the weekly roast (docs/specs/2026-12-16-weekly-roast.md, test 4): every template and fixed string of js/roasttext.js has Hebrew that keeps its
// placeholders (checked through mask(), as review-he.test does), is Hebrew, is not toxic, and sw.js SHELL covers the new files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_ROAST } = await import('../js/i18n-he-roast.js');
const { allSamples } = await import('../js/roasttext.js');
const { WORDS } = await import('./fixtures/roast-words.mjs');

const { keepsPlaceholders } = await import('./he-ph.mjs');

test('every sentence and label of the roast has Hebrew in the app dictionary', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s.text).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 150);
});
test('the Hebrew keeps the placeholders of its English key, has Hebrew letters, and every key is used', () => {
  const used = new Set(allSamples().map(s => mask(s.text).t));
  for (const [k, v] of Object.entries(HE_ROAST)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.ok(used.has(k), 'unused key ' + k); }
  for (const k of used) assert.ok(HE_ROAST[k], 'no Hebrew for ' + k);
});
test('no Hebrew line contains an insult or a swear word', () => {
  for (const v of Object.values(HE_ROAST)) for (const re of WORDS.he) assert.ok(!re.test(v), v);
});
test('the Hebrew has no English word left (apart from Stockfish)', () => {
  for (const v of Object.values(HE_ROAST)) assert.ok(!/[A-Za-z]{3}/.test(v.replace(/Stockfish/g, '')), v);
});
test('sw.js SHELL covers the roast files', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/roast.js', './js/roasttext.js', './js/i18n-he-roast.js']) assert.ok(sw.includes(`'${f}'`), f);
});
