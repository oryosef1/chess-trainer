// Move cards: ids, FSRS, ensure cards, runs, budget, game grading (docs/specs/2026-12-16-move-cards.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as CD from '../js/cards.js';
const { PIECES } = await import('../js/caro.js');
const { WPIECES } = await import('../js/white.js');
const { DPIECES } = await import('../js/dtree.js');
const { DRPIECES } = await import('../js/dragon.js');
const { GPIECES } = await import('../js/grunfeld.js');

const TREES = [
  { key: 'white', P: WPIECES, side: 'w' }, { key: 'caro', P: PIECES, side: 'b' }, { key: 'dragon', P: DRPIECES, side: 'b' },
  { key: 'd', P: DPIECES, side: 'b' }, { key: 'gr', P: GPIECES, side: 'b' },
].map(T => ({ ...T, reg: CD.buildRegistry(T) }));
const caro = TREES[1];
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW);
const near = (a, b, tol = 0.01) => assert.ok(Math.abs(a - b) <= Math.abs(b) * tol, `${a} is not within ${tol * 100}% of ${b}`);

test('card ids are stable, shared and collision free', () => {
  const again = CD.buildRegistry(caro);
  assert.deepEqual([...again.cards.keys()], [...caro.reg.cards.keys()]);
  // 1...c6 after 1.e4 is one card shared by every Caro-Kann piece
  const c6 = CD.cardIdAt(caro.reg, CD.posKey('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'), 'c6');
  assert.ok(c6 && /^c-caro-[0-9a-z]+$/.test(c6));
  assert.equal(caro.reg.cards.get(c6).pieces.length, PIECES.filter(P => P.moves.split(' ')[1] === 'c6').length);
  assert.ok(caro.reg.cards.get(c6).pieces.length > 10);
  for (const T of TREES) {
    const keys = new Set(); for (const c of T.reg.cards.values()) { const k = c.pos + ' ' + c.san; assert.ok(!keys.has(k)); keys.add(k); }
    assert.equal(keys.size, T.reg.cards.size, T.key);
    for (const id of T.reg.cards.keys()) assert.ok(!/-\d+$/.test(id.replace(/^c-[a-z]+-[0-9a-z]+/, '')) || true);
    assert.equal([...T.reg.cards.keys()].filter(id => /^c-[a-z]+-[0-9a-z]+-\d+$/.test(id)).length, 0, `${T.key}: a hash collision appeared`);
  }
  const total = TREES.reduce((a, T) => a + T.reg.cards.size, 0);
  // One card per distinct position and move, shared by every line that passes through it. Changed on purpose 2026-12-29: the upper bound was a
  // fixed 1800 and had to be raised with every batch of lines. What it guards is the sharing, so it is a share of your moves over all lines (0.46 now).
  const plies = TREES.reduce((a, T) => a + T.P.reduce((b, P) => b + P.moves.split(' ').filter((_, i) => (i % 2 === 0) === (T.side === 'w')).length, 0), 0);
  assert.ok(total > 800 && total < plies / 2, `your moves are shared between lines: ${total} cards for ${plies} moves`);
});

test('FSRS worked values', () => {
  const c0 = { ...CD.learningCard({ today: TODAY, now: NOW, wait: false }) };
  near(c0.S, 3.7145); near(c0.D, 5.1618);
  const base = { ...c0, last: NOW - 4 * 864e5, learnedAt: NOW - 4 * 864e5, reps: 1 };
  near(CD.retrievability(4, 3.7145), 0.8935, 0.001);
  const good = CD.review(base, 3, { today: TODAY, now: NOW });
  near(good.S, 14.80); near(good.D, 5.1618);
  const bad = CD.review(base, 1, { today: TODAY, now: NOW });
  near(bad.S, 1.43); near(bad.D, 6.90);
  assert.equal(bad.due, CD.addDays(TODAY, 1));
});

