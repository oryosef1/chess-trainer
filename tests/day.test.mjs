// js/day.js: the day in four steps (docs/specs/2026-12-22-ui-plan.md)
import test from 'node:test';
import assert from 'node:assert/strict';
import { SHAPE, ENOUGH, shapeOf, day, followOn, learnedFirst, gameStart, wantsReview, dayFacts, dayParts, keepDays, beginnerDay, safetyCap } from '../js/day.js';
import { mergeMeta } from '../js/merge.js';
import { todayHtml, playHtml, doneHtml } from '../js/todayui.js';
import * as PL from '../js/plan.js';

const queues = () => ({
  calc: [{ id: 'calc', kind: 'calc', n: 3, act: 'calc' }, { id: 'calcnew', kind: 'calc', open: true, act: 'calc' }],
  tactics: [{ id: 'missed', kind: 'missed', n: 4, act: 'rev' }, { id: 'rating', kind: 'puzzle', open: true, act: 'puz' }],
  games: [{ id: 'last', kind: 'review', n: 1, urgent: true, first: true, href: '#game-x' }, { id: 'pos', kind: 'position', n: 6, href: '#deck' }],
  endgames: [{ id: 'trd', kind: 'trd', n: 5, href: '#trades' }],
  lesson: [{ id: 'lesson', kind: 'lesson', n: 1, href: '#lesson-a' }],
  openings: [{ id: 'cards', kind: 'card', n: 30, act: 'cards' }],
});
const at = h => new Date(2026, 11, 22, h).getTime();
const game = (id, hour, reviewed = false, more = {}) => ({ id, rid: id, start: at(hour), end: at(hour) + 18e5, reviewed, ...more });
const run = (more = {}) => day({ hours: 5, queues: queues(), ...more });
const full = { calc: 40 * 60, tactics: 40 * 60, games: 16 * 60, openings: 24 * 60 };   // Learn 1 done
const full2 = { ...full, endgames: 30 * 60, lesson: 45 * 60 };

test('the hours setting gives fewer or shorter steps', () => {
  assert.deepEqual(Object.keys(SHAPE).map(Number).sort((a, b) => a - b), PL.HOURS);
  assert.deepEqual(shapeOf(5), { learn1: 75, games1: 2, learn2: 75, games2: 1 });
  assert.deepEqual(shapeOf(1), { learn1: 20, games1: 1, learn2: 0, games2: 0 });
  assert.deepEqual(shapeOf(2), { learn1: 45, games1: 1, learn2: 30, games2: 0 });
  assert.deepEqual(run({ hours: 1 }).steps.map(s => s.id), ['learn1', 'games1']);
  assert.deepEqual(run({ hours: 0.5 }).steps.map(s => s.id), ['learn1']);
  assert.deepEqual(run({ hours: 5 }).steps.map(s => s.id), ['learn1', 'games1', 'learn2', 'games2']);
  assert.deepEqual(run({ hours: 5 }).steps.map(s => s.count || s.min), [75, 2, 75, 1]);
});

test('a player with no games online: the same time, all of it learning, no game is asked for', () => {
  assert.deepEqual(run({ hours: 1, noGames: true }).steps.map(s => [s.id, s.min]), [['learn1', 30], ['learn2', 30]]);
  assert.deepEqual(run({ hours: 2, noGames: true }).steps.map(s => [s.id, s.min]), [['learn1', 60], ['learn2', 60]]);
  assert.deepEqual(run({ hours: 0.5, noGames: true }).steps.map(s => s.id), ['learn1']);
});

test('Learn 1: warm-up, tactics, openings, each started from the planner', () => {
  let d = run();
  assert.equal(d.next.label, 'Start warm-up');
  assert.equal(d.next.entry.id, 'pos');   // never a review
  assert.equal(d.next.why, 'learn first, then play.');
  d = run({ done: { games: 15 * 60 } });
  assert.equal(d.next.label, 'Continue tactics');
  assert.equal(d.next.why, 'your head is warm now.');
  d = run({ done: { games: 15 * 60, calc: 30 * 60, tactics: 20 * 60 } });
  assert.equal(d.next.label, 'Continue openings');
  assert.equal(d.next.entry.id, 'cards');
  d = run({ done: full });
  assert.equal(d.learn1Done, true);
  assert.deepEqual(d.steps[0].parts.map(p => p.id), ['warm', 'tactics', 'openings']);
});

