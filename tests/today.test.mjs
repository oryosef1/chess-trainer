// Today as a plan, not a wall (docs/specs/2026-12-19-today-plan.md): the pure parts in js/plan.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, BLOCKS, START_PACE, KIND_BLOCK, planCap, capList, blockTasks, blockLeft, treeNewCap, deepWaits, newLessonsLeft, placeLessons, lessonKind, ratedGate, PLACE_N, NEW_LESSONS_DAY, PREP_MAX, prepWontFit, placedLessons, PLACE_PER, reviewsItself } from '../js/plan.js';

const by = (p, id) => p.blocks.find(b => b.id === id);
const sum = p => p.blocks.reduce((a, b) => a + b.minutes, 0);
const full = () => ({
  calc: [{ id: 'bc', kind: 'bc', n: 10 }, { id: 'calc', kind: 'calc', n: 30 }, { id: 'calcnew', kind: 'calc', open: true }],
  tactics: [{ id: 'missed', kind: 'missed', n: 60 }, { id: 'weak', kind: 'puzzle', n: 20 }, { id: 'rating', kind: 'puzzle', open: true }],
  games: [{ id: 'last', kind: 'review', n: 1, urgent: true, first: true }, { id: 'games', kind: 'review', n: 12 }, { id: 'pos', kind: 'position', n: 40 }],
  endgames: [{ id: 'eg', kind: 'endgame', n: 3 }, { id: 'trd', kind: 'trd', n: 12 }, { id: 'rookend', kind: 'rookend', n: 1 }],
  lesson: [{ id: 'lesson', kind: 'lesson', n: 3 }, { id: 'lessonnew', kind: 'lessonpz', n: 2 }],
  openings: [{ id: 'cards', kind: 'card', n: 400 }, { id: 'sur', kind: 'card', n: 6, urgent: true }, { id: 'new', kind: 'newmove', n: 10 }],
  play: [{ id: 'coach', kind: 'coach', open: true }],
});

test('D3 (9): the blocks in order: calc, tactics, games, endgames, lesson, openings, play', () => {
  assert.deepEqual(BLOCKS.map(b => b.id), ['calc', 'tactics', 'games', 'endgames', 'lesson', 'openings', 'play']);
  for (const h of [3, 4, 5, 6]) {
    const ids = plan({ hours: h, queues: full() }).blocks.filter(b => b.minutes).map(b => b.id);
    assert.deepEqual(ids, BLOCKS.map(b => b.id).filter(id => ids.includes(id)), `${h} h`);
  }
});

test('D3 (3, 11): Openings at most 30 minutes, Endgames at most 30', () => {
  assert.equal(BLOCKS.find(b => b.id === 'openings').max, 30);
  assert.equal(BLOCKS.find(b => b.id === 'endgames').max, 30);
  for (const h of [2, 3, 4, 5, 6]) {
    const p = plan({ hours: h, queues: full() });
    assert.ok(by(p, 'openings').minutes <= 30, `${h} h openings ${by(p, 'openings').minutes}`);
    assert.ok(by(p, 'endgames').minutes <= 30, `${h} h endgames ${by(p, 'endgames').minutes}`);
  }
  assert.equal(by(plan({ hours: 6, queues: full() }), 'endgames').minutes, 30, 'the due trade-or-keep items and the rook ending fill it');
});

test('D3 (3): the Openings floor: up to 10 minutes on days of 2 hours or more, never under 2 hours, never more than the cards need', () => {
  for (const h of [2, 3, 4]) { const p = plan({ hours: h, queues: full() }); assert.ok(by(p, 'openings').minutes >= 10, `${h} h: ${by(p, 'openings').minutes}`); assert.ok(sum(p) <= h * 60, `${h} h sum ${sum(p)}`); }
  assert.equal(by(plan({ hours: 1, queues: full() }), 'openings').minutes, 0);
  const q = full(); q.openings = [{ id: 'cards', kind: 'card', n: 9 }];   // 3 minutes of cards
  const p = plan({ hours: 2, queues: q });
  assert.ok(by(p, 'openings').minutes <= 15 && by(p, 'openings').entries[0].planned === 9, JSON.stringify(by(p, 'openings')));
  const none = full(); none.openings = [{ id: 'cards', kind: 'card', n: 0 }];
  assert.equal(by(plan({ hours: 2, queues: none }), 'openings').minutes, 0, 'nothing due: no floor');
});