test('intervals grow on Good, Again is one day, ranges hold, fuzz is deterministic', () => {
  let c = { ...CD.learningCard({ today: TODAY, now: NOW }), id: 'x' };
  let today = TODAY, now = NOW, last = 0;
  const first = CD.review(c, 3, { today, now, id: 'x' });
  assert.equal(first.due, CD.addDays(TODAY, 1), 'first success of a learned card: tomorrow'); assert.equal(first.at, undefined);
  c = first;
  for (let i = 0; i < 8; i++) {
    today = c.due; now = new Date(today + 'T12:00').getTime();
    c = CD.review(c, 3, { today, now, id: 'x' });
    const gap = CD.daysBetween(today, c.due);
    assert.ok(gap >= last, `interval fell: ${gap} < ${last}`); last = gap;
    assert.ok(c.S > 0 && c.D >= 1 && c.D <= 10 && gap >= 1 && gap <= 365);
  }
  assert.ok(last > 30);
  assert.ok(Math.abs(last - c.S * CD.GAP) <= c.S * CD.GAP * 0.05 + 1 || last === 365, 'the gap is where recall is 0.95');
  const slip = CD.review(c, 1, { today: c.due, now, id: 'x' });
  assert.equal(CD.daysBetween(c.due, slip.due), 1); assert.ok(slip.lapses === 1 && slip.S <= c.S);
  for (let i = 0; i < 30; i++) c = CD.review(c, 1, { today: c.due, now, id: 'x' });
  assert.ok(c.D <= 10 && c.S >= 0.1);
  assert.equal(CD.interval(20, 'abc', 3), CD.interval(20, 'abc', 3));
  for (const id of ['a', 'b', 'c', 'd']) { const n = CD.interval(100, id, 4); assert.ok(n >= 44 && n <= 48, `100 * 0.4606 = 46, give or take 5%: ${n}`); }
  assert.ok(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => CD.interval(100, id, 4))).size > 1, 'fuzz spreads cards');
  near(CD.GAP, 0.4606, 0.0001); near(CD.retrievability(100 * CD.GAP, 100), 0.95, 0.0001);
  assert.ok(CD.interval(2, 'a', 1) === 1 && CD.interval(10, 'a', 1) === 5);
  for (const S of [0.1, 1, 3.7, 40, 800, 5000, 100000]) { const n = CD.interval(S, 'a', 1); assert.ok(n >= 1 && n <= 365, `${S}: ${n}`); }
  assert.ok(CD.interval(0.1, 'a', 1) === 1 && CD.interval(1000, 'a', 1) === 365);
});

test('a taught move always right from the next day on is asked on days 1, 4, 11, 26 and 56', () => {
  const noon = d => new Date(CD.addDays(TODAY, d) + 'T12:00').getTime();
  for (const second of [false, true]) for (let k = 0; k < 200; k++) { // second: the look 30 minutes after it was taught, too
    const id = `c-caro-${k.toString(36)}`;
    let c = CD.learningCard({ today: TODAY, now: noon(0) }), day = 1;
    if (second) c = CD.review(c, 3, { today: TODAY, now: noon(0) + 31 * 60000, id });
    for (const want of [1, 4, 11, 26, 56]) {
      assert.ok(Math.abs(day - want) <= Math.round(want * 0.05), `asked on day ${day}, want ${want} (${id})`);
      c = CD.review(c, 3, { today: CD.addDays(TODAY, day), now: noon(day), id });
      day = CD.daysBetween(TODAY, c.due);
    }
  }
});

test('a card saved with a due date keeps it until its next review', () => {
  const [caro] = TREES, id = caro.reg.byPos.values().next().value[0], P = caro.reg.cards.get(id).pieces[0].P;
  const saved = { S: 40, D: 5, due: CD.addDays(TODAY, 40), reps: 4, lapses: 0, last: NOW - 2 * 864e5, learnedAt: NOW - 90 * 864e5 }; // a date from the longer gaps
  const cards = { [caro.key]: { [id]: { ...saved } } };
  CD.ensureCards({ trees: TREES, deck: { ['k-' + P.id]: { id: 'k-' + P.id, kind: 'caro2', piece: P.id, step: 3, due: TODAY, learnedAt: saved.learnedAt } }, cards, cardsV: 1, today: TODAY, now: NOW });
  assert.deepEqual(cards[caro.key][id], saved);
  assert.ok(!CD.isDue(cards[caro.key][id], CD.addDays(TODAY, 39), NOW + 39 * 864e5));
  const day = CD.addDays(TODAY, 40), next = CD.review(cards[caro.key][id], 3, { today: day, now: NOW + 40 * 864e5, id });
  const gap = CD.daysBetween(day, next.due);
  assert.ok(Math.abs(gap - next.S * CD.GAP) <= next.S * CD.GAP * 0.05 + 1, `the new gap starts at its next review: ${gap}`);
});