test('parts with nothing due are skipped, never a dead button', () => {
  const d = run({ queues: { tactics: queues().tactics } });
  assert.equal(d.next.label, 'Start tactics');
  assert.ok(d.next.entry);
  assert.deepEqual(d.steps[0].parts.map(p => p.id), ['tactics']);
  assert.deepEqual(d.steps.map(s => s.id), ['learn1', 'games1', 'games2']);   // nothing for Learn 2
  assert.equal(run({ queues: {} }).next.label, 'Play game 1');
});

test('review time is not learning time', () => {
  assert.equal(run({ done: { games: 20 * 60 }, reviewSecs: 20 * 60 }).next.label, 'Start warm-up');
  assert.equal(run({ done: { games: 20 * 60 } }).next.label, 'Continue tactics');
});

test('a must-do opens its part, and a dated prep widens openings', () => {
  const d = run({ done: { games: 15 * 60 }, mustDos: [{ id: 'must:hung', block: 'calc', kind: 'calc', n: 2, act: 'fz:hung' }] });
  assert.equal(d.next.entry.id, 'must:hung');
  assert.ok(run({ prepNeed: 40 }).parts.openings.budget > run().parts.openings.budget);
});

test('games: play, review at once, then the next game', () => {
  assert.deepEqual([run({ done: full }).next.label, run({ done: full }).next.why], ['Play game 1', 'play while you are fresh.']);
  assert.equal(run({ done: full, waitFrom: at(10) }).next.label, 'Waiting for your game');
  let d = run({ done: full, learnedAt: at(9), games: [game('a', 10)] });
  assert.equal(d.next.label, 'Review game 1');
  assert.equal(d.note, '');
  assert.equal(d.steps[1].slots[0].state, 'to review');
  d = run({ done: full, learnedAt: at(9), games: [game('a', 10, true)] });
  assert.deepEqual([d.next.label, d.next.why], ['Play game 2', 'your last game is reviewed.']);
  d = run({ done: full, learnedAt: at(9), games: [game('a', 10, true), game('b', 11, true)] });
  assert.equal(d.next.label, 'Start Learn 2');
  d = run({ done: full2, learnedAt: at(9), games: [game('a', 10, true), game('b', 11, true)] });
  assert.deepEqual([d.next.label, d.next.why], ['Play game 3', 'one more, then you are done.']);
  d = run({ done: full2, learnedAt: at(9), games: [game('a', 10, true), game('b', 11, true), game('c', 15, true)] });
  assert.equal(d.next.label, 'See your day');
  assert.equal(d.done, true);
});

test('Learn 2 goes from endgames to lessons', () => {
  const g = [game('a', 10, true), game('b', 11, true)];
  assert.equal(run({ done: { ...full, endgames: 60 }, games: g }).next.label, 'Continue endgames');
  assert.equal(run({ done: { ...full, endgames: 40 * 60 }, games: g }).next.label, 'Continue lessons');
});

test('broken rules: playing before learning, and two games without a review', () => {
  let d = run({ games: [game('a', 8)] });
  assert.deepEqual([d.next.label, d.next.why], ['Review that game', 'do it while you remember it.']);
  assert.equal(d.note, 'You played early. That is OK.');
  d = run({ games: [game('a', 8, true)] });
  assert.equal(d.next.label, 'Start warm-up');
  assert.equal(d.note, 'No streak today. The day still counts.');
  d = run({ done: full, games: [game('a', 10), game('b', 11)] });
  assert.equal(d.next.label, 'Review last game');
  assert.equal(d.next.game.id, 'b');
  assert.equal(d.note, 'Two games need a review.');
  d = run({ done: full, learnedAt: at(9), last: game('old', 1) });   // an older game still blocks the next one
  assert.equal(d.next.label, 'Review last game');
  d = run({ last: game('old', 1) });   // nothing played today: nothing was early
  assert.deepEqual([d.next.kind, d.next.step], ['review', 'learn1']);   // the old game is not one of today's: Today stays on Learn 1
  assert.equal(run({ done: full, learnedAt: at(9), last: game('old', 1) }).next.step, 'games1');
  assert.deepEqual([d.next.label, d.next.why, d.note], ['Review last game', 'review it, then play on.', '']);
});