test('D2: the count Today shows is the count the session takes, for any queues', () => {
  let seed = 7; const rnd = k => { seed = (seed * 16807) % 2147483647; return seed % k; };
  for (let t = 0; t < 200; t++) {
    const q = full();
    for (const b of Object.values(q)) for (const e of b) if (!e.open) e.n = rnd(e.kind === 'card' ? 500 : 60);
    const p = plan({ hours: [0.5, 1, 2, 3, 4, 5, 6][rnd(7)], queues: q, mustDos: rnd(2) ? [{ id: 'must:x', block: 'tactics', kind: 'puzzle', n: rnd(12) + 1 }] : [] });
    for (const b of p.blocks) for (const e of b.entries) {
      const cap = planCap(e);
      if (e.open || e.planned === 0) { assert.equal(cap, null); continue; }
      assert.equal(cap.n, e.planned); assert.equal(cap.n + cap.waiting, e.n);
      const queue = Array.from({ length: e.n }, (_, i) => i);
      assert.equal(capList(queue, cap).length, e.planned, `${e.id}: the session's list is the planned count`);
    }
  }
  assert.deepEqual(capList([1, 2, 3], null), [1, 2, 3], 'outside the plan a session is unchanged');
});

test('D1: a block line counts its tasks; Continue counts its planned items left', () => {
  const p = plan({ hours: 5, queues: full() }), c = by(p, 'calc');
  assert.equal(blockTasks(c), c.entries.filter(e => (e.open ? e.minutes >= 5 : e.planned > 0)).length);
  assert.ok(blockTasks(c) >= 1);
  assert.equal(blockLeft(c), c.entries.reduce((a, e) => a + (e.open ? 0 : e.planned), 0));
  assert.equal(blockTasks({ entries: [{ open: true, minutes: 4 }, { planned: 0 }, { planned: 3 }] }), 1);
});

test('D3 (3): 10 new moves a day while a tree is under 30 days old; his setting after', () => {
  assert.equal(treeNewCap({ limit: 25, ageDays: 0 }), 10);
  assert.equal(treeNewCap({ limit: 25, ageDays: 29 }), 10);
  assert.equal(treeNewCap({ limit: 25, ageDays: 30 }), 25);
  assert.equal(treeNewCap({ limit: 15, ageDays: 40 }), 15);
  assert.equal(treeNewCap({ limit: 5, ageDays: 3 }), 5, 'his setting, if lower');
  assert.equal(treeNewCap({ limit: 0, ageDays: 3 }), 0, 'a pile of due moves: none');
});

test('D4: a dated prep paces its new moves to the game, at most 40 a day, the day before the game kept for review', () => {
  assert.equal(PREP_MAX, 40);
  assert.equal(treeNewCap({ daysLeft: 3, left: 63 }), 32, '63 moves, game in 3 days: 32 a day for 2 days');
  assert.equal(prepWontFit({ daysLeft: 3, left: 63 }), 0, 'they all fit');
  assert.equal(treeNewCap({ daysLeft: 2, left: 63 }), 40, 'game in 2 days: 40, not 63');
  assert.equal(prepWontFit({ daysLeft: 2, left: 63 }), 23, '"23 won\'t fit before the game"');
  assert.equal(prepWontFit({ daysLeft: 1, left: 63 }), 63, 'the day before the game: none fits');
  assert.equal(prepWontFit({ daysLeft: null, left: 63 }), 0, 'no game date: nothing is late');
  assert.equal(treeNewCap({ daysLeft: 1, left: 63 }), 0, 'the day before the game: review');
  assert.equal(treeNewCap({ daysLeft: 0, left: 63 }), 0, 'the day of the game');
  assert.equal(treeNewCap({ daysLeft: 10, left: 63 }), 7);
  assert.equal(treeNewCap({ daysLeft: 4, left: 200 }), 40, 'never over 40 a day');
  assert.equal(treeNewCap({ daysLeft: 5, left: 0 }), 0);
});