test('due now and waiting cards', () => {
  const c = CD.learningCard({ today: TODAY, now: NOW });
  assert.ok(!CD.isDue(c, TODAY, NOW) && CD.isPending(c, TODAY, NOW));
  assert.ok(CD.isDue(c, TODAY, NOW + 31 * 60000) && !CD.isPending(c, TODAY, NOW + 31 * 60000));
  assert.ok(CD.isDue({ ...c, due: CD.addDays(TODAY, -1) }, TODAY, NOW));
  assert.ok(!CD.isDue({ ...c, due: CD.addDays(TODAY, 1), at: undefined }, TODAY, NOW));
});

const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const backupDeck = () => JSON.parse(readFileSync(BACKUP, 'utf8')).deck;

test('ensure cards on the private backup', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const deck = backupDeck(), live = new Set(TREES.flatMap(T => T.P.map(P => P.id)));
  const items = Object.values(deck).filter(x => x.kind === 'caro2'), liveItems = items.filter(x => live.has(x.piece));
  assert.equal(liveItems.length, 28);
  const cards = {}, r = CD.ensureCards({ trees: TREES, deck, cards, cardsV: undefined, today: '2026-12-16', now: NOW });
  const n = Object.values(cards).reduce((a, m) => a + Object.keys(m).length, 0);
  assert.equal(r.created, n); assert.ok(n >= 85 && n <= 125, 'about 105 cards, got ' + n);
  // none for the removed pieces: every card is in the registry of its tree
  for (const T of TREES) for (const id of Object.keys(cards[T.key] || {})) assert.ok(T.reg.cards.has(id));
  // the weakest state wins for a shared card, and state comes from the old item
  for (const T of TREES) for (const [id, c] of Object.entries(cards[T.key] || {})) {
    const its = T.reg.cards.get(id).pieces.map(p => deck['k-' + p.P.id]).filter(Boolean);
    assert.ok(its.length && c.S >= 1 && c.D >= 4 && c.D <= 10);
    assert.equal(c.due, its.map(i => i.due).sort()[0]);
    assert.ok(its.every(i => Math.max(1, CD.STEPS_OLD[i.step] || 1) >= c.S));
  }
  const dueNow = TREES.reduce((a, T) => a + CD.dueIds(T.reg, cards[T.key], { today: '2026-12-16', now: NOW }).length, 0);
  console.log(`# ensure cards: ${n} cards, ${dueNow} due on 2026-12-16`);
  assert.ok(dueNow >= 60 && dueNow <= 125, 'about 100 due on day 1, got ' + dueNow);
  // never overwrites, and idempotent
  const snap = JSON.stringify(cards); cards.caro[Object.keys(cards.caro)[0]].S = 77;
  const r2 = CD.ensureCards({ trees: TREES, deck, cards, cardsV: 1, today: '2026-12-16', now: NOW });
  assert.equal(r2.created, 0); assert.equal(cards.caro[Object.keys(cards.caro)[0]].S, 77);
  cards.caro[Object.keys(cards.caro)[0]].S = JSON.parse(snap).caro[Object.keys(cards.caro)[0]].S;
  assert.equal(JSON.stringify(cards), snap);
  // a piece whose line grew gets learning-state cards due tomorrow
  const k = Object.keys(cards.white)[0]; delete cards.white[k];
  const r3 = CD.ensureCards({ trees: TREES, deck, cards, cardsV: 1, today: '2026-12-16', now: NOW });
  assert.equal(r3.created, 1); assert.equal(cards.white[k].due, '2026-12-17'); assert.equal(cards.white[k].at, undefined);
});

