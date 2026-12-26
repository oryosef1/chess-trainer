// His threats (docs/specs/2026-12-18-his-threats.md), acceptance test 7: every sentence of js/thrtext.js (each amount, each piece) has Hebrew through
// mask(), the Hebrew keeps its placeholders, the threat sentences say "מאיים ב־", and sw.js SHELL covers the new files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_THR } = await import('../js/i18n-he-thr.js');
const { allSamples, T, AMOUNTS } = await import('../js/thrtext.js');

test('every sentence of His threats has Hebrew (each of the five amounts)', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 100, 'samples ' + n);
  for (const a of AMOUNTS) { assert.ok(HE[mask(T.typeCheck('Bxf7+', a)).t], a); assert.ok(HE[mask(T.typeQuiet('c5', a)).t], a); }
});
test('the Hebrew keeps the placeholders of its English key, has Hebrew letters and no English word', () => {
  for (const [k, v] of Object.entries(HE_THR)) {
    const a = (k.match(/⟦\d+⟧/g) || []).sort().join(), b = (v.match(/⟦\d+⟧/g) || []).sort().join();
    assert.equal(b, a, k); assert.match(v, /[֐-׿]/, k); assert.ok(!/[A-Za-z]{3}/.test(v.replace(/XP/g, '')), v);
  }
});
test('the threat sentences say "מאיים ב־"', () => {
  for (const s of [T.right('Rxc1#'), T.wrong('Bxf7+')]) assert.match(HE[mask(s).t], /מאיים ב־/, s);
  assert.match(HE[mask(T.typeMate('Rxc1#')).t], /מאיים במט/);
});
test('a mate is said with its line only when the line shown ends in mate', () => {
  assert.equal(T.typeMate('Qh5 g6 Qxf7#'), 'He threatens mate: Qh5 g6 Qxf7#.');
  const cut = T.typeMate('Kb6 Kc8 c7 Kd7 Kb7 Kd6');
  assert.equal(cut, 'He threatens mate, starting with Kb6.');
  assert.match(HE[mask(cut).t], /מאיים במט, שמתחיל/);
});
test('sw.js SHELL covers the new files and the app imports them', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/threat.js', './js/thrtext.js', './js/i18n-he-thr.js']) assert.ok(sw.includes(`'${f}'`), f);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), he = readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/threat\.js'/); assert.match(app, /from '\.\/thrtext\.js'/); assert.match(he, /from '\.\/i18n-he-thr\.js'/);
});
