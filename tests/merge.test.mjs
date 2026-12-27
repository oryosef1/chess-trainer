// The merge of two devices' progress (js/merge.js): cards, deck items, settings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { review } from '../js/cards.js';
import { same, equalDoc, cardWins, mergeCards, itemWins, mergeItem, mergeMeta, mergeReview } from '../js/merge.js';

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
test('reviews: the steps of both devices count, and a finished one stays finished', () => {
  const a = { id: 'g', flags: {}, done: false, sum: true, seen: [3, 9] }, b = { id: 'g', flags: { 5: 1 }, done: true, at: 70, seen: [5, 3], v: 1 };
  assert.deepEqual(mergeReview(a, b), { id: 'g', flags: { 5: 1 }, done: true, sum: true, seen: [3, 5, 9], at: 70, v: 1 });
  const c = { ...b, seen: [9, 5], at: 60 }; assert.ok(equalDoc(mergeReview(b, c), mergeReview(c, b)), 'either way round the same review');
  assert.ok(mergeReview(b, a).done && mergeReview(b, a).at === 70 && mergeReview(b, a).sum);
  assert.ok(equalDoc(mergeReview(b, b), b));
  assert.deepEqual(mergeReview(undefined, b), b);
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

// preps (S.meta.preps): one record per id; the answer after the game is the later one's
const prep = (id, over = {}) => ({ id, name: 'Club player', at: T0, date: '2026-12-01', dismissed: false, parts: [{ side: 'w', lines: [{ san: ['e4'] }] }], wrong: {}, ...over });
test('preps: two devices answer differently: the later answer wins, whichever side and whatever the base', () => {
  const base = { preps: [prep('p1')] };
  const keep = { preps: [prep('p1', { answer: 'keep', answerAt: T0 + 100, date: null })] };
  const away = { preps: [prep('p1', { answer: 'away', answerAt: T0 + 200 })] };
  for (const [o, t] of [[keep, away], [away, keep]]) for (const b of [base, null, keep]) {   // (keep as base: the other device answered again, later)
    const m = mergeMeta(b, o, t).preps;
    assert.equal(m.length, 1, 'one record, not two');
    assert.equal(m[0].answer, 'away'); assert.equal(m[0].answerAt, T0 + 200); assert.equal(m[0].date, '2026-12-01');
  }
  const back = { preps: [prep('p1', { answer: 'keep', answerAt: T0 + 300, date: null })] };   // brought back later
  for (const [o, t] of [[back, away], [away, back]]) {
    const m = mergeMeta(base, o, t).preps[0];
    assert.equal(m.answer, 'keep'); assert.equal(m.date, null);
  }
  assert.equal(away.preps[0].answer, 'away', 'the inputs are not changed');
});
test('preps: an answer one side does not know about stays; each side\'s other changes stay; a new game date asks again', () => {
  const base = { preps: [prep('p1')] };
  const ours = { preps: [prep('p1', { answer: 'away', answerAt: T0 + 100 })] };
  const theirs = { preps: [prep('p1', { drilled: '2026-12-21', spars: [{ at: T0 + 5 }] })] };
  const m = mergeMeta(base, ours, theirs).preps[0];
  assert.equal(m.answer, 'away'); assert.equal(m.drilled, '2026-12-21'); assert.equal(m.spars.length, 1);
  const dated = { preps: [prep('p1', { answer: null, answerAt: T0 + 500, date: '2027-01-05' })] };
  const n = mergeMeta(base, ours, dated).preps[0];
  assert.equal(n.answer, null); assert.equal(n.date, '2027-01-05');
});
test('preps: both lists join by id, a deleted one stays deleted, at most 12, newest first', () => {
  const base = { preps: [prep('p1'), prep('p2')] };
  const ours = { preps: [prep('p3', { at: T0 + 3 }), prep('p1')] };                          // p2 deleted here
  const theirs = { preps: [prep('p4', { at: T0 + 4 }), prep('p1', { answer: 'keep', answerAt: T0 + 9, date: null }), prep('p2')] };
  const m = mergeMeta(base, ours, theirs).preps;
  assert.deepEqual(m.map(p => p.id), ['p4', 'p3', 'p1']);
  assert.equal(m[2].answer, 'keep');
  const many = k => ({ preps: Array.from({ length: 10 }, (_, i) => prep(k + i, { at: T0 + i })) });
  assert.equal(mergeMeta(null, many('a'), many('b')).preps.length, 12);
});
test('deck items: the surprise of a deleted put-away prep stays put away', () => {
  const item = { id: 's', kind: 'sur', reps: 0, lapses: 0, step: -1 };
  assert.equal(mergeItem(item, { ...item, off: true }).off, true);
  assert.equal(mergeItem({ ...item, off: true }, item).off, true);
});

// The switch that put the Alapin out of the daily plan (S.meta.alapinOn: present when on, deleted when off) and the cards of both its lines and
// the Open Sicilian's, which are one tree's map
test('the Alapin switch: switched on one device while the other still holds the old copy and works on', () => {
  const base = { xp: { total: 900, day: '2026-12-22', today: 0 } };
  const on = { ...base, alapinOn: true, xp: { total: 910, day: '2026-12-22', today: 10 } };
  const stale = { ...base, xp: { total: 905, day: '2026-12-22', today: 5 } };
  for (const [ours, theirs] of [[on, stale], [stale, on]]) {
    const m = mergeMeta(base, ours, theirs);
    assert.equal(m.alapinOn, true);
    assert.equal(m.xp.total, 915, 'the work of both');
  }
});
test('the Alapin switch: switched off (the field deleted) on one device, the other unchanged but busy, it stays off', () => {
  const base = { alapinOn: true, xp: { total: 900 } };
  const off = { xp: { total: 910 } }, busy = { alapinOn: true, xp: { total: 905 } };
  for (const [ours, theirs] of [[off, busy], [busy, off]]) {
    const m = mergeMeta(base, ours, theirs);
    assert.ok(!('alapinOn' in m));
    assert.equal(m.xp.total, 915);
  }
  assert.equal(mergeMeta({}, { alapinOn: true }, { alapinOn: true }).alapinOn, true, 'switched on on both');
});
test('the Alapin switch: the cards of the parked lines and of the new ones are all kept', () => {
  const m = mergeCards({ alapin: card(T0 + 1000, 4), najdorf: card(T0 + 2000) }, { alapin: card(T0 + 9000, 5), other: card(T0 + 3000) });
  assert.deepEqual(Object.keys(m).sort(), ['alapin', 'najdorf', 'other']);
  assert.equal(m.alapin.reps, 5);
});

// An app that stayed open compares the settings the server has with the ones it knows, to tell whether anything was saved elsewhere
test('the settings are compared whatever the order of their keys', () => {
  const a = { xp: { total: 900, day: '2026-12-22' }, seen: [1, 2], preps: [{ id: 'p', at: 1 }] };
  const b = { preps: [{ at: 1, id: 'p' }], seen: [1, 2], xp: { day: '2026-12-22', total: 900 } };
  assert.ok(equalDoc(a, b) && !same(a, b));
  assert.ok(!equalDoc(a, { ...b, seen: [2, 1] }), 'the order of a list is its content');
  assert.ok(!equalDoc(a, { ...b, deckAt: 5 }));
  assert.ok(equalDoc({}, {}) && !equalDoc({}, { v: 1 }));
});
test('the stamp of the last deck write: the later one stays, whichever device merges', () => {
  assert.equal(mergeMeta({ deckAt: 1 }, { deckAt: 5 }, { deckAt: 9 }).deckAt, 9);
  assert.equal(mergeMeta({ deckAt: 1 }, { deckAt: 9 }, { deckAt: 5 }).deckAt, 9);
});

test('settings: the place in a lesson taken in parts: the furthest step and every answered step of both devices; a finished lesson stays forgotten', () => {
  const at = (step, by) => ({ lessonAt: { finish: { step, by } } });
  const m = mergeMeta(at(8, { 2: { f: 1 } }), at(16, { 2: { f: 1 }, 9: { f: 0 } }), at(12, { 2: { f: 1 }, 10: { f: 1 } }));
  assert.deepEqual(m.lessonAt.finish, { step: 16, by: { 2: { f: 1 }, 9: { f: 0 }, 10: { f: 1 } } });
  assert.equal(mergeMeta(at(8, {}), { lessonAt: {} }, at(8, {})).lessonAt.finish, undefined);
});

// js/app.js applyJournal puts a kept card state over a newer one: every change of a card is a review with a later `last`, so the old one never shows
test('cards: merging any earlier state of a card with a later one gives the later one', () => {
  for (let run = 0; run < 200; run++) {
    let x = run + 1; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
    let c = { S: 1, D: 5, due: '2026-01-01', reps: 0, lapses: 0, learnedAt: T0 };
    const states = [c];
    for (let i = 0, now = T0; i < 8; i++) {
      now += 1 + Math.floor(rnd() * 3 * 864e5);
      states.push(c = review(c, rnd() < 0.5 ? 1 : 3, { today: new Date(now).toISOString().slice(0, 10), now, id: 'a', dueToday: rnd() < 0.3 }));
    }
    states.forEach((old, i) => states.slice(i).forEach(later => {
      assert.deepEqual(mergeCards({ a: old }, { a: later }).a, later);
      assert.deepEqual(mergeCards({ a: later }, { a: old }).a, later);
    }));
  }
});

test('a review keeps what each device answered right (rev.right), and an older copy without it loses nothing', () => {
  const a = { id: 'g', seen: [3], right: [3] }, b = { id: 'g', seen: [9], right: [9] };
  assert.deepEqual(mergeReview(a, b).right, [3, 9]);
  assert.ok(equalDoc(mergeReview(a, b), mergeReview(b, a)), 'either way round');
  assert.deepEqual(mergeReview({ id: 'g' }, b).right, [9]);
  assert.deepEqual(mergeReview(b, { id: 'g' }).right, [9]);
});