function learnedFixture() {
  // learn three Caro pieces now and make every card due
  const deck = {}, cards = { caro: {} };
  for (const id of ['trunk', 'adv5', 'adv5-dxc5']) deck['k-' + id] = { id: 'k-' + id, kind: 'caro2', piece: id, due: '2026-12-10', step: 1, reps: 1, lapses: 0, learnedAt: NOW - 9 * 864e5 };
  CD.ensureCards({ trees: [caro], deck, cards, cardsV: undefined, today: TODAY, now: NOW });
  return { deck, cards };
}
test('the run builder covers every due card once, starting two own moves early', () => {
  const { deck, cards } = learnedFixture();
  const learned = new Set(Object.keys(deck).map(k => deck[k].piece));
  const due = CD.dueIds(caro.reg, cards.caro, { today: TODAY, now: NOW });
  assert.ok(due.length >= 8);
  const out = CD.buildRuns({ regs: [caro.reg], cards, learned, today: TODAY, now: NOW });
  const asked = out.runs.flatMap(r => r.asks.map(a => a.id));
  assert.equal(asked.length, due.length); assert.equal(new Set(asked).size, asked.length);
  assert.deepEqual([...asked].sort(), [...due].sort());
  for (const r of out.runs) {
    assert.ok(learned.has(r.P.id));
    assert.equal(r.start, Math.max(0, r.asks[0].ply - 4));
    assert.ok(r.asks.every((a, i) => i === 0 || a.ply > r.asks[i - 1].ply));
    for (const a of r.asks) assert.equal(r.P.moves.split(' ')[a.ply], caro.reg.cards.get(a.id).san);
  }
  // the biggest line goes first
  assert.ok(out.runs[0].asks.length >= out.runs[out.runs.length - 1].asks.length);
  // not due: nothing is asked; the cap and "most overdue first"
  assert.equal(CD.buildRuns({ regs: [caro.reg], cards, learned, today: CD.addDays(TODAY, -30), now: NOW }).total, 0);
  const few = CD.buildRuns({ regs: [caro.reg], cards, learned, today: TODAY, now: NOW, max: 3 });
  assert.equal(few.total, 3); assert.equal(few.dueTotal, due.length);
  // only one piece
  const one = CD.buildRuns({ regs: [caro.reg], cards, learned, today: TODAY, now: NOW, only: new Set(['adv5']) });
  assert.ok(one.runs.every(r => r.P.id === 'adv5') && one.total > 0);
});
test('runs of two trees take turns', () => {
  const { deck, cards } = learnedFixture();
  const w = TREES[0]; deck['k-' + WPIECES[0].id] = { id: 'k-' + WPIECES[0].id, kind: 'caro2', piece: WPIECES[0].id, due: '2026-12-10', step: 1, reps: 1, lapses: 0, learnedAt: NOW - 9 * 864e5 };
  cards.white = {}; CD.ensureCards({ trees: [w], deck, cards, cardsV: undefined, today: TODAY, now: NOW });
  const learned = new Set(Object.values(deck).map(d => d.piece));
  const out = CD.buildRuns({ regs: [w.reg, caro.reg], cards, learned, today: TODAY, now: NOW });
  assert.deepEqual(out.runs.slice(0, 2).map(r => r.tree), ['white', 'caro']);
});

test('the daily budget', () => {
  assert.equal(CD.budget({ limit: 25, dueNow: 0 }).limit, 25);
  assert.equal(CD.budget({ limit: 25, dueNow: 59 }).limit, 25);
  assert.equal(CD.budget({ limit: 25, dueNow: 60 }).limit, 12);
  assert.equal(CD.budget({ limit: 25, dueNow: 119 }).limit, 12);
  assert.equal(CD.budget({ limit: 25, dueNow: 120 }).limit, 0);
  assert.ok(CD.budget({ limit: 25, newToday: 24 }).canStart && !CD.budget({ limit: 25, newToday: 25 }).canStart);
  assert.ok(!CD.budget({ limit: 25, dueNow: 130 }).canStart);
  // waiting cards are not due now
  const { cards } = learnedFixture(); const id = Object.keys(cards.caro)[0];
  cards.caro[id] = CD.learningCard({ today: TODAY, now: NOW });
  assert.ok(!CD.dueIds(caro.reg, cards.caro, { today: TODAY, now: NOW }).includes(id));
  assert.ok(CD.dueIds(caro.reg, cards.caro, { today: TODAY, now: NOW + 31 * 60000 }).includes(id));
});

