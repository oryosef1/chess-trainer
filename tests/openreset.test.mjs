// Starting an opening over (js/openreset.js): what is dropped, what is kept, the 90 days, and two devices' reset records (js/merge.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spare, takes, splitOld, keepDoc, readDoc, expired, isOld, undoId, cutAt, SKEW_MS, KEEP_DAYS, T } from '../js/openreset.js';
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
test('the sheet\'s words and the line\'s menu item have Hebrew; the file is in the service worker\'s list', async () => {
  await loadHe();
  for (const s of Object.values(T)) assert.ok(hasHebrew(s), s);
  assert.ok(hasHebrew('I remember it: play it from memory'));
  assert.ok(!hasHebrew('No such sentence here'));
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'./js/openreset.js'"));
});

/* ---- lines switched off when the opening is started over (the Alapin) stay ---- */
const { WPIECES } = await import('../js/white.js');
const { buildRegistry } = await import('../js/cards.js');
const { mergeCards } = await import('../js/merge.js');
const off = WPIECES.filter(P => /^w-al-/.test(P.id)), on = WPIECES.filter(P => !off.includes(P)), offIds = off.map(P => P.id);
const idsOf = lines => (lines.length ? [...buildRegistry({ key: 'white', side: 'w', P: lines }).cards.keys()] : []);
const all = () => Object.fromEntries(idsOf(WPIECES).map(id => [id, card(AT - 9, AT - 5)]));

test('a switched-off opening keeps its lines and every card of theirs, a shared one too', () => {
  assert.ok(off.length > 3 && on.length > 3);
  const own = new Set(idsOf(off)), shared = idsOf(on).filter(id => own.has(id));
  assert.ok(shared.length >= 1, 'the first move is shared');
  const r = { at: AT, keep: spare(off, null, () => false) };
  assert.deepEqual(r.keep, offIds);
  // whether it is still switched off (lines = the others and then it) or back on (one list): the same is taken
  for (const lines of [[...on, ...off], WPIECES]) {
    const t = takes(lines, r, idsOf);
    assert.deepEqual(t.lines.map(P => P.id).sort(), on.map(P => P.id).sort());
    const { map, gone } = splitOld(all(), t.ids, AT);
    assert.deepEqual(Object.keys(map).sort(), [...own].sort(), 'what is left is what the switched-off lines use');
    assert.equal(Object.keys(gone).length + Object.keys(map).length, Object.keys(all()).length);
  }
  // a record without the list (made before this rule) takes everything, as it did, so that Undo's copy and the progress agree
  const old = takes(WPIECES, { at: AT }, idsOf);
  assert.equal(old.lines.length, WPIECES.length);
  assert.deepEqual(splitOld(all(), old.ids, AT).map, {});
});

test('a second reset leaves what the one before took, and spares what was learned again', () => {
  assert.deepEqual(spare(off, { at: AT }, () => false), [], 'taken, nothing learned again');
  assert.deepEqual(spare(off, { at: AT }, P => P.id === offIds[1]), [offIds[1]]);
  assert.deepEqual(spare(off, { at: AT, keep: [offIds[0]] }, () => false), [offIds[0]]);
  assert.deepEqual(spare(undefined, null, () => true), []);
});

test('the list goes with the record through a merge, and the other device\'s cards of those lines stay', () => {
  const r = { white: { at: AT, keep: offIds } };
  for (const [o, t] of [[r, {}], [{}, r], [r, { white: { at: AT - 9 } }], [r, { white: { ...r.white, undone: true } }]]) assert.deepEqual(mergeMeta({ opReset: {} }, { opReset: o }, { opReset: t }).opReset.white.keep, offIds);
  const stale = all(), here = splitOld(all(), takes(WPIECES, r.white, idsOf).ids, AT).map;
  const merged = splitOld(mergeCards(here, stale), takes(WPIECES, r.white, idsOf).ids, AT).map;
  assert.deepEqual(Object.keys(merged).sort(), idsOf(off).sort());
});

test('the reset\'s time: a clock that runs fast does not take what is learned afterwards, and older cards sent later still go', () => {
  const real = Date.UTC(2026, 0, 10, 12), H = 3600e3, DAY = 864e5;
  const old = { learnedAt: real - 9 * DAY }, later = { learnedAt: real + 60e3 };
  const at = cutAt([old], null, real + 3 * H); // (the device that starts over is 3 hours ahead)
  assert.ok(isOld(old, at) && !isOld(later, at));
  assert.ok(isOld({ learnedAt: real - 2 * DAY }, at), 'learned on another device and not sent yet');
  const fresh = { learnedAt: real - H };
  assert.ok(isOld(fresh, cutAt([old, fresh], null, real)), 'what was learned an hour ago goes too');
  const none = cutAt([], null, real); // (an opening with no card yet)
  assert.equal(none, real - SKEW_MS);
  assert.ok(isOld(old, none) && !isOld(later, none));
  assert.equal(cutAt([old], { at: real + 5 * H, undone: true }, real), real + 5 * H + 1, 'later than the record before it, which would win otherwise');
  const merged = mergeMeta({ opReset: {} }, { opReset: { w: { at: none } } }, { opReset: { w: { at: none - DAY, undone: true } } });
  assert.equal(merged.opReset.w.at, none);
});