test('D4: the prep\'s new moves come first in Openings and the minutes still fit the day', () => {
  const q = () => { const x = full(); x.openings = [{ id: 'prepnew', kind: 'newmove', n: 32 }, ...x.openings.filter(e => e.id !== 'new')]; return x; };
  for (const h of [2, 3, 4, 5, 6]) {
    const p = plan({ hours: h, queues: q(), maxes: { openings: 42 } }), o = by(p, 'openings');
    assert.equal(o.entries[0].id, 'prepnew');
    assert.ok(sum(p) <= h * 60, `${h} h: ${sum(p)}`);
    assert.ok(o.minutes <= 42, `${h} h: openings ${o.minutes}`);
    const cards = o.entries.find(e => e.id === 'cards');
    if (cards.planned > 0) assert.equal(o.entries[0].planned, 32, `${h} h: the cards are planned only after the prep's 32 moves`);
  }
  const p5 = plan({ hours: 5, queues: q(), maxes: { openings: 42 } });
  assert.equal(by(p5, 'openings').entries[0].planned, 32, '5 h: all 32 fit');
  const p4 = plan({ hours: 4, queues: q(), maxes: { openings: 42 } });
  assert.ok(by(p4, 'openings').entries[0].planned < 32, '4 h: the day is full, the prep gets the Openings minutes there are');
  assert.ok(by(p4, 'openings').entries[0].planned >= 10);
});

test('D4: a game in 2 days, 40 prep moves today: a 6-hour day fits them all; a 1-hour day has no room (the line says so) and stays within its hour', () => {
  const q = () => { const x = full(); x.openings = [{ id: 'prepnew', kind: 'newmove', n: 40 }, ...x.openings.filter(e => e.id !== 'new')]; return x; };
  const p6 = plan({ hours: 6, queues: q(), maxes: { openings: 50 } }), o6 = by(p6, 'openings');
  assert.equal(o6.entries[0].id, 'prepnew'); assert.equal(o6.entries[0].planned, 40, JSON.stringify(o6.entries[0]));
  assert.ok(o6.minutes <= 50 && sum(p6) <= 360, `6 h: openings ${o6.minutes}, day ${sum(p6)}`);
  const p1 = plan({ hours: 1, queues: q(), maxes: { openings: 50 } }), o1 = by(p1, 'openings');
  assert.ok(o1.entries[0].planned < o1.entries[0].n, '1 h: the prep does not fit ("Prep needs ~40 min; your day is full")');
  assert.ok(sum(p1) <= 60, `1 h: ${sum(p1)}`);
});

test('D3 (3): a line starting past ply 20 waits until his games reach where it starts', () => {
  assert.equal(deepWaits({ from: 20, reached: 0 }), true);
  assert.equal(deepWaits({ from: 24, reached: 3 }), false);
  assert.equal(deepWaits({ from: 19, reached: 0 }), false);
  assert.equal(deepWaits({ from: 30, reached: 0, exempt: true }), false, 'a prep tree');
});

test('D3 (8): at most 2 new lessons a day; the placement test picks 5 untouched lessons of puzzles from the basic tracks', async () => {
  assert.equal(NEW_LESSONS_DAY, 2); assert.equal(PLACE_N, 5);
  assert.equal(newLessonsLeft(undefined), 2); assert.equal(newLessonsLeft(1), 1); assert.equal(newLessonsLeft(2), 0); assert.equal(newLessonsLeft(5), 0);
  const { LESSONS } = await import('../js/lessons.js');
  const none = placeLessons(LESSONS, () => false);
  assert.equal(none.length, 5);
  for (const L of none) { assert.ok(L.theme, L.id); assert.ok(['Tactics', 'Mating patterns'].includes(L.track), L.track); }
  const done = new Set(LESSONS.filter(L => L.theme).slice(0, 24).map(L => L.id));
  assert.ok(placeLessons(LESSONS, L => done.has(L.id)).length < 5, 'most of them touched: no test');
  assert.equal(PLACE_PER, 2);
  assert.deepEqual(placedLessons([{ lesson: 'fork', ok: true }, { lesson: 'pin', ok: true }, { lesson: 'fork', ok: true }, { lesson: 'pin', ok: false }]), ['fork'], 'placed only after 2 first-try solves of its theme');
  assert.deepEqual(placedLessons([{ lesson: 'fork', ok: true }]), [], 'one lucky solve places nothing');
  assert.equal(lessonKind({ theme: 'fork' }), 'lessonpz'); assert.equal(lessonKind({ kind: 'threat' }), 'lesson');
  assert.equal(START_PACE.lessonpz, 600); assert.equal(START_PACE.lesson, 1500);
  assert.equal(KIND_BLOCK.lessonpz, 'lesson'); assert.equal(KIND_BLOCK.place, 'lesson');
  assert.equal(KIND_BLOCK.trd, 'endgames'); assert.equal(KIND_BLOCK.rookend, 'endgames'); assert.equal(KIND_BLOCK.bctac, 'tactics'); assert.equal(KIND_BLOCK.prepspar, 'openings');
});