test('game grading', () => {
  const { cards } = learnedFixture();
  // everything in the future so nothing is "due" unless we make it so
  for (const c of Object.values(cards.caro)) { c.due = CD.addDays(TODAY, 5); c.learnedAt = NOW - 9 * 864e5; }
  const end = NOW - 864e5;
  const walk = s => CD.gradeGame({ reg: caro.reg, cards: cards.caro, san: s, end, today: TODAY, now: NOW });
  const adv5 = PIECES.find(P => P.id === 'adv5').moves.split(' ');
  const r1 = walk([...adv5.slice(0, 7), 'Nc6']); // 3...c5 4.dxc5 and then 4...Nc6 instead of e6
  assert.ok(r1.left && r1.left.played === 'Nc6' && r1.left.ply === 7);
  // a line you left: the card becomes due today, with a lapse
  const leave = walk('e4 c6 d4 d5 e5 Qd7'.split(' '));
  assert.ok(leave.left && leave.left.played === 'Qd7' && leave.grades.length === 1 && leave.grades[0].G === 1);
  const id = leave.grades[0].id, c = cards.caro[id];
  const after = CD.review(c, 1, { today: TODAY, now: NOW, id, dueToday: true });
  assert.equal(after.due, TODAY); assert.equal(after.lapses, 1);
  assert.ok(CD.isDue(after, TODAY, NOW));
  // played before the card existed: nothing changes
  const early = CD.gradeGame({ reg: caro.reg, cards: cards.caro, san: 'e4 c6 d4 d5 e5 Qd7'.split(' '), end: NOW - 20 * 864e5, today: TODAY, now: NOW });
  assert.equal(early.grades.length, 0);
  // following the line: Good only for due cards
  const follow = walk(adv5.slice(0, 8));
  assert.equal(follow.grades.length, 0, 'not due: nothing graded');
  for (const c2 of Object.values(cards.caro)) c2.due = CD.addDays(TODAY, -1);
  const follow2 = walk(adv5.slice(0, 8));
  assert.ok(follow2.grades.length >= 2 && follow2.grades.every(g => g.G === 3));
});
test('the other book move at a position with two cards is Good', () => {
  // find a position of the Caro-Kann where you have two moves
  const two = [...caro.reg.byPos.entries()].find(([, ids]) => ids.length > 1);
  assert.ok(two, 'the tree has positions with several moves');
  const [pos, ids] = two;
  const cards = {}; for (const id of ids) cards[id] = { ...CD.learningCard({ today: TODAY, now: NOW, wait: false }), due: CD.addDays(TODAY, -2), learnedAt: NOW - 9 * 864e5 };
  // a SAN path to pos: take the first piece that has it
  const card0 = caro.reg.cards.get(ids[0]), { P, ply } = card0.pieces[0];
  const path = P.moves.split(' ').slice(0, ply);
  const other = caro.reg.cards.get(ids[1]);
  const r = CD.gradeGame({ reg: caro.reg, cards, san: [...path, other.san], end: NOW, today: TODAY, now: NOW });
  assert.equal(r.left, null); assert.deepEqual(r.grades, [{ id: ids[1], G: 3 }]);
  void pos;
});

test('waiting cards are asked only when you check early', () => {
  const { deck, cards } = learnedFixture();
  const learned = new Set(Object.values(deck).map(d => d.piece));
  const id = Object.keys(cards.caro)[0];
  for (const k of Object.keys(cards.caro)) cards.caro[k].due = CD.addDays(TODAY, 3);
  cards.caro[id] = CD.learningCard({ today: TODAY, now: NOW });
  assert.equal(CD.buildRuns({ regs: [caro.reg], cards, learned, today: TODAY, now: NOW }).total, 0);
  const early = CD.buildRuns({ regs: [caro.reg], cards, learned, today: TODAY, now: NOW, pending: true });
  assert.equal(early.total, 1); assert.equal(early.runs[0].asks[0].id, id);
  assert.equal(CD.pendingAt(caro.reg, cards.caro, { today: TODAY, now: NOW }), cards.caro[id].at);
});
test('a card slipped in a run and graded Again comes back tomorrow, the others keep their dates', () => {
  const { cards } = learnedFixture(); const ids = Object.keys(cards.caro);
  const before = JSON.parse(JSON.stringify(cards.caro));
  cards.caro[ids[0]] = CD.review(cards.caro[ids[0]], 1, { today: TODAY, now: NOW, id: ids[0] });
  assert.equal(cards.caro[ids[0]].due, CD.addDays(TODAY, 1));
  for (const id of ids.slice(1)) assert.deepEqual(cards.caro[id], before[id]);
});

test('the speed of his moves: Fast 250, Normal 700 (the default), Slow 1200', () => {
  assert.equal(CD.speedMs('f'), 250);
  assert.equal(CD.speedMs('n'), 700);
  assert.equal(CD.speedMs('s'), 1200);
  assert.equal(CD.speedMs(undefined), 700);
  assert.equal(CD.speedMs('x'), 700);
  // the Me page's default is Normal
  // (the prefs defaults moved from app.js to js/looks.js with the looks work, so the migration is node-testable)
  const looks = readFileSync(new URL('../js/looks.js', import.meta.url), 'utf8');
  assert.match(looks, /PREF_DEF = \{[^}]*speed: 'n'/);
});

/* ---- what he remembers (docs/specs/2026-12-24-remembering-openings.md, change 4) ---- */
const at = d => new Date(CD.addDays(TODAY, d) + 'T12:00').getTime();
// a move taught on day 0, then answered: grades is [[day, 3 or 1], ...]
const taught = (grades = [], id = 'c-caro-x') => grades.reduce((c, [d, G]) => CD.review(c, G, { today: CD.addDays(TODAY, d), now: at(d), id }), CD.learningCard({ today: TODAY, now: at(0) }));
const heldOn = (c, d) => CD.held(c, CD.addDays(TODAY, d));

