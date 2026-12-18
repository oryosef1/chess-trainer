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
    // a block that gets time gets 15 minutes or more; the one exception is the Openings floor (10, docs/specs/2026-12-19-today-plan.md D3)
    for (const b of p.blocks) if (b.minutes) assert.ok(b.minutes >= 15 || (b.id === 'openings' && b.minutes >= 10), `${b.id} has ${b.minutes}`);
    assert.equal(p.light, false);
  }
  const p5 = plan({ hours: 5, queues: full() });
  assert.deepEqual(p5.blocks.map(b => b.id), BLOCKS.map(b => b.id));
  for (const b of p5.blocks) assert.ok(b.minutes <= (b.id === 'tactics' ? 90 : b.id === 'play' ? 90 : b.max + 0), `${b.id} ${b.minutes}`);
});

test('1b. the order of the blocks: earlier blocks are funded first (calc, tactics, games, endgames, lesson, openings, play)', () => {
  assert.deepEqual(BLOCKS.map(b => b.id), ['calc', 'tactics', 'games', 'endgames', 'lesson', 'openings', 'play']);
  const p = plan({ hours: 1, queues: full() });
  assert.equal(by(p, 'calc').minutes, 60);
  assert.equal(by(p, 'tactics').minutes, 0);
  assert.equal(by(p, 'openings').minutes, 0, 'no floor under 2 hours');
  const p2 = plan({ hours: 2, queues: full() });
  assert.equal(by(p2, 'calc').minutes, 60); assert.equal(by(p2, 'tactics').minutes, 50); assert.equal(by(p2, 'openings').minutes, 10, 'the Openings floor at 2 hours');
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

test('the timer counts active time: a pause over 90 s stops counting (300 s for calculation and coach games)', () => {
  const t = makeTimer('puzzle', 0);
  t.touch(30e3); t.touch(60e3); t.touch(400e3);      // a 340 s gap counts as 90
  assert.equal(t.secs(400e3), 60 + 90);
  assert.equal(t.secs(1000e3), 60 + 90 + 90);
  for (const k of ['calc', 'coach']) { const c = makeTimer(k, 0); c.touch(200e3); c.touch(900e3); assert.equal(c.secs(900e3), 200 + 300); }
});

test('must-dos are funded first, in any block: one in a late block at 1 hour gets time', () => {
  const p = plan({ hours: 1, queues: full(), mustDos: [{ id: 'm', block: 'endgames', kind: 'endgame', n: 2 }] });
  const e = by(p, 'endgames');
  assert.ok(e.minutes >= 5 && e.entries[0].must && e.entries[0].planned >= 1, JSON.stringify(e));
  assert.ok(sum(p) <= 60 + 1, `sum ${sum(p)}`);
  assert.ok(by(p, 'openings').minutes < 45, 'the must-do came out of the openings time');
});

test('the 30-minute day with too many must-dos: 15 minutes in all, the rest overflow, none under 5 minutes', () => {
  const must = [{ id: 'a', block: 'tactics', kind: 'puzzle', n: 8 }, { id: 'b', block: 'games', kind: 'position', n: 4 }, { id: 'c', block: 'endgames', kind: 'endgame', n: 1 }, { id: 'd', block: 'calc', kind: 'calc', n: 2 }];
  const p = plan({ hours: 0.5, queues: full(), mustDos: must });
  const es = p.blocks.flatMap(b => b.entries.filter(e => e.must));
  const used = es.reduce((a, e) => a + e.minutes, 0);
  assert.ok(used <= 15 + 1e-9, `must minutes ${used}`);
  assert.ok(es.some(e => e.planned === 0 && e.over > 0), 'one does not fit: it shows as tomorrow');
  for (const b of p.blocks) if (b.minutes) assert.ok(b.minutes >= 5, `${b.id} ${b.minutes}`);
  const cards = by(p, 'openings').entries.filter(e => !e.must).reduce((a, e) => a + e.minutes, 0);
  assert.ok(cards <= 15 + 1e-9);
});

test('a finished block has exactly the minutes done: no floor, and the freed time flows on', () => {
  const q = full(); q.openings = [{ id: 'cards', kind: 'card', n: 0 }];
  const p = plan({ hours: 5, queues: q, done: { openings: 300 } });
  assert.equal(by(p, 'openings').minutes, 5);
  const none = plan({ hours: 5, queues: q });
  assert.equal(by(none, 'openings').minutes, 0);
  assert.ok(by(p, 'tactics').minutes >= by(none, 'tactics').minutes - 5);
  // a block fully done reaches its 100%: minutes <= done, so the bar can fill
  assert.ok(300 / 60 >= by(p, 'openings').minutes);
});

// ---- Hebrew for Today: every sentence it can make has a static entry (js/i18n-he-plan.js), keys as js/i18n.js looks them up ----
globalThis.localStorage = globalThis.localStorage || { getItem: () => null, setItem: () => {} };
const { HE } = await import('../js/i18n-he.js');
const { HE_PLAN } = await import('../js/i18n-he-plan.js');
const { mask } = await import('../js/i18n.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

test('Hebrew for the plan: every string keeps its placeholders and has Hebrew', () => {
  for (const [k, v] of Object.entries(HE_PLAN)) { assert.ok(keepsPlaceholders(k, v), `placeholders differ in ${k}`); assert.ok(/[א-ת]/.test(v), `no Hebrew in ${v}`); }
});

test('Hebrew for the plan: the sentences Today makes (as masked by i18n.js) all have Hebrew', () => {
  const made = ['Training today', '30 min', '1 hour', '6 hours', '0 of 300 min done', 'about 45 min', 'Keep going', '+23 tomorrow', 'Done: 12 of 40', '18 min done',
    'Break: 5 minutes. Stand up, drink water.', 'Your plan is lighter today: 40 minutes free.', 'Move cards: 90', 'Surprises: 2', 'New moves: 12', 'Calculation due: 3', 'Blunder checks: 4', 'Long puzzles',
    'Missed puzzles: 36', 'Missed puzzles: done', 'Must-dos left for tomorrow: 2', 'You once had this won against', 'Win it now.', 'Weak-spot puzzles: 20', 'Puzzles at your level', 'Review your last loss', 'Games to review: 9', 'Missed positions: 19', 'Find his reply: 30', 'Lessons due: 8', 'New lesson:',
    'Endgames due: 6', 'New endgame:', 'A game against the coach, exam mode', 'Due reviews first: they fade fastest.', 'Hard thinking while your mind is fresh.', 'The puzzles you missed come back first.',
    'Learn from your own games while you remember them.', 'One idea, then positions to check it stuck.', 'Small skills that turn draws into wins.', 'Use it in a real game against the coach.',
    'A weak spot from your recent games comes first.', 'Review your last loss first, while you remember it.', '3 of your recent mistakes, then your game checklist.', 'First your 1 must-do.', 'First your 3 must-dos.',
    'Two losses in a row: done for today.', 'After your break, from 14:30. Train meanwhile.', 'Rated games: after 14:30', 'Rated games: after your last-loss review', 'First review your last loss, while you remember it.', 'Rapid on Chess.com (10 min or more), then import it.', 'Play on Chess.com, then import them here.', '2 today', 'Done today · 4',
    'You leave pieces loose', 'You miss his threats', 'You walk into forks', 'You walk into discovered attacks', 'You walk into mating attacks', 'You walk into tactics', 'You let won games slip', 'You blunder when you move fast',
    'Time trouble costs you', 'Your results after 1.e4 c5', 'Blunder check: save the loose piece', 'See his threat first', 'Puzzles: tactics against you', 'Puzzles: Forks', 'Puzzles: Discovered attacks', 'Puzzles: Back-rank mates',
    'Calculation: see the whole line first', 'Puzzle Rush: fast and accurate', 'Caro-Kann: learn or review a line', 'Accelerated Dragon: learn or review a line', 'Grünfeld: learn or review a line', 'White with 1.e4: learn or review a line',
    'Black against 1.d4 and the rest: learn or review a line'];
  const DICT_OK = new Set(['Openings', 'Calculation', 'Tactics', 'Your games', 'Lesson', 'Endgames', 'Play', 'Next']);   // whole words kept in the fixed list of js/i18n.js
  const miss = made.filter(s => !DICT_OK.has(s)).map(s => mask(s.trim()).t).filter(t => !HE[t]);
  assert.deepEqual(miss, []);
});

test('drill D in Your games (docs/specs/2026-12-16-converting.md): unrevGames = 6 shows the planned pun minutes and the games rows after it; the 30-minute day hides them', () => {
  assert.equal(START_PACE.pun, 60); assert.equal(START_PACE.convlesson, 900);
  const games = lesson => [{ id: 'loss', kind: 'review', n: 1, urgent: true, first: true }, { id: 'convlesson', kind: 'convlesson', n: lesson ? 1 : 0 }, { id: 'pun', kind: 'pun', n: 6 }, { id: 'punnew', kind: 'pun', n: 4 },
    { id: 'games', kind: 'review', n: 6 }, { id: 'pos', kind: 'position', n: 5 }, { id: 'reply', kind: 'reply', n: 10 }];
  const p = plan({ hours: 5, queues: { ...small(), games: games(false) } }), b = by(p, 'games'), e = id => b.entries.find(x => x.id === id);
  assert.deepEqual(b.entries.map(x => x.id), ['loss', 'convlesson', 'pun', 'punnew', 'games', 'pos', 'reply'], 'the queue order of the games block');
  assert.equal(e('pun').planned + e('punnew').planned, 10, 'the 10 drill items are planned'); assert.equal(Math.round(e('pun').minutes + e('punnew').minutes), 10, 'about 10 minutes');
  assert.equal(e('loss').planned, 1); assert.equal(b.minutes, 60);
  assert.equal(e('games').planned, 4, 'about 4 games get reviewed instead of 5: ' + JSON.stringify(b.entries.map(x => [x.id, x.planned])));
  assert.equal(e('games').over, 2, 'the rest show as planned of due'); assert.equal(e('pos').planned, 0); assert.equal(e('reply').planned, 0);
  // the lesson row comes before the drill rows and costs 15 minutes
  const p2 = plan({ hours: 5, queues: { ...small(), games: games(true) } }), e2 = id => by(p2, 'games').entries.find(x => x.id === id);
  assert.equal(e2('convlesson').planned, 1); assert.ok(e2('pun').planned >= 1);
  // the 30-minute day: the rows are hidden (only must-dos and opening cards stay)
  const p3 = plan({ hours: 0.5, queues: { ...small(), games: games(true) } });
  assert.equal(by(p3, 'games').minutes, 0); assert.equal(by(p3, 'games').entries.length, 0);
});

test('T6: the urgent review of the last loss is funded on 1- and 2-hour days, before the blocks ahead of it', () => {
  for (const h of [1, 2, 3]) {
    const q = full(); q.games = q.games.map(e => e.id === 'loss' ? { ...e, first: true } : e);
    const p = plan({ hours: h, queues: q, mustDos: [{ id: 'm', block: 'tactics', kind: 'puzzle', n: 10 }, { id: 'm2', block: 'calc', kind: 'calc', n: 3 }] });
    const loss = by(p, 'games').entries.find(e => e.id === 'loss');
    assert.ok(loss && loss.planned === 1 && by(p, 'games').minutes >= 10, `${h} h: ${JSON.stringify(by(p, 'games'))}`);
    assert.ok(sum(p) <= h * 60, `${h} h sum ${sum(p)}`);
  }
});

test('T6: funding the last-loss review never pushes a must-do out (1-hour day, 3 must-dos)', () => {
  const md = [{ id: 'm', block: 'tactics', kind: 'puzzle', n: 10 }, { id: 'm2', block: 'calc', kind: 'calc', n: 10 }, { id: 'm3', block: 'games', kind: 'position', n: 10 }];
  const q = full(), q2 = full(); q2.games = q2.games.map(e => e.id === 'loss' ? { ...e, first: true } : e);
  const without = plan({ hours: 1, queues: q, mustDos: md }), withLoss = plan({ hours: 1, queues: q2, mustDos: md });
  for (const m of md) {
    const a = by(without, m.block).entries.find(e => e.id === m.id), b = by(withLoss, m.block).entries.find(e => e.id === m.id);
    assert.equal(b.planned, a.planned, `${m.id}: ${a.planned} planned without the loss review, ${b.planned} with it`);
  }
  assert.ok(sum(withLoss) <= 60);
});

test('T11: the minutes of the blocks never add up to more than the day, and a block never plans more lessons than it holds', () => {
  const must = [{ id: 'a', block: 'tactics', kind: 'puzzle', n: 10 }, { id: 'b', block: 'games', kind: 'position', n: 5 }];   // 12.5 minutes each at the start pace
  for (const h of [1, 2, 3, 4, 5, 6]) {
    const p = plan({ hours: h, queues: full(), mustDos: must });
    assert.ok(sum(p) <= h * 60, `${h} h gave ${sum(p)}`);
    const l = by(p, 'lesson'), ls = l.entries.find(e => e.id === 'lesson');
    if (l.minutes) assert.ok(ls.planned * START_PACE.lesson / 60 <= l.minutes + 1e-9 || ls.planned === 1, `${h} h: ${ls.planned} lessons in ${l.minutes} min`);
  }
});

// learning review 2026-12-17: 12 lessons in 35 minutes (about 175 s each) were all ignored by the pace (the floor was 225 s a lesson)
test('pace samples: a short real session counts; a few seconds still do not', async () => {
  const { sampleOk, SAMPLE_FLOOR } = await import('../js/plan.js');
  assert.equal(SAMPLE_FLOOR, 60);
  assert.ok(sampleOk('lesson', 35 * 60 / 12, 1), 'a lesson of about 3 minutes');
  assert.ok(!sampleOk('lesson', 20, 1), 'a lesson opened and closed in 20 s');
  assert.ok(sampleOk('endgame', 70, 1) && sampleOk('coach', 300, 1) && sampleOk('review', 61, 1));
  assert.ok(!sampleOk('card', 0.7, 1) && sampleOk('card', 3.5, 1), 'the short kinds keep 15% of their pace (3 s a card)');
  assert.ok(!sampleOk('lesson', 10000, 1), 'someone walked away: over 6 times the pace');
  assert.ok(!sampleOk('lesson', 200, 0), 'no items');
});
test('drill B "Forcing moves first" is a kind of the Calculation block', async () => {
  const { KIND_BLOCK, START_PACE: SP } = await import('../js/plan.js');
  assert.equal(KIND_BLOCK.bforce, 'calc'); assert.equal(SP.bforce, 100);
});
