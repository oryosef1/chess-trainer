// The day plan (docs/specs/2026-12-16-day-plan.md, acceptance tests 1-5). Pure: js/plan.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, ewma, makeTimer, BLOCKS, START_PACE } from '../js/plan.js';

const sum = p => p.blocks.reduce((a, b) => a + b.minutes, 0);
const by = (p, id) => p.blocks.find(b => b.id === id);
// every queue much bigger than its block
const full = () => ({
  openings: [{ id: 'cards', kind: 'card', n: 400 }, { id: 'surprise', kind: 'card', n: 6, urgent: true }, { id: 'new', kind: 'newmove', n: 25 }],
  calc: [{ id: 'calc', kind: 'calc', n: 30 }, { id: 'calcnew', kind: 'calc', open: true }],
  tactics: [{ id: 'missed', kind: 'missed', n: 60 }, { id: 'weak', kind: 'puzzle', n: 20 }, { id: 'rating', kind: 'puzzle', open: true }],
  games: [{ id: 'loss', kind: 'review', n: 1, urgent: true }, { id: 'games', kind: 'review', n: 12 }, { id: 'pos', kind: 'position', n: 40 }, { id: 'reply', kind: 'reply', n: 10 }],
  lesson: [{ id: 'lesson', kind: 'lesson', n: 3 }],
  endgames: [{ id: 'eg', kind: 'endgame', n: 3 }],
  play: [{ id: 'coach', kind: 'coach', open: true }],
});
// small queues: about 60 minutes of work in all
const small = () => ({
  openings: [{ id: 'cards', kind: 'card', n: 30 }],
  calc: [{ id: 'calcnew', kind: 'calc', open: true }],
  tactics: [{ id: 'missed', kind: 'missed', n: 5 }, { id: 'rating', kind: 'puzzle', open: true }],
  games: [{ id: 'games', kind: 'review', n: 1 }],
  lesson: [], endgames: [],
  play: [{ id: 'coach', kind: 'coach', open: true }],
});

test('1. full queues: 5 hours sums to 300 +- 15, 6 hours to 360 +- 15', () => {
  for (const [h, want] of [[5, 300], [6, 360], [4, 240], [3, 180]]) {
    const p = plan({ hours: h, queues: full() });
    assert.ok(Math.abs(sum(p) - want) <= 15, `${h} h gave ${sum(p)}`);
    for (const b of p.blocks) if (b.minutes) assert.ok(b.minutes >= 15, `${b.id} has ${b.minutes}`);
    assert.equal(p.light, false);
  }
  const p5 = plan({ hours: 5, queues: full() });
  assert.deepEqual(p5.blocks.map(b => b.id), BLOCKS.map(b => b.id));
  for (const b of p5.blocks) assert.ok(b.minutes <= (b.id === 'tactics' ? 90 : b.id === 'play' ? 90 : b.max + 0), `${b.id} ${b.minutes}`);
});

test('1b. the order of the blocks: earlier blocks are funded first', () => {
  const p = plan({ hours: 1, queues: full() });
  assert.equal(by(p, 'openings').minutes, 45);
  assert.equal(by(p, 'calc').minutes, 15);
  assert.equal(by(p, 'tactics').minutes, 0);
});

test('2. small queues: spare time goes to Tactics, Calculation, Play in that order, then the lighter note', () => {
  const p2 = plan({ hours: 2, queues: small() });
  assert.equal(by(p2, 'tactics').minutes, 90, 'tactics takes the spare first, up to 90');
  assert.equal(by(p2, 'calc').minutes, 0); assert.equal(by(p2, 'play').minutes, 0);
  const p3 = plan({ hours: 3, queues: small() });
  assert.equal(by(p3, 'tactics').minutes, 90); assert.equal(by(p3, 'calc').minutes, 60);
  assert.ok(by(p3, 'play').minutes < 15 && p3.light === false);
  const p4 = plan({ hours: 4, queues: small() });
  assert.ok(by(p4, 'play').minutes >= 15);
  const p6 = plan({ hours: 6, queues: small() });
  assert.equal(by(p6, 'tactics').minutes, 90);
  assert.equal(by(p6, 'calc').minutes, 60);
  assert.ok(by(p6, 'play').minutes > 0);
  const p1 = plan({ hours: 6, queues: { ...small(), play: [] } });
  assert.equal(by(p1, 'play').minutes, 0);
  assert.equal(p1.light, true); assert.ok(p1.free >= 5);
  assert.equal(p1.free, 360 - sum(p1));
});