test('once something in a learning step was done today, the button continues and the step shows what is left', () => {
  const html = d => todayHtml(d, { tc: '15+10', learned: 0, focus: '', week: null }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let d = run();
  assert.equal(d.steps[0].started, false);
  assert.match(html(d), /Learn 1 75 min Warm-up, tactics Openings/);
  d = run({ done: { openings: 5 * 60 } });   // some reviews, the warm-up still to do
  assert.equal(d.next.label, 'Continue warm-up');
  assert.match(html(d), /Learn 1 0 of 3 done Warm-up about 15 min left Tactics Openings/);
  d = run({ done: { games: 15 * 60, openings: 5 * 60 } });
  assert.equal(d.next.label, 'Continue tactics');
  assert.match(html(d), /Learn 1 1 of 3 done/);
  assert.doesNotMatch(html(d), /75 min/);
  // a part that was worked on and has nothing left stays, ticked
  d = run({ queues: { openings: queues().openings }, done: { tactics: 10 * 60 } });
  assert.deepEqual(d.steps[0].parts.map(p => [p.id, p.done]), [['tactics', true], ['openings', false]]);
  // a step of one part says the minutes left, from the time the app measured
  d = run({ done: { ...full, endgames: 30 * 60 }, games: [game('a', 10, true), game('b', 11, true)] });
  assert.match(html(d), /Learn 2 45 min left/);
});

test('a part also ends by its answers: a quick player is not given warm-up after warm-up', () => {
  // ten answers in three minutes: the warm-up is done, though its minutes are not
  let d = run({ done: { games: 3 * 60 }, items: { games: ENOUGH.warm - 1 } });
  assert.equal(d.next.label, 'Continue warm-up');
  d = run({ done: { games: 3 * 60 }, items: { games: ENOUGH.warm } });
  assert.equal(d.parts.warm.done, true);
  assert.equal(d.next.label, 'Continue tactics');
  // the reviews are counted apart: their items are no answers of the warm-up
  assert.equal(run({ done: { games: 3 * 60 }, items: { games: ENOUGH.warm }, reviewItems: 1 }).next.label, 'Continue warm-up');
  // tactics: its two blocks together
  d = run({ done: { games: 15 * 60, calc: 5 * 60, tactics: 5 * 60 }, items: { calc: 10, tactics: ENOUGH.tactics - 10 } });
  assert.equal(d.parts.tactics.done, true);
  assert.equal(run({ done: { openings: 5 * 60 }, items: { openings: ENOUGH.openings } }).parts.openings.done, true);
  // a dated prep's new moves are learnt by their minutes: no count ends openings then
  assert.equal(run({ done: { openings: 5 * 60 }, items: { openings: 200 }, prepNeed: 30 }).parts.openings.done, false);
});

test('the part in hand says what is left of it, by its time or by the answers still missing', () => {
  const html = d => todayHtml(d, { tc: '15+10', learned: 0, focus: '', week: null }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  let d = run({ done: { games: 6 * 60 } });
  assert.equal(d.parts.warm.left, d.parts.warm.budget - 6);
  assert.match(html(d), new RegExp(`Warm-up about ${d.parts.warm.budget - 6} min left Tactics Openings`));
  // half of the ten answers in 3 minutes: about 3 more, not the 12 of its time
  d = run({ done: { games: 3 * 60 }, items: { games: 5 } });
  assert.match(html(d), /Warm-up about 3 min left Tactics Openings/);
  assert.equal(html(d).match(/about \d+ min left/g).length, 1);
});

test('what is left is never less than the lesson that comes next: a lesson cannot be cut short', () => {
  const lesson = { ...queues(), calc: [{ id: 'swaplesson', kind: 'calc', n: 1, href: '#lesson-swap' }, { id: 'calcnew', kind: 'calc', open: true, act: 'calc' }] };
  // all but three of the thirty answers, given quickly: by the count one minute is left, but the next thing is a whole lesson
  const d = run({ queues: lesson, done: { calc: 5 * 60 }, items: { calc: ENOUGH.tactics - 3 } });
  assert.equal(d.parts.tactics.go.id, 'swaplesson');
  assert.equal(d.parts.tactics.left, PL.MIN_SHOWN);
  // the same answers with a drill to come: the count still says it
  assert.equal(run({ done: { calc: 5 * 60 }, items: { calc: ENOUGH.tactics - 3 } }).parts.tactics.left < 1, true);
  // a slower measured pace is believed, and a part that is done has nothing left
  assert.equal(run({ queues: lesson, pace: { calc: 480 }, done: { calc: 5 * 60 }, items: { calc: ENOUGH.tactics - 3 } }).parts.tactics.left, 8);
  assert.equal(run({ queues: lesson, done: { calc: 5 * 60 }, items: { calc: ENOUGH.tactics } }).parts.tactics.left, 0);
});

test('a waiting review is highlighted where it is: its games step, or a row of its own on top when it is on no card', () => {
  const html = d => todayHtml(d, { tc: '15+10', learned: 0, focus: '', week: null });
  const now = h => [...h.matchAll(/class="t2step[^"]*\bnow\b[^"]*" data-step="(\w+)"/g)].map(m => m[1]);
  const steps = h => [...h.matchAll(/data-step="(\w+)"/g)].map(m => m[1]);
  let h = html(run({ last: game('z', 8) }));
  assert.deepEqual(now(h), ['review']);
  assert.equal(steps(h)[0], 'review');
  assert.match(h, /<h2>Review last game<\/h2>/);
  h = html(run({ done: full, learnedAt: at(9), games: [game('a', 10)] }));
  assert.deepEqual(now(h), ['games1']); // the game is listed on that card
  assert.ok(!steps(h).includes('review'));
  h = html(run());
  assert.deepEqual(now(h), ['learn1']);
  assert.ok(!steps(h).includes('review'));
});

test('three games waiting are called three', () => {
  const d = run({ done: full, games: [game('a', 10), game('b', 11), game('c', 12)] });
  assert.equal(d.note, '3 games need a review.');
  assert.equal(run({ low: true, done: full, games: [game('a', 10), game('b', 11), game('c', 12)] }).note, 'Some games need a review.', 'below 1000 a pile is not counted out');
});

test('which game asks for a review: one rule, for Today and the Games list', () => {
  const g = more => ({ reviewed: false, self: false, loss: false, gate: false, today: false, ...more });
  assert.equal(wantsReview(g({ today: true })), true);        // a win or a draw of today: Today asks for it, so the list says so
  assert.equal(wantsReview(g({ loss: true })), true);         // a loss, any day
  assert.equal(wantsReview(g({ gate: true })), true);         // the game the next one waits for
  assert.equal(wantsReview(g()), false);                      // an older win
  assert.equal(wantsReview(g({ today: true, reviewed: true })), false);
  assert.equal(wantsReview(g({ loss: true, self: true })), false);   // too short to review
});

test('a game still being analysed: wait for it', () => {
  assert.equal(run({ done: full, games: [game('a', 10, false, { pending: true })] }).next.kind, 'waiting');
});

test('the rated-game rules', () => {
  const g = [game('a', 10, true), game('b', 11, true)];
  const stop = run({ done: full2, games: g, gate: PL.ratedGate({ lossRun: 2 }) });
  assert.equal(stop.next.label, 'See your day');
  // the game not played is not ticked: the step says it stopped
  const html = todayHtml(stop, { alone: false, notices: '', learned: 0, focus: '', tc: '15+10', stopped: true }), box = html.match(/<li class="([^"]*)" data-step="games2">[\s\S]*?<\/h2>(.*?)<\/div>/);
  assert.deepEqual([box[1], box[2]], ['t2step off', '<span class="t2side">stopped for today</span>']);
  assert.match(html, /<li class="t2step done" data-step="games1">/);
  const brk = { gate: PL.ratedGate({ breakUntil: at(23), now: at(12) }), breakUntil: at(23) };
  assert.equal(run({ done: full, games: [g[0]], ...brk }).next.label, 'Start Learn 2');
  assert.equal(run({ done: full2, games: [g[0]], ...brk }).next.kind, 'break');
});

test('the 5-minute day: two slow positions, then the full day if he wants', () => {
  let d = run({ five: { on: true, from: 3, items: 3 } });
  assert.deepEqual([d.next.label, d.next.why], ['Start 5 minutes', 'a short day keeps the habit.']);
  d = run({ five: { on: true, from: 3, items: 5 } });
  assert.equal(d.done, true);
  assert.equal(d.next.label, 'Start the full day');
  assert.equal(d.five.done, true);
  assert.equal(run().five.offer, true);   // offered only before Learn 1 is started
  assert.equal(run({ done: { games: 60 } }).five.offer, false);
  assert.equal(run({ games: [game('a', 8)] }).five.offer, false);
});

test('streak: days he learned before the first rated game; nothing made up', () => {
  const today = '2026-12-22';
  assert.equal(learnedFirst(today), 0);
  assert.equal(learnedFirst(today, { '2026-12-22': 5 }), 1);
  assert.equal(learnedFirst(today, { '2026-12-20': 5, '2026-12-21': 5 }), 2);   // today not over yet
  assert.equal(learnedFirst(today, { '2026-12-21': 5 }, { '2026-12-22': 9 }), 0);   // he played before learning
  assert.equal(learnedFirst(today, { '2026-12-21': 10 }, { '2026-12-21': 3 }), 0);
  assert.equal(learnedFirst(today, { '2026-12-19': 5, '2026-12-21': 5, '2026-12-22': 5 }), 2);
});

test('when a game started, from its clocks', () => {
  assert.equal(gameStart({ end: 10000, tc: '900+10', clk: [900, 900, 600, 700] }), (10000 - 320 - 220) * 1000);
  assert.equal(gameStart({ end: 10000, tc: '-' }), 10000 * 1000);
});

test('Learn 2: the rook lesson is asked for only when the endgames are weak, the structure comes first', () => {
  const g = [game('a', 10, true), game('b', 11, true)];
  const rook = n => ({ ...queues(), endgames: [{ id: 'rookc', kind: 'rookc', n, href: '#rookc-cut' }, ...queues().endgames] });
  let d = run({ queues: rook(1), done: full, games: g });
  assert.equal(d.next.entry.id, 'rookc');
  assert.equal(d.next.label, 'Start endgames');
  assert.equal(d.next.why, 'your endgames are weak.');
  d = run({ queues: rook(0), done: full, games: g });
  assert.equal(d.next.entry.id, 'trd');
  const q = rook(1); q.lesson = [{ id: 'struct', kind: 'struct', n: 1, href: '#structure-d1' }, ...q.lesson];
  d = run({ queues: q, done: full, games: g });
  assert.equal(d.next.label, 'Start the structure');
  assert.equal(d.next.why, 'one a week, from your openings.');
});

test('the structure of the week: an entry while there is work today, done after it, nothing for someone who does not play it', async () => {
  const { weekFocus } = await import('../js/day.js'); const SW = await import('../js/struct.js'); const PL = await import('../js/plan.js'); const { KIND_SKILL } = await import('../js/skills.js');
  const meta = {}, deck = {}, today = '2026-12-22', at = (day = today) => weekFocus({ on: true, title: 'The Open Sicilian', task: SW.structTask(meta, deck, day, ['sicilian']), left: SW.nextDay(meta) > 0 });
  assert.deepEqual(at(), { title: 'The Open Sicilian', href: '#structure', done: false, entry: { id: 'struct', kind: 'struct', n: 1, href: '#structure-d1' } });
  SW.finishDay(meta, 1, today);
  assert.equal(at().done, true); assert.equal(at().entry, null);
  assert.equal(at('2026-12-23').entry.href, '#structure-d2');
  for (let d = 2; d <= 7; d++) SW.finishDay(meta, d, today);
  assert.equal(at('2026-12-23'), null, 'all seven done and nothing due');
  const r = SW.newReview('x', today); deck[r.id] = r;
  assert.deepEqual(at().entry, { id: 'struct', kind: 'structrev', n: 1, href: '#structure-review' });
  assert.equal(weekFocus({ on: false, title: 't', task: null, left: true }), null);
  for (const k of ['struct', 'structrev']) { assert.equal(PL.KIND_BLOCK[k], 'lesson'); assert.ok(PL.START_PACE[k] > 0); assert.equal(KIND_SKILL[k], 'positional'); }
});

test('the 5 slow puzzles open the warm-up, and count as time in it', async () => {
  const PL = await import('../js/plan.js');
  const q = queues(); q.games = [{ id: 'slow', kind: 'slow', n: 5, href: '#slow' }, ...(q.games || [])];
  const d = run({ queues: q });
  assert.equal(d.next.part, 'warm'); assert.equal(d.next.entry.id, 'slow'); assert.equal(d.next.entry.planned, 5, 'the whole set is planned');
  assert.equal(PL.KIND_BLOCK.slow, 'games'); assert.ok(PL.START_PACE.slow > 0);
});

test('a game he cannot play now: Learn 2 is one quiet tap away, and the game step stays open', () => {
  const d = run({ done: full });
  assert.equal(d.next.kind, 'play');
  assert.equal(d.next.later?.step, 'learn2');
  assert.equal(d.next.later.kind, 'learn');
  assert.match(todayHtml(d, { tc: '15+10', learned: 0, focus: '', week: null }), /id="daylater">Learn first</);
  assert.equal(run({ done: full, waitFrom: at(10) }).next.later?.step, 'learn2');
  assert.ok(!run({ done: full2 }).next.later, 'Learn 2 done: nothing to go to');
  assert.ok(!run().next.later, 'still learning: the main button already leads there');
});

test('"Learn first" holds for "Next in plan" until the learning is done or he takes the game', () => {
  const D = run({ done: full });
  assert.equal(D.next.kind, 'play'); assert.equal(D.next.later.kind, 'learn');
  assert.equal(followOn(D.next), D.next, 'he did not tap it: the game is next');
  const first = at(10);
  assert.equal(followOn(D.next, { first }), D.next.later);
  assert.equal(followOn(D.next, { first, play: at(11) }), D.next, 'the main button again: the game');
  assert.equal(followOn(D.next, { first: at(12), play: at(11) }), D.next.later, '"Learn first" again after it');
  assert.equal(followOn(D.next, { first, games: [game('g', 11)] }), D.next, 'a game that ended since: he has played');
  assert.equal(followOn(D.next, { first, games: [game('g', 8)] }), D.next.later, 'one from before the tap does not count');
  const done = run({ done: full2 });
  assert.equal(followOn(done.next, { first }), done.next, 'the learning done: play comes');
});

test('a review says what comes next truly: "play on" only while a game of the day is left', () => {
  const three = [game('a', 10, true), game('b', 11, true), game('c', 14)];
  let d = run({ done: full2, games: three });   // the day's last game
  assert.deepEqual([d.next.kind, d.next.label, d.next.why], ['review', 'Review game 3', 'do it while you remember it.']);
  d = run({ done: full2, games: [game('a', 10, true), game('b', 11)] });   // one more game to come
  assert.equal(d.next.why, 'review it, then play on.');
  d = run({ hours: 0.5, done: full, last: game('old', 1) });   // a day with no game in it
  assert.equal(d.next.why, 'review it before your next game.');
});

test('after two losses no sentence says he plays on today', () => {
  const stop = PL.ratedGate({ lossRun: 2 });
  assert.equal(stop.why, 'stop');
  const lost = [game('a', 10, true), game('b', 11)];
  assert.equal(run({ done: full2, games: lost }).next.why, 'review it, then play on.');
  assert.equal(run({ done: full2, games: lost, gate: stop }).next.why, 'do it while you remember it.');
  assert.equal(run({ done: full, last: game('old', 1), gate: stop }).next.why, 'review it before your next game.');
  assert.equal(run({ gate: stop }).next.why, 'your own mistakes first.');
  assert.equal(run({ done: { games: 15 * 60 }, gate: stop }).next.why, 'your head is warm now.');
  assert.doesNotMatch(run({ done: { games: 15 * 60, calc: 30 * 60, tactics: 20 * 60 }, gate: stop }).next.why, /play/);
});

test('the game page: the check ends with a button to tap, and its review says the day\'s own reason', () => {
  const page = o => playHtml({ n: 3, total: 3, tc: '15+10', auto: true, site: 'Chess.com', url: '', backLabel: 'Back', ...o }).replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(page({ state: 'checking' }), /the review opens when the check ends/);
  assert.match(page({ state: 'checking' }), /when the check ends, tap to review it\./);
  assert.match(page({ state: 'review', why: 'do it while you remember it.' }), /do it while you remember it\./);
  assert.doesNotMatch(page({ state: 'review', why: 'do it while you remember it.' }), /play on/);
  assert.match(page({ n: 1, state: 'review', why: 'review it, then play on.' }), /review it, then play on\./);
  assert.doesNotMatch(page({ state: 'review' }), /play on/);   // no reason given (a structure's week): nothing is promised
});

const dayOf = t => new Date(t).toISOString().slice(0, 10);
const noon = d => Date.parse(d + 'T12:00:00Z');
const slowSet = (rs, k = 'z', round = 0) => ({ days: { '2026-12-21': { round, set: Object.fromEntries(rs.map((r, i) => [i, { k, id: `p${i}`, r, done: r != null }])) } } });
const said = o => dayParts(dayFacts({ date: '2026-12-21', dayOf, ...o }));

test('yesterday: only what the stored records prove, two parts at most', () => {
  const meta = { hist: { '2026-12-21': { puzzles: 5, lesson: 1, bc: 3, pun: 2 } }, slow: slowSet([1, 1, 0, 1, 1]) };
  const deck = { a: { id: 'k-a', learnedAt: noon('2026-12-21') }, b: { id: 'k-b', learnedAt: noon('2026-12-20') }, c: { id: 'k-c' }, d: { id: 'z-d', learnedAt: noon('2026-12-21') } };
  const reviews = { g: { done: true, at: noon('2026-12-21') }, h: { done: false, at: noon('2026-12-21') } };
  assert.deepEqual(said({ meta, deck, reviews }), ['4 of 5 puzzles', '1 new line']);
  assert.deepEqual(said({ reviews, deck: {} }), ['1 game reviewed']);
  assert.deepEqual(said({ meta }), ['4 of 5 puzzles', '5 positions']);
  // the record not yet moved to the history reads the same
  assert.deepEqual(said({ meta: { daily: { date: '2026-12-21', puzzles: 2 } } }), ['2 puzzles']);
  assert.deepEqual(said({ meta: { daily: { date: '2026-12-22', puzzles: 2 } } }), []);
});

test('yesterday: a score only when right or wrong is known for all of the puzzles', () => {
  const rec = puzzles => ({ '2026-12-21': { puzzles } });
  assert.deepEqual(said({ meta: { hist: rec(12), slow: slowSet([1, 1, 1, 1, 1]) } }), ['12 puzzles']); // drill puzzles too
  assert.deepEqual(said({ meta: { hist: rec(5), slow: slowSet([1, 1, 1, 1, 1], 'z', 1) } }), ['5 puzzles']); // an earlier set was replaced
  assert.deepEqual(said({ meta: { hist: rec(5), slow: slowSet([0, 0, 0, 0, 0]) } }), ['5 puzzles']); // none right: no "0 of"
  assert.deepEqual(said({ meta: { slow: slowSet([1, 0, null], 'p') } }), ['1 of 2 puzzles']); // positions of his games are counted only here
  assert.deepEqual(said({ meta: { hist: rec(1), slow: slowSet([1]) } }), ['1 puzzle']);
});

test('yesterday: nothing stored, nothing said', () => {
  assert.deepEqual(said({}), []);
  assert.deepEqual(said({ meta: { hist: { '2026-12-21': { newPos: 2, rt: {}, blockSecs: { games: 9 } } } } }), []);
});

test('a merge that takes the later day keeps the earlier one in the history', () => {
  const phone = { daily: { date: '2026-12-22', puzzles: 1 }, hist: { '2026-12-20': { puzzles: 3 } } };
  const server = { daily: { date: '2026-12-21', puzzles: 4, boss: { n: 1 }, newMoves: 2 }, hist: {} };
  const out = keepDays(mergeMeta({}, phone, server), [phone, server]);
  assert.equal(out.daily.date, '2026-12-22');
  assert.deepEqual(out.hist, { '2026-12-20': { puzzles: 3 }, '2026-12-21': { date: '2026-12-21', puzzles: 4 } });
  // again with what was written: nothing changes, and 60 days stay 60
  assert.deepEqual(keepDays(mergeMeta(server, out, server), [out, server]).hist, out.hist);
  const full = { daily: { date: '2026-12-22' }, hist: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [dayOf(noon('2026-10-01') + i * 864e5), { puzzles: 1 }])) };
  const kept = keepDays(mergeMeta({}, full, server), [full, server]).hist;
  assert.equal(Object.keys(kept).length, 60);
  assert.ok(kept['2026-12-21'] && !kept['2026-10-01']);
});

