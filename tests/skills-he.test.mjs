// Skill ratings (docs/specs/2026-12-18-skills.md), acceptance test 6: every sentence of js/skilltext.js (each insight template, each count with one
// and with many) has Hebrew through mask(), the Hebrew keeps the placeholders of its English key (tests/he-ph.mjs), and the words are the spec's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_SKILLS } = await import('../js/i18n-he-skills.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const { allSamples, insightKeys, insightText, SAMPLE, WORD, K } = await import('../js/skilltext.js');
const { SKILL_NAMES } = await import('../js/stats.js');

test('every sentence of the skill card, its details and the insights has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { n++; if (!HE[mask(s).t]) miss.push(mask(s).t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 150, 'samples ' + n);
  for (const key of insightKeys()) for (const p of [SAMPLE, { ...SAMPLE, a: 1, n: 7, b: 6, d: 120, se: 30 }]) assert.ok(HE[mask(insightText({ key, params: p })).t], key);
});
test('the Hebrew keeps the placeholders of its English key, has Hebrew letters and no English word', () => {
  for (const s of allSamples()) { const k = mask(s).t, v = HE[k]; assert.ok(keepsPlaceholders(k, v), `${k} -> ${v}`); }
  for (const [k, v] of Object.entries(HE_SKILLS)) { assert.ok(keepsPlaceholders(k, v), `${k} -> ${v}`); assert.match(v, /[֐-׿]/, k); assert.ok(!/[A-Za-z]{3}/.test(v), v); }
});
test('the words and the names are the spec\'s', () => {
  assert.deepEqual([WORD.below, WORD.level, WORD.above, WORD.few].map(w => HE[w]), ['מתחת לרמה שלך', 'ברמה שלך', 'מעל הרמה שלך', 'עוד אין מספיק משחקים']);
  const he = Object.fromEntries(Object.entries(SKILL_NAMES).map(([id, en]) => [id, HE[en]]));
  assert.deepEqual(he, { all: 'כל המסעים', openings: 'פתיחות', tactics: 'טקטיקה', threats: 'האיומים שלו', calculation: 'חישוב', positional: 'משחק עמדתי', endgames: 'סיומים', converting: 'מימוש יתרון', time: 'ניהול זמן' });
  assert.ok(HE[mask(K.relate).t].length > 80);
});
test('the new files are in sw.js SHELL and index.html preloads the ones js/app.js imports', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const f of ['./js/skills.js', './js/skilltext.js', './js/skillwork.js', './js/i18n-he-skills.js']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/skills.js', 'js/skilltext.js']) assert.match(html, new RegExp(`<link rel="modulepreload" href="${f}\\?v=ct-v\\d+">`), f);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), he = readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/skilltext\.js'/); assert.match(he, /from '\.\/i18n-he-skills\.js'/); assert.match(he, /Object\.assign\(S, HE_SKILLS\)/);
});
