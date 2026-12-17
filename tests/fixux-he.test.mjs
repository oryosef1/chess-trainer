// Hebrew for the UX fixes of 2026-12-17 (lane fix-ux): the break banner on Today (its time a placeholder), the review header's date,
// the renamed lesson rows of Train, the not-signed-in toast. The game review's own sentences are checked in review-he.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask, unmaskHe, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_FIXUX } = await import('../js/i18n-he-fixux.js');
const { T: ST } = await import('../js/swaptext.js');
const { T: BT } = await import('../js/bctext.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const heOf = s => { const { t, keep } = mask(s); return HE[t] ? unmaskHe(HE[t], keep) : null; };

test('the break banner and the two-losses banner are Hebrew, with the time kept', () => {
  for (const hhmm of ['14:30', '09:05', '23:59']) {
    const he = heOf(`Break after your loss: next rated game after ${hhmm}.`);
    assert.ok(he && /[֐-׿]/.test(he) && !/[A-Za-z]{2}/.test(he) && he.includes(hhmm), String(he));
  }
  const two = heOf('Two losses today. No more rated games: train instead.');
  assert.ok(two && !/[A-Za-z]{2}/.test(two), String(two));
  for (const [k, v] of Object.entries(HE_FIXUX)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.equal(HE[k], v, 'not overridden: ' + k); }
  assert.match(HE['Break after your loss: next rated game after ⟦0⟧.'], /משחק המדורג/, 'rated game as the rest of the app says it');
});

test('a date alone ("Dec 15") is written the Hebrew way, with no English left', () => {
  for (const d of ['Dec 15', 'Jan 3', 'Nov 30']) {
    const { t, keep } = mask(d);
    assert.equal(t, '⟦0⟧', d);
    const he = unmaskHe(t, keep);
    assert.ok(/[֐-׿]/.test(he) && !/[A-Za-z]/.test(he), `${d} -> ${he}`);
  }
});

test('the renamed rows of Train and the toast have Hebrew', () => {
  for (const s of [ST.lessonRow, BT.lessonRow, 'Not signed in: nothing is saved.', ST.drillC]) assert.ok(hasHebrew(s), s);
  assert.notEqual(ST.lessonRow, ST.drillC, 'the lesson and the drill have different names');
});