test('yesterday: on Today it stands where the streak line does, and a rule note keeps the streak line instead', () => {
  const o = { alone: false, notices: '', learned: 3, focus: '', tc: '15+10', yesterday: ['2 puzzles'] };
  const page = (more = {}) => todayHtml(run(), { ...o, ...more });
  assert.ok(page().includes('<span>Yesterday:</span> <span>2 puzzles</span>.') && !page().includes('t2streak'));
  assert.ok(page({ yesterday: [] }).includes('t2streak') && !page({ yesterday: [] }).includes('t2yest'));
  assert.ok(page({ stopped: true }).includes('t2streak') && !page({ stopped: true }).includes('t2yest'));
});

test('"this ends Learn 2" is said only when the session started really ends it', () => {
  const g = [game('a', 10, true), game('b', 11, true)];
  // 74 and 45 minutes left: a 25-minute lesson does not end the step
  for (const done of [{ ...full, endgames: 60 }, { ...full, endgames: 30 * 60 }]) {
    const d = run({ done, games: g });
    assert.equal(d.next.step, 'learn2');
    assert.equal(d.next.why, '', d.next.label);
  }
  // 15 minutes left and a 25-minute lesson: it does
  const d = run({ done: { ...full, endgames: 35 * 60, lesson: 25 * 60 }, games: g, queues: { ...queues(), endgames: [] } });
  assert.deepEqual([d.next.label, d.next.why], ['Continue lessons', 'this ends Learn 2.']);
  // the only thing left to do ends it too, whatever the minutes say
  const one = run({ done: { ...full, lesson: 5 * 60 }, games: g, queues: { ...queues(), endgames: [] } });
  assert.deepEqual([one.next.label, one.next.why], ['Continue lessons', 'this ends Learn 2.']);
});

