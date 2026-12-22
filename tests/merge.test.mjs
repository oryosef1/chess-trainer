// The merge of two devices' progress (js/merge.js): cards, deck items, settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { same, cardWins, mergeCards, itemWins, mergeItem, mergeMeta } from '../js/merge.js';

const T0 = 1_700_000_000_000;
const card = (last, reps = 1, extra = {}) => ({ S: 3, D: 5, due: '2026-12-25', reps, lapses: 0, learnedAt: T0, ...(last ? { last } : {}), ...extra });

test('cards: the one reviewed later wins, a card only one side has is kept', () => {
  const ours = { a: card(T0 + 1000), b: card(T0 + 5000), onlyOurs: card(T0 + 2000) };
  const theirs = { a: card(T0 + 9000, 2), b: card(T0 + 2000), onlyTheirs: card(T0 + 3000, 0) };
  const m = mergeCards(ours, theirs);
  assert.equal(m.a.last, T0 + 9000, 'reviewed later on the other device');
  assert.equal(m.b.last, T0 + 5000, 'graded here');
  assert.ok(m.onlyOurs && m.onlyTheirs);
  assert.deepEqual(Object.keys(m).sort(), ['a', 'b', 'onlyOurs', 'onlyTheirs']);
  assert.equal(ours.a.last, T0 + 1000, 'the inputs are not changed');
});
test('cards: a tie goes to more reviews, then to the card learned earlier (a fresh one from a stale start loses)', () => {
  assert.ok(cardWins(card(T0, 3), card(T0, 2)));
  const fresh = { ...card(0, 0), learnedAt: T0 + 99999 }, real = card(0, 0);
  assert.ok(cardWins(real, fresh) && !cardWins(fresh, real));
  assert.equal(mergeCards({ x: fresh }, { x: real }).x.learnedAt, T0);
  assert.ok(cardWins(card(T0 + 1), undefined) && !cardWins(undefined, card(T0)));
});
test('cards: merging the same maps changes nothing', () => {
  const m = { a: card(T0 + 1), b: card(T0 + 2) };
  assert.ok(same(mergeCards(m, m), m));
});
test('deck items: the later graded wins, ours on a tie, a retired one beats an equal live one', () => {
  const a = { id: 'x', last: T0 + 5, step: 1, reps: 1 }, b = { id: 'x', last: T0 + 9, step: 2, reps: 2 };
  assert.equal(mergeItem(a, b), b); assert.equal(mergeItem(b, a), b); assert.equal(mergeItem(a, { ...a }).last, a.last);
  assert.ok(itemWins({ ...a, retired: true }, a) && !itemWins(a, { ...a, retired: true }));
  assert.ok(itemWins(a, undefined));
});
test('settings: a field only one side changed takes that side (three-way)', () => {
  const base = { a: 1, look: 'club', list: ['x'] };
  assert.deepEqual(mergeMeta(base, { ...base, a: 2 }, base), { ...base, a: 2 });
  assert.deepEqual(mergeMeta(base, base, { ...base, look: 'arcade' }), { ...base, look: 'arcade' });
  const t = { ...base }; delete t.list; assert.ok(!('list' in mergeMeta(base, base, t)), 'a field the other side removed');
});
test('settings: xp is both devices work, the day follows the later day', () => {
  const base = { xp: { total: 900, day: '2026-12-20', today: 5 } };
  const m = mergeMeta(base, { xp: { total: 910, day: '2026-12-20', today: 15 } }, { xp: { total: 1500, day: '2026-12-20', today: 50 } });
  assert.deepEqual(m.xp, { total: 1510, day: '2026-12-20', today: 60 });
  const m2 = mergeMeta(base, { xp: { total: 910, day: '2026-12-20', today: 15 } }, { xp: { total: 1500, day: '2026-12-21', today: 40 } });
  assert.equal(m2.xp.total, 1510); assert.equal(m2.xp.day, '2026-12-21'); assert.equal(m2.xp.today, 40);
});
test('settings: per-day and per-id maps merge key by key, id lists join, bests keep the better, counters add', () => {
  const base = { hist: { '2026-12-01': { n: 1 } }, converted: ['a'], rush: { r3: 5, runs: 2 }, puz: { rating: 1200, games: 10, solved: 7, seen: ['p1'] }, devs: { c1: { shown: 1 } } };
  const ours = { hist: { '2026-12-01': { n: 1 }, '2026-12-02': { n: 4 } }, converted: ['a', 'y'], rush: { r3: 8, runs: 3 }, puz: { rating: 1250, games: 12, solved: 8, seen: ['p1', 'p2'] }, devs: { c1: { shown: 2 } } };
  const theirs = { hist: { '2026-12-01': { n: 1 }, '2026-12-03': { n: 2 } }, converted: ['a', 'x'], rush: { r3: 6, runs: 4 }, puz: { rating: 1300, games: 15, solved: 11, seen: ['p1', 'p3'] }, devs: { c1: { shown: 1 }, c9: { shown: 1 } } };
  const m = mergeMeta(base, ours, theirs);
  assert.deepEqual(Object.keys(m.hist).sort(), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual([...m.converted].sort(), ['a', 'x', 'y']);
  assert.equal(m.rush.r3, 8); assert.equal(m.rush.runs, 5);
  assert.equal(m.puz.games, 17); assert.equal(m.puz.solved, 12); assert.equal(m.puz.rating, 1250, 'a rating both changed stays ours');
  assert.deepEqual([...m.puz.seen].sort(), ['p1', 'p2', 'p3']);
  assert.equal(m.devs.c1.shown, 2); assert.ok(m.devs.c9);
});
test('settings: today\'s record of the later day wins, the same day merges', () => {
  const base = { daily: { date: '2026-12-20', newPos: 1 } };
  assert.equal(mergeMeta(base, { daily: { date: '2026-12-20', newPos: 3 } }, { daily: { date: '2026-12-21', newPos: 0 } }).daily.date, '2026-12-21');
  const same1 = mergeMeta(base, { daily: { date: '2026-12-20', newPos: 3 } }, { daily: { date: '2026-12-20', newPos: 5 } });
  assert.equal(same1.daily.date, '2026-12-20');
});
test('settings: no base known (null): both sides kept where they differ', () => {
  const m = mergeMeta(null, { converted: ['y'], xp: { total: 10 } }, { converted: ['x'], xp: { total: 20 } });
  assert.deepEqual([...m.converted].sort(), ['x', 'y']);
  assert.equal(m.xp.total, 20, 'xp without a base is the larger, never the sum of two copies of one history');
});
test('settings: a day keeps the earlier time its learning was done (the streak, js/day.js)', () => {
  const m = mergeMeta(null, { learnDays: { '2026-12-22': 900, '2026-12-21': 5 } }, { learnDays: { '2026-12-22': 400, '2026-12-20': 7 } });
  assert.deepEqual(m.learnDays, { '2026-12-22': 400, '2026-12-21': 5, '2026-12-20': 7 });
});