test('D3 (10): rated games: no cap of 3, the next game waits for the review of the last one; the break and the 2-loss stop hold', () => {
  const now = 1e12;
  assert.deepEqual(ratedGate({ rules: true, now }), { done: false, wait: false, why: '' }, 'a 4th game is fine once the last one is reviewed');
  assert.equal(ratedGate({ rules: true, lastUnreviewed: true, now }).why, 'review');
  assert.equal(ratedGate({ rules: true, lastUnreviewed: true, now }).wait, true);
  assert.equal(ratedGate({ rules: true, breakUntil: now + 60e3, lastUnreviewed: true, now }).why, 'break');
  assert.equal(ratedGate({ rules: true, breakUntil: now - 60e3, now }).why, '');
  assert.deepEqual(ratedGate({ rules: true, lossRun: 2, lastUnreviewed: true, now }), { done: true, wait: false, why: 'stop' });
  assert.equal(ratedGate({ rules: true, mustLeft: 1, now }).why, 'must');
  assert.deepEqual(ratedGate({ rules: false, lossRun: 3, lastUnreviewed: true, now }), { done: false, wait: false, why: '' }, 'rules off: nothing waits');
  // a game under 10 moves, or abandoned or aborted, reviews itself: it never holds the next game back
  const san = n => Array.from({ length: n }, () => 'e4');
  assert.equal(reviewsItself({ san: san(19) }), true); assert.equal(reviewsItself({ san: san(20) }), false);
  assert.equal(reviewsItself({ san: san(60), result: 'abandoned' }), true); assert.equal(reviewsItself({ san: san(60), term: 'Game aborted' }), true);
  assert.equal(reviewsItself({ san: san(60), result: 'resigned' }), false);
});

// ---- Hebrew: every sentence the new Today makes has a static entry ----
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const { HE } = await import('../js/i18n-he.js');
const { mask } = await import('../js/i18n.js');
test('Hebrew for the new Today sentences', () => {
  const made = ['5 h', '3 tasks · 45 min', '1 task · 15 min', 'Continue · 41 left', 'Next in plan', '3 for today (20 waiting)', '3 for today', 'Review your last game', 'Review your last game first, while you remember it.',
    'Rated games: after your last-game review', 'First review your last game, while you remember it.', 'Prep: 10 new today', 'Prep: 32 new today (game in 3 days)', 'Prep: review day (game tomorrow)', 'Prep: review day (game today)',
    'Prep needs ~30 min; your day is full', 'Spar against', 'Placement test: 5 puzzles', 'Placement test', 'New lessons: 2', 'Trade or keep?: 4', 'A real rook ending', '2 new lessons today', '2 new lessons today. More tomorrow.',
    'Ideas stick better spaced out: this one is first in line tomorrow. Your lesson reviews are open any time.', 'Ideas stick better spaced out. Your lesson reviews are open any time.', 'You know these already: they come back as a review in 3 days.',
    'These lessons stay new: they come one or two a day.', "Your prep's new moves come first today.", "Prep: 40 new today; 23 won't fit before the game. Learn the main lines first.", 'Prep: 32 new today (game in 3 days, above your usual 10)', 'The day before your game is for review: no new moves.', 'A new opening: 10 new moves a day for its first 30 days. More tomorrow.',
    'Not started · 63 moves · about 7 days to learn at 10 a day', 'Started Dec 16 · 42 of 349 moves known · about 31 days left at 10 a day', 'Started Dec 16 · 349 of 349 moves known',
    'Review your last game before the next one, stop after 2 losses, 1 hour break after a loss. For this profile.', 'From now on: play rapid games, import them here, and review each game before your next one.'];
  const miss = made.map(s => mask(s.trim()).t).filter(t => !HE[t]);
  assert.deepEqual(miss, []);
});