test('Day done: the number is days in a row, and the card says so', () => {
  const o = { learned: 1, early: false, five: false, items: [], alone: false };
  assert.ok(doneHtml(o).includes('<h2>Days in a row you learned first</h2>'));
  assert.ok(doneHtml({ ...o, alone: true }).includes('<h2>Days in a row you trained</h2>'));
});

test('"last game" is the newest one, and the highlighted row is the game the button opens', () => {
  const d = run({ done: full, learnedAt: at(9), games: [game('a', 10), game('b', 11), game('c', 12, true)] });
  assert.deepEqual([d.next.label, d.next.game.id], ['Review game 2', 'b']);
  assert.notEqual(d.next.why, 'you remember it best.');
  const html = todayHtml(d, { alone: false, notices: '', learned: 0, focus: '', tc: '15+10' });
  assert.deepEqual([...html.matchAll(/<li class="cur"><span>(.*?)<\/span>/g)].map(m => m[1]), ['Game 2']);
  // one game waits and a newer one is reviewed: not "last" either
  assert.equal(run({ done: full, learnedAt: at(9), games: [game('a', 10), game('b', 11, true)] }).next.label, 'Review game 1');
});

test('"Not there yet" is not said once the game is in', () => {
  const o = { n: 1, total: 3, tc: '15+10', auto: true, site: 'Chess.com', url: '#', msg: 'Not there yet. It can take a few minutes.' };
  assert.ok(playHtml({ ...o, state: 'waiting' }).includes('Not there yet.'));
  for (const state of ['review', 'checking']) assert.ok(!playHtml({ ...o, state }).includes('Not there yet.'), state);
});

