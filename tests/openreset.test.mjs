// Starting an opening over (js/openreset.js): what is dropped, what is kept, the 90 days, and two devices' reset records (js/merge.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitOld, keepDoc, readDoc, expired, isOld, undoId, KEEP_DAYS, T } from '../js/openreset.js';
import { mergeMeta } from '../js/merge.js';
import { loadHe, hasHebrew } from '../js/i18n.js';

const AT = 1_700_000_000_000, card = (learnedAt, last) => ({ S: 3, D: 5, due: '2026-12-25', reps: 1, lapses: 0, learnedAt, ...(last ? { last } : {}) });

test('old is learned at or before the reset, even when it was reviewed after it (a device that had not heard of the reset)', () => {
  assert.ok(isOld(card(AT - 1), AT) && isOld(card(AT), AT) && isOld(card(AT - 1, AT + 5000), AT) && isOld({ due: 'x' }, AT));
  assert.ok(!isOld(card(AT + 1), AT) && !isOld(undefined, AT));
});
test('splitOld drops the tree\'s own old cards only, and changes nothing it was given', () => {
  const cards = { a: card(AT - 9), b: card(AT + 9), other: card(AT - 9) }, copy = structuredClone(cards);
  const { map, gone } = splitOld(cards, ['a', 'b', 'never'], AT);
  assert.deepEqual(Object.keys(map), ['b', 'other']); assert.deepEqual(Object.keys(gone), ['a']);
  assert.deepEqual(cards, copy);
});
test('the kept document gives back the lines and cards; a second reset keeps what the first one kept', () => {
  const one = keepDoc({ key: 'caro', at: AT, cards: { a: card(AT - 9, AT - 5), b: card(AT - 8) }, items: [{ id: 'k-1', piece: '1' }, { id: 'k-2', piece: '2' }] });
  assert.equal(one.id, undoId('caro')); assert.equal(one.kind, 'opundo'); assert.equal(typeof one.json, 'string');
  assert.ok(!('due' in one) && !('learnedAt' in one), 'no review list or count may take it for an item');
  const two = readDoc(keepDoc({ key: 'caro', at: AT + 50, cards: { a: card(AT + 9) }, items: [{ id: 'k-1', piece: '1', learnedAt: AT + 9 }], prev: one }));
  assert.deepEqual(two.items.map(x => x.id).sort(), ['k-1', 'k-2']); assert.deepEqual(Object.keys(two.cards).sort(), ['a', 'b']);
  assert.equal(two.cards.a.last, AT - 5, 'the reviewed card is worth more than the one just learned');
  assert.deepEqual(readDoc({ json: '{broken' }), { cards: {}, items: [] });
});
test('kept for 90 days', () => {
  const d = keepDoc({ key: 'caro', at: AT, cards: {}, items: [] });
  assert.ok(!expired(d, AT + (KEEP_DAYS - 1) * 864e5) && expired(d, AT + (KEEP_DAYS + 1) * 864e5));
  assert.ok(!expired({ kind: 'caro2', last: 1 }, AT));
});
test('two devices: the later reset wins whole, bringing the same one back wins over not, and one side\'s record is kept', () => {
  const m = (b, o, t) => mergeMeta({ opReset: b }, { opReset: o }, { opReset: t }).opReset;
  const r = { caro: { at: AT, start: AT - 500 } }, undone = { caro: { at: AT, start: AT - 500, undone: true } }, later = { caro: { at: AT + 9, start: AT - 500 } };
  assert.deepEqual(m({}, r, {}), r); assert.deepEqual(m({}, {}, r), r);
  assert.deepEqual(m(r, r, undone), undone); assert.deepEqual(m(r, undone, r), undone);
  assert.deepEqual(m(r, undone, later), later); assert.deepEqual(m(r, later, undone), later);
  assert.deepEqual(m({}, r, { white: { at: AT } }), { ...r, white: { at: AT } });
});
test('the sheet\'s words have Hebrew; the file is in the service worker\'s list', async () => {
  await loadHe();
  for (const s of Object.values(T)) assert.ok(hasHebrew(s), s);
  assert.ok(!hasHebrew('No such sentence here'));
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'./js/openreset.js'"));
});