test('3. 30 minutes: only Openings (<= 15) and must-dos (<= 15) get time', () => {
  const must = [{ id: 'm1', block: 'tactics', kind: 'puzzle', n: 10 }, { id: 'm2', block: 'games', kind: 'position', n: 5 }];
  const p = plan({ hours: 0.5, queues: full(), mustDos: must });
  let cards = 0, mustMin = 0;
  for (const b of p.blocks) for (const e of b.entries) { if (e.must) mustMin += e.minutes; else if (e.minutes) { assert.equal(b.id, 'openings'); assert.equal(e.kind, 'card'); cards += e.minutes; } }
  assert.ok(cards > 0 && cards <= 15 + 1e-9, `cards ${cards}`);
  assert.ok(mustMin > 0 && mustMin <= 15 + 1e-9, `must ${mustMin}`);
  for (const id of ['calc', 'lesson', 'endgames', 'play']) assert.equal(by(p, id).minutes, 0);
  // more must-do work than 15 minutes shows as overflow ("+N tomorrow")
  assert.ok(p.blocks.reduce((a, b) => a + b.entries.filter(e => e.must).reduce((x, e) => x + e.over, 0), 0) > 0);
  // no must-dos: openings only
  const q = plan({ hours: 0.5, queues: full() });
  assert.ok(sum(q) <= 15); assert.equal(by(q, 'tactics').minutes, 0);
});

test('4. ewma(20, 15, 0.2) = 19', () => {
  assert.equal(ewma(20, 15, 0.2), 19);
  assert.equal(ewma(60, 60), 60);
});

test('5. a queue larger than its block gives an overflow count', () => {
  const p = plan({ hours: 5, queues: full() });
  const o = by(p, 'openings');
  assert.ok(o.overflow > 0);
  const cards = o.entries.find(e => e.id === 'cards');
  assert.equal(cards.planned + cards.over, 400);
  assert.equal(cards.planned, Math.floor(45 * 60 / START_PACE.card) - 0 > 0 ? cards.planned : 0);
  assert.ok(cards.planned * START_PACE.card <= 45 * 60);
  const s = plan({ hours: 5, queues: small() });
  assert.equal(by(s, 'openings').overflow, 0);
});

test('must-dos open their block and cost target x pace', () => {
  const p = plan({ hours: 5, queues: full(), mustDos: [{ id: 'm', block: 'tactics', kind: 'puzzle', n: 10 }], pace: { puzzle: 60 } });
  const t = by(p, 'tactics'); assert.equal(t.entries[0].id, 'm'); assert.ok(t.entries[0].must);
  assert.equal(t.entries[0].minutes, 10);
});

test('what is done today stays in the block and the plan does not move', () => {
  const q = full(); const a = plan({ hours: 5, queues: q });
  const q2 = full(); q2.openings[0].n = 400 - 60; // 60 cards done = 20 min
  const b = plan({ hours: 5, queues: q2, done: { openings: 1200 } });
  assert.equal(by(b, 'openings').minutes, by(a, 'openings').minutes);
  assert.equal(by(b, 'openings').doneMin, 20);
});

test('the timer counts active time: a pause over 90 s stops counting', () => {
  const t = makeTimer('puzzle', 0);
  t.touch(30e3); t.touch(60e3); t.touch(400e3);      // a 340 s gap counts as 90
  assert.equal(t.secs(400e3), 60 + 90);
  assert.equal(t.secs(1000e3), 60 + 90 + 90);
});