test('the placement test is called by its name, before Learn 2 is started and after', () => {
  const g = [game('a', 10, true), game('b', 11, true)];
  const q = { ...queues(), endgames: [], lesson: [{ id: 'place', kind: 'place', n: 10, act: 'place' }, { id: 'lesson', kind: 'lesson', n: 1, href: '#lesson-a' }] };
  for (const done of [full, { ...full, lesson: 5 * 60 }]) {
    const d = run({ done, games: g, queues: q });
    assert.deepEqual([d.next.step, d.next.label, d.next.entry.id], ['learn2', 'Start placement test', 'place']);
  }
});

test('below 1000 the day holds less: safety questions capped, one new opening line, short counts', () => {
  const q = () => ({
    calc: [{ id: 'bc', kind: 'bc', n: 7 }, { id: 'bcnew', kind: 'bc', n: 10 }, { id: 'thr', kind: 'thr', n: 6 }, { id: 'thrnew', kind: 'thr', n: 10 }, { id: 'rcnew', kind: 'rc', n: 10 }, { id: 'bforce', kind: 'bforce', n: 5 }, { id: 'bclesson', kind: 'calc', n: 1 }],
    openings: [{ id: 'cards', kind: 'card', n: 29 }, { id: 'new', kind: 'newmove', n: 10 }],
  });
  const n = out => Object.fromEntries(Object.values(out).flat().map(e => [e.id, e.n]));
  assert.deepEqual([0, 20, 45, 90, 210].map(safetyCap), [10, 10, 23, 30, 30]);
  // the due ones first; lessons and opening cards are not cut
  assert.deepEqual(n(beginnerDay(q(), { minutes: 20 })), { bc: 7, bcnew: 0, thr: 3, thrnew: 0, rcnew: 0, bforce: 0, bclesson: 1, cards: 29, new: 10 });
  // what was answered today and a must-do's own questions count; a line learnt today: no other one is asked
  const before = q(), out = n(beginnerDay(before, { minutes: 20, answered: 4, mustDos: [{ block: 'calc', kind: 'swap', n: 3 }], newMoves: 5 }));
  assert.deepEqual([out.bc, out.thr, out.new], [3, 0, 0]);
  assert.deepEqual(before, q(), 'the queues given are not changed');
  // one answer a minute ends a part (three cards): 20 minutes are not 10 warm-up answers, 30 of tactics and 40 cards
  const low = (items, done = {}) => run({ hours: 1, low: true, items, done }).parts;
  assert.equal(low({ games: 5 }, { games: 60 }).warm.done, true);
  assert.equal(run({ hours: 1, items: { games: 5 }, done: { games: 60 } }).parts.warm.done, false, 'from 1000 nothing changes');
  const budget = low({}).openings.budget;
  assert.equal(low({ openings: budget * 3 - 1 }, { openings: 60 }).openings.done, false);
  assert.equal(low({ openings: budget * 3 }, { openings: 60 }).openings.done, true);
});