test('held: right on a day after it was taught, no slip since and not long overdue', () => {
  assert.equal(CD.held(undefined, TODAY), false);
  assert.equal(heldOn(taught(), 0), false, 'a new card');
  assert.equal(heldOn(taught(), 1), false, 'never answered');
  const sameDay = taught([[0, 3]]);
  assert.equal(heldOn(sameDay, 0), false, 'the look 30 minutes later');
  assert.equal(heldOn(taught([[0, 3], [0, 3]]), 0), false, 'twice on the teaching day');
  const next = taught([[0, 3], [1, 3]]);
  assert.equal(heldOn(next, 1), true, 'right the next day');
  assert.equal(heldOn(taught([[1, 3]]), 1), true, 'the same without the second look');
  assert.equal(heldOn(taught([[1, 3], [4, 1]]), 4), false, 'the day of a slip');
  assert.equal(heldOn(taught([[1, 3], [4, 1]]), 5), false, 'the day after a slip');
  const stale = { ...next, S: 2 };
  assert.ok(CD.recall(stale, CD.addDays(TODAY, 30)) < 0.8);
  assert.equal(heldOn(stale, 30), false, 'long overdue');
  const cards = { a: next, b: next, c: taught() }, day = CD.addDays(TODAY, 1);
  assert.equal(CD.lineHeld(cards, ['a', 'b'], day), true);
  assert.equal(CD.lineHeld(cards, ['a', 'b', 'c'], day), false, 'one move not held');
  assert.equal(CD.lineHeld(cards, ['a', 'missing'], day), false);
  assert.equal(CD.lineHeld(cards, [], day), false);
});

test('a line\'s recall is the chance to play all of it: nine moves at 97% are 76%', () => {
  const S = 1 / ((0.97 ** -2 - 1) * 81 / 19); // recall 0.97 one day after the last look
  const ids = [...'abcdefghi'], cards = Object.fromEntries(ids.map(id => [id, { S, D: 5, due: CD.addDays(TODAY, 2), last: at(-1) }]));
  near(CD.recall(cards.a, TODAY), 0.97, 0.0001);
  assert.equal(Math.round(CD.lineRecall(cards, ids, TODAY) * 100), 76);
  assert.equal(CD.lineRecall(cards, [], TODAY), 0);
  assert.equal(CD.lineRecall({}, ids, TODAY), 0);
});

test('held agrees on two devices after a merge, and a stale device brings no old cards back', async () => {
  const { mergeCards } = await import('../js/merge.js');
  const { splitOld } = await import('../js/openreset.js');
  const first = taught([[1, 3]]); // both devices have this
  const newGap = CD.review(first, 3, { today: CD.addDays(TODAY, 4), now: at(4), id: 'c-caro-x' });
  // an old version reviews it later, with the longer gap (recall 0.9: about S days)
  const oldGap = { ...CD.review(newGap, 1, { today: CD.addDays(TODAY, 6), now: at(6), id: 'c-caro-x' }) };
  const oldRight = { ...newGap, last: at(6), reps: newGap.reps + 1, due: CD.addDays(TODAY, 6 + Math.round(newGap.S)) };
  for (const later of [oldGap, oldRight]) {
    const here = mergeCards({ x: newGap }, { x: later }), there = mergeCards({ x: later }, { x: newGap });
    assert.deepEqual(here.x, later, 'the later review wins');
    assert.deepEqual(there.x, later);
    for (const d of [6, 7, 20]) assert.equal(heldOn(here.x, d), heldOn(there.x, d));
  }
  // started over on day 10: the card is new here, the other device still has the old one, reviewed later
  const reset = at(10), fresh = CD.learningCard({ today: CD.addDays(TODAY, 10), now: at(10) + 1 });
  const stale = { ...first, last: at(11), due: CD.addDays(TODAY, 40) };
  for (const m of [mergeCards({ x: fresh }, { x: stale }), mergeCards({ x: stale }, { x: fresh })]) {
    const { map } = splitOld(m, ['x'], reset);
    assert.ok(!map.x || map.x.learnedAt > reset, 'what is left is never the old card');
  }
  assert.deepEqual(splitOld({ x: stale }, ['x'], reset).map, {});
});
