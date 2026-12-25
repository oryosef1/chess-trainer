// Structure of the week (docs/specs/2026-12-22-structures.md): the progress rules, moving from one structure to the next, today's task, the
// reviews of the check, the goals of the two play-outs, the content of every structure (seven days, legal moves, the structure on the board, no
// position twice) and the Hebrew of every sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as ST from '../js/struct.js';
import { shapes, MIN } from '../js/gamestruct.js';
import { PER, T, allSamples } from '../js/structtext.js';
import { mergeMeta, mergeItem } from '../js/merge.js';
import { nextStep } from '../js/srs.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_STRUCT } = await import('../js/i18n-he-struct.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const DATA = Object.fromEntries(ST.STRUCTS.map(s => [s.id, JSON.parse(read('../' + s.file))]));

test('seven days in order; a day keeps its first date, the counts only grow', () => {
  const meta = {};
  assert.equal(ST.nextDay(meta), 1); assert.equal(ST.doneCount(meta), 0);
  ST.finishDay(meta, 1, '2026-12-22');
  assert.equal(ST.nextDay(meta), 2); assert.ok(ST.dayDone(meta, 1));
  ST.finishDay(meta, 1, '2026-12-24'); // done again
  assert.deepEqual(ST.stateOf(meta), { d1: '2026-12-22', n: 2, last: '2026-12-24' });
  ST.finishDay(meta, 7, '2026-12-25', 6); ST.finishDay(meta, 7, '2026-12-26', 4);
  assert.equal(ST.stateOf(meta).best, 6);
  for (let d = 2; d <= 6; d++) ST.finishDay(meta, d, '2026-12-27');
  assert.equal(ST.nextDay(meta), 0); assert.equal(ST.doneCount(meta), ST.DAYS);
  assert.deepEqual(Object.keys(meta.struct), ['sicilian']);
});

test('today: one new day a calendar day, reviews first, nothing when the week is done', () => {
  const meta = {}, deck = {};
  assert.deepEqual(ST.structTask(meta, deck, '2026-12-22'), { id: 'sicilian', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  ST.finishDay(meta, 1, '2026-12-22');
  assert.equal(ST.structTask(meta, deck, '2026-12-22'), null);
  assert.equal(ST.structTask(meta, deck, '2026-12-23').href, '#structure-d2');
  const it = ST.newReview('c1', '2026-12-22'); deck[it.id] = it;
  assert.deepEqual(ST.structTask(meta, deck, '2026-12-22'), { id: 'sicilian', kind: 'review', n: 1, minutes: 2, href: '#structure-review' });
  deck[it.id] = { ...it, due: '2027-01-05' };
  assert.equal(ST.structTask(meta, deck, '2026-12-22'), null);
  for (let d = 2; d <= 7; d++) ST.finishDay(meta, d, '2026-12-23');
  assert.equal(ST.structTask(meta, deck, '2026-12-28', ['sicilian']), null);
  assert.equal(ST.structTask(undefined, undefined, '2026-12-28').day, 1);
});

const finishAll = (meta, id, date) => { for (let d = 1; d <= ST.DAYS; d++) ST.finishDay(meta, d, date, null, id); };

test('the current structure is the first one not finished; the next starts the day after, never two new days on one date', () => {
  assert.deepEqual(ST.STRUCTS.map(s => s.id), ['sicilian', 'iqp', 'caro', 'chain', 'sicblack', 'carlsbad']);
  const meta = {};
  assert.equal(ST.currentId(meta), 'sicilian');
  for (let d = 1; d <= 6; d++) ST.finishDay(meta, d, '2026-12-20');
  assert.equal(ST.currentId(meta), 'sicilian');
  ST.finishDay(meta, 7, '2026-12-22', 8);
  assert.equal(ST.currentId(meta), 'iqp');
  assert.equal(ST.structTask(meta, {}, '2026-12-22'), null);
  assert.deepEqual(ST.structTask(meta, {}, '2026-12-23'), { id: 'iqp', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  const before = JSON.stringify(meta.struct.sicilian);
  ST.finishDay(meta, 1, '2026-12-23', null, 'iqp');
  assert.equal(JSON.stringify(meta.struct.sicilian), before, 'the finished one is not touched');
  // a finished day done again counts for that date too: no new day after it
  ST.finishDay(meta, 3, '2026-12-24', null, 'sicilian');
  assert.equal(ST.lastDate(meta), '2026-12-24');
  assert.equal(ST.structTask(meta, {}, '2026-12-24'), null);
  assert.equal(ST.structTask(meta, {}, '2026-12-25').href, '#structure-d2');
  finishAll(meta, 'iqp', '2026-12-26');
  assert.equal(ST.currentId(meta), 'caro');
  assert.deepEqual(ST.structTask(meta, {}, '2026-12-27'), { id: 'caro', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  finishAll(meta, 'caro', '2026-12-28');
  assert.equal(ST.currentId(meta), 'chain');
  assert.deepEqual(ST.structTask(meta, {}, '2026-12-29'), { id: 'chain', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  finishAll(meta, 'chain', '2026-12-30');
  assert.equal(ST.currentId(meta), 'sicblack');
  assert.deepEqual(ST.structTask(meta, {}, '2026-12-31'), { id: 'sicblack', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  finishAll(meta, 'sicblack', '2026-12-30');
  assert.equal(ST.currentId(meta), 'carlsbad');
  assert.deepEqual(ST.structTask(meta, {}, '2026-12-31'), { id: 'carlsbad', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
  finishAll(meta, 'carlsbad', '2026-12-31');
  assert.equal(ST.currentId(meta), null);
  assert.equal(ST.structTask(meta, {}, '2027-01-01'), null);
});

test('reviews of all structures come up together, also those of a finished one', () => {
  const meta = {}, deck = {};
  finishAll(meta, 'sicilian', '2026-12-20');
  const a = ST.newReview('c1', '2026-12-22'), b = ST.newReview('c1', '2026-12-22', 'iqp');
  assert.notEqual(a.id, b.id); assert.equal(b.id, 'st-iqp-c1'); assert.equal(b.struct, 'iqp');
  deck[a.id] = a;
  assert.deepEqual(ST.structTask(meta, deck, '2026-12-22'), { id: 'sicilian', kind: 'review', n: 1, minutes: 2, href: '#structure-review' });
  deck[b.id] = b;
  assert.equal(ST.structTask(meta, deck, '2026-12-22').n, 2);
  assert.deepEqual(ST.dueReviews(deck, '2026-12-22').map(x => x.struct).sort(), ['iqp', 'sicilian']);
  assert.deepEqual(ST.dueReviews(deck, '2026-12-22', 'iqp').map(x => x.id), ['st-iqp-c1']);
});

test('without a Sicilian switched on the isolated pawn comes first', () => {
  assert.deepEqual(ST.idsFor(false), ['iqp', 'caro', 'chain', 'carlsbad']); assert.deepEqual(ST.idsFor(true), ['sicilian', 'iqp', 'caro', 'chain', 'sicblack', 'carlsbad']);
  assert.equal(ST.currentId({}, ST.idsFor(false)), 'iqp');
  assert.deepEqual(ST.structTask({}, {}, '2026-12-22', ST.idsFor(false)), { id: 'iqp', kind: 'day', day: 1, minutes: ST.MINUTES, href: '#structure-d1' });
});

test('progress and reviews of two structures merge between two devices', () => {
  const base = {};
  for (let d = 1; d <= 6; d++) ST.finishDay(base, d, '2026-12-20');
  const phone = structuredClone(base), laptop = structuredClone(base);
  ST.finishDay(phone, 7, '2026-12-22', 7);
  for (const m of [mergeMeta(base, phone, laptop), mergeMeta(base, laptop, phone)]) {
    assert.equal(ST.doneCount(m), 7); assert.equal(ST.currentId(m), 'iqp'); assert.equal(ST.stateOf(m).best, 7);
  }
  // one device goes on to the next structure while the other does an old day again
  const next = structuredClone(phone), again = structuredClone(phone);
  ST.finishDay(next, 1, '2026-12-23', null, 'iqp'); ST.finishDay(again, 7, '2026-12-23', 8);
  for (const m of [mergeMeta(phone, next, again), mergeMeta(phone, again, next)]) {
    assert.equal(ST.doneCount(m, 'iqp'), 1); assert.equal(ST.doneCount(m), 7); assert.equal(ST.stateOf(m).best, 8);
  }
  const a = ST.newReview('c2', '2026-12-22', 'iqp'), b = { ...a, due: '2026-12-25', step: 0, reps: 1, last: 5 };
  assert.equal(mergeItem(a, b), b); assert.equal(mergeItem(b, a), b);
});

test('a missed check position is a deck item on the app ladder', () => {
  const it = ST.newReview('c3', '2026-12-22');
  assert.equal(it.id, 'st-sicilian-c3'); assert.equal(it.kind, 'struct'); assert.equal(it.id, ST.reviewId('c3'));
  assert.equal(nextStep(it, false).days, 1); assert.equal(nextStep(it, true).days, 3);
  const deck = { a: ST.newReview('c2', '2026-12-21'), b: it, c: { kind: 'rc', due: '2026-12-01' }, d: { ...ST.newReview('c4', '2026-12-30') } };
  assert.deepEqual(ST.dueReviews(deck, '2026-12-22').map(x => x.key), ['c2', 'c3']);
});

test('the outpost goal: his knight stands on the square, nothing small can take it, three turns in a row', () => {
  const safe = '6k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1', taken = '6k1/4bppp/4p3/3N4/8/8/5PPP/6K1 w - - 0 1', none = '6k1/5ppp/8/8/8/2N5/5PPP/6K1 w - - 0 1';
  const goal = { type: 'outpost', square: 'd5', hold: 2, max: 25 };
  assert.ok(ST.outpost(new Chess(safe), 'd5', 'w')); assert.ok(!ST.outpost(new Chess(taken), 'd5', 'w')); assert.ok(!ST.outpost(new Chess(none), 'd5', 'w'));
  assert.equal(ST.judgeGoal(goal, 'w', { fens: [none, safe, safe], win: 60, moves: 4 }), null);
  assert.deepEqual(ST.judgeGoal(goal, 'w', { fens: [none, safe, safe, safe], win: 60, moves: 5 }), { won: true, why: 'outpost' });
  assert.equal(ST.judgeGoal(goal, 'w', { fens: [safe, none, safe, safe], win: 60, moves: 5 }), null);
  assert.deepEqual(ST.judgeGoal(goal, 'w', { fens: [safe], win: 20, moves: 5 }), { won: false, why: 'worse' });
  assert.deepEqual(ST.judgeGoal(goal, 'w', { fens: [none], win: 60, moves: 25 }), { won: false, why: 'slow' });
});

test('the break goal: the pawn has gone from one square to the other, and two moves later he is not worse', () => {
  const before = '6k1/5ppp/3p4/8/8/8/5PPP/6K1 b - - 0 1', after = '6k1/5ppp/8/3p4/8/8/5PPP/6K1 b - - 0 1';
  const goal = { type: 'break', from: 'd6', to: 'd5', hold: 2, max: 25 };
  assert.equal(ST.judgeGoal(goal, 'b', { fens: [before, before], win: 55, moves: 1 }), null);
  assert.equal(ST.judgeGoal(goal, 'b', { fens: [before, after], win: 55, moves: 2 }), null);
  assert.deepEqual(ST.judgeGoal(goal, 'b', { fens: [before, after, after, after], win: 55, moves: 3 }), { won: true, why: 'break' });
  assert.equal(ST.judgeGoal(goal, 'b', { fens: [before, after, after, after], win: 40, moves: 3 }), null);
});

test('the blockade goal: a piece of his stays in front of the pawn, or he takes the pawn', () => {
  const free = '6k1/5ppp/5n2/8/3P4/8/5PPP/6K1 b - - 0 1', on = '6k1/5ppp/8/3n4/3P4/8/5PPP/6K1 b - - 0 1';
  const goal = { type: 'blockade', square: 'd5', pawn: 'd4', hold: 2, max: 25, floor: 30, ok: 45 };
  assert.ok(ST.blocks(new Chess(on), goal, 'b')); assert.ok(!ST.blocks(new Chess(free), goal, 'b'));
  assert.equal(ST.judgeGoal(goal, 'b', { fens: [free, on, on], win: 55, moves: 3 }), null);
  assert.deepEqual(ST.judgeGoal(goal, 'b', { fens: [free, on, on, on], win: 55, moves: 4 }), { won: true, why: 'blockade' });
  assert.equal(ST.judgeGoal(goal, 'b', { fens: [free, on, on, on], win: 40, moves: 4 }), null);
  // taking the pawn: he is to move with a rook on d8, takes d4, and two moves later is clearly fine
  const c = new Chess('3r2k1/5ppp/8/8/3P4/8/5PPP/6K1 b - - 0 1'), fens = [c.fen()];
  for (const m of ['Rxd4', 'g3', 'h6', 'h3', 'h5']) { c.move(m); fens.push(c.fen()); }
  assert.equal(ST.judgeGoal(goal, 'b', { fens: fens.slice(0, 2), win: 80, moves: 1 }), null);
  assert.deepEqual(ST.judgeGoal(goal, 'b', { fens, win: 80, moves: 3 }), { won: true, why: 'taken' });
  assert.equal(ST.judgeGoal(goal, 'b', { fens, win: 55, moves: 3 }), null, 'a pawn that costs too much does not count');
});

// the positions after each of the moves, from `fen`
const line = (fen, ...moves) => { const c = new Chess(fen); return [c.fen(), ...moves.map(m => { c.move(m); return c.fen(); })]; };

test('a position is settled once nothing is left to take back and he is not in check', () => {
  const at = (fen, ...moves) => ST.settled(line(fen, ...moves));
  assert.ok(at('6k1/5ppp/8/3P4/8/8/5PPP/6K1 b - - 0 1'));
  // Bxd5 and his e6 pawn can take the bishop: still going on; after exd5 it is over
  const hit = '6k1/5ppp/4p3/3n4/8/5B2/5PPP/6K1 w - - 0 1';
  assert.ok(!at(hit, 'Bxd5'));
  assert.ok(at(hit, 'Bxd5', 'exd5'), 'he took back and nothing answers that');
  assert.ok(!at('6k1/5ppp/4p3/3p4/4P3/8/5PPP/6K1 w - - 0 1', 'exd5'), 'a pawn for a pawn, not yet taken back');
  assert.ok(at('6k1/5ppp/8/3p4/8/8/5PPP/3R2K1 w - - 0 1', 'Rxd5'), 'nothing of his reaches d5');
  // only the queen can take back a defended pawn: that loses, so nothing is pending
  assert.ok(at('3q2k1/5ppp/8/3p4/2P1P3/8/5PPP/6K1 w - - 0 1', 'cxd5'));
  assert.ok(!at('6k1/5ppp/8/8/3pP3/8/5PPP/2B3K1 b - - 0 1', 'h6', 'Bf4', 'd3', 'Bg3', 'd2', 'Bf4', 'd1=Q+'), 'in check');
  // en passant: the pawn stands where it moved to, not where his pawn was
  assert.ok(!at('6k1/2p2ppp/8/3pP3/8/8/5PPP/6K1 w - d6 0 1', 'exd6'));
});

test('no goal is judged in the middle of an exchange', () => {
  const goal = { type: 'outpost', square: 'd5', hold: 2, max: 25 };
  // his knight has stood on d5 for three turns; now his bishop on g4 is taken and he has to take back first
  const fens = line('6k1/5pp1/7p/3N4/6B1/8/5PPP/3R2K1 b - - 0 1', 'h5', 'h3', 'Kh7', 'Kh2', 'hxg4');
  assert.equal(ST.judgeGoal(goal, 'w', { fens, win: 60, moves: 3 }), null);
  assert.equal(ST.judgeGoal({ ...goal, max: 3 }, 'w', { fens, win: 60, moves: 3 }), null, 'the move limit waits too');
  assert.deepEqual(ST.judgeGoal(goal, 'w', { fens, win: 20, moves: 3 }), { won: false, why: 'worse' });
  const after = [...fens, ...line(fens[fens.length - 1], 'hxg4', 'Kg8').slice(1)];
  assert.deepEqual(ST.judgeGoal(goal, 'w', { fens: after, win: 60, moves: 4 }), { won: true, why: 'outpost' });
});

/* ---- the content ---- */
const pawnsOf = (c, col) => 'abcdefgh'.split('').flatMap(f => [2, 3, 4, 5, 6, 7].filter(r => { const p = c.get(f + r); return p && p.type === 'p' && p.color === col; }).map(() => f));
const openSicilian = c => !pawnsOf(c, 'w').includes('d') && !pawnsOf(c, 'b').includes('c');
const IN = {
  sicilian: openSicilian,
  sicblack: openSicilian,
  // one side's only d-pawn stands on its fourth rank with no c- or e-pawn beside it, and the other side has no d-pawn
  iqp: c => [['w', 'd4', 'b'], ['b', 'd5', 'w']].some(([col, home, other]) => {
    const p = c.get(home), his = pawnsOf(c, col);
    return !!p && p.type === 'p' && p.color === col && !his.includes('c') && !his.includes('e') && his.filter(f => f === 'd').length === 1 && !pawnsOf(c, other).includes('d');
  }),
  // White: a pawn on d4, a c-pawn and no e-pawn. Black: no d-pawn, pawns on e6 and on c6 (or still on c7)
  caro: c => {
    const at = (sq, col) => { const p = c.get(sq); return !!p && p.type === 'p' && p.color === col; };
    const w = pawnsOf(c, 'w'), b = pawnsOf(c, 'b');
    return at('d4', 'w') && w.filter(f => f === 'd').length === 1 && w.includes('c') && !w.includes('e') && !b.includes('d') && at('e6', 'b') && (at('c6', 'b') || at('c7', 'b'));
  },
  // White: pawns on d4 and e5. Black: pawns on d5 and e6. The c-pawns: at home, on c3, c5, c6 or gone
  chain: c => {
    const at = (sq, col) => { const p = c.get(sq); return !!p && p.type === 'p' && p.color === col; };
    const only = (col, ok) => [2, 3, 4, 5, 6, 7].every(r => !at('c' + r, col) || ok.includes(r));
    return at('d4', 'w') && at('e5', 'w') && at('d5', 'b') && at('e6', 'b') && only('w', [2, 3]) && only('b', [7, 6, 5]);
  },
  // White: pawns on d4 and e2 or e3, no c-pawn. Black: pawns on d5 and c6, no e-pawn
  carlsbad: c => {
    const at = (sq, col) => { const p = c.get(sq); return !!p && p.type === 'p' && p.color === col; };
    const w = pawnsOf(c, 'w'), b = pawnsOf(c, 'b');
    return at('d4', 'w') && (at('e2', 'w') || at('e3', 'w')) && !w.includes('c') && at('d5', 'b') && at('c6', 'b') && !b.includes('e')
      && w.filter(f => f === 'd').length === 1 && b.filter(f => f === 'd').length === 1;
  },
};
const legal = (fen, san) => new Chess(fen).moves().some(m => m === san);   // the course screen compares SAN
// the sides of days 5 and 6: White then Black, except where the course is Black's alone
const SIDES = { sicblack: ['b', 'b'] };

for (const { id } of ST.STRUCTS) {
  const D = DATA[id], inStruct = fen => IN[id](new Chess(fen));

  test(`${id}: day 1 is facts and then four questions; day 4 has three plans, one right; day 7 has eight positions`, () => {
    assert.equal(D.id, id);
    const show = D.day1.steps.filter(s => s.t === 'show'), ask = D.day1.steps.filter(s => s.t !== 'show');
    assert.ok(show.length >= 8); assert.equal(ask.length, 4);
    assert.ok(D.day1.steps.indexOf(ask[0]) === show.length, 'the questions come after the facts');
    for (const s of ask) assert.equal(s.options.filter(o => o.ok).length, 1);
    assert.equal(D.day4.length, 6);
    for (const x of D.day4) { assert.equal(x.plans.length, 3); assert.equal(x.plans.filter(p => p.ok).length, 1); assert.ok(inStruct(x.fen), x.fen); }
    assert.equal(D.check.length, 8); assert.equal(new Set(D.check.map(x => x.key)).size, 8);
  });

  test(`${id}: every accepted move is legal; the check and the play-outs are in the structure`, () => {
    for (const x of [...D.day4, ...D.check]) for (const u of x.accept) assert.ok(legal(x.fen, u), x.fen + ' ' + u);
    for (const x of D.check) assert.ok(inStruct(x.fen), x.key);
    for (const k of ['day5', 'day6']) { assert.ok(inStruct(D[k].fen), k); assert.equal(new Chess(D[k].fen).turn(), D[k].me, k); assert.ok(PER[id].goalWon[D[k].goal.type], k); }
    assert.deepEqual([D.day5.me, D.day6.me], SIDES[id] || ['w', 'b']);
  });

  test(`${id}: days 2 and 3 are real games with a source, replayable, Black wins one`, () => {
    const games = [...D.games.d2, ...D.games.d3];
    assert.equal(D.games.d2.length, 1); assert.equal(D.games.d3.length, 2);
    assert.ok(games.some(m => m.result === '0-1'));
    for (const m of games) {
      assert.match(m.url, /^https:\/\/lichess\.org\/broadcast\//); assert.ok(m.white && m.black && m.event);
      const c = new Chess(), fens = []; for (const s of m.san) { fens.push(c.fen()); c.move(s); }
      assert.ok(m.moments.length >= 3);
      for (const x of m.moments) { const at = new Chess(fens[x.ply]); assert.equal(at.turn(), m.winner); assert.equal(m.san[x.ply], x.san); assert.equal(at.move(x.san).lan, x.uci); assert.ok(x.accept.includes(x.uci)); }
    }
  });
}

test('no position is used twice, also not mirrored, with the colours swapped or in another structure', () => {
  const grid = fen => fen.split(' ')[0].split('/').map(r => r.replace(/\d/g, n => '.'.repeat(+n)));
  const flip = g => g.map(r => [...r].reverse().join(''));
  const swap = g => [...g].reverse().map(r => [...r].map(ch => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join(''));
  const canon = fen => { const g = grid(fen); return [g, flip(g), swap(g), flip(swap(g))].map(x => x.join('/')).sort()[0]; };
  const all = Object.values(DATA).flatMap(D => [...D.day4, ...D.check, D.day5, D.day6]).map(x => canon(x.fen));
  assert.equal(new Set(all).size, all.length);
});

/* ---- the Hebrew ---- */
const strings = () => {
  const out = [...allSamples()];
  const add = x => { if (typeof x === 'string' && x) out.push(x); };
  for (const D of Object.values(DATA)) {
    for (const s of D.day1.steps) { add(s.title); (s.text || []).forEach(add); add(s.q); add(s.ask); add(s.why); (s.options || []).forEach(o => { add(o.t); add(o.why); }); }
    for (const x of D.day4) { add(x.note); add(x.why); x.plans.forEach(p => { add(p.t); add(p.why); }); }
    for (const x of D.check) add(x.why);
    for (const m of [...D.games.d2, ...D.games.d3]) { add(m.plan); m.moments.forEach(g => add(g.note)); }
    for (const k of ['day5', 'day6']) { add(D[k].text); add(D[k].src); add(D[k].goalText); }
  }
  return [...new Set(out)];
};

test('every sentence of the screens and the data has Hebrew with its placeholders', () => {
  const miss = [];
  for (const s of strings()) { const t = mask(s).t; if (!HE[t] && !hasHebrew(s)) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []);
  for (const [k, v] of Object.entries(HE_STRUCT)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); }
  assert.ok(Object.keys(HE_STRUCT).length > 150);
});

// app.js builds these three lines around the master's name (the guess screen of days 2 and 3), so each name needs its own entries
test('the lines that name a master have Hebrew', () => {
  const miss = [];
  for (const D of Object.values(DATA)) for (const m of [...D.games.d2, ...D.games.d3]) {
    const who = m.winner === 'w' ? m.w : m.b;
    for (const s of [`Move 16: what did ${who} play?`, `${who} played e4.`, `Good, that works too. ${who} played e4.`]) if (!HE[mask(s).t]) miss.push(mask(s).t);
  }
  assert.deepEqual([...new Set(miss)], []);
});

test('it is wired: shell, index, dictionary, the view and the Train row; the licence names the source', () => {
  const sw = read('../sw.js'), idx = read('../index.html'), app = read('../js/app.js');
  for (const f of ['./js/struct.js', './js/structtext.js', './js/structui.js', './js/i18n-he-struct.js', ...ST.STRUCTS.map(s => './' + s.file)]) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/struct.js', 'js/structtext.js', 'js/structui.js']) assert.ok(idx.includes(f), f);
  assert.match(read('../js/i18n-he.js'), /from '\.\/i18n-he-struct\.js'/);
  assert.match(app, /from '\.\/structui\.js'/); assert.match(app, /structure: \(a, b\) => structUI\(\)\.route/); assert.match(app, /href: '#structure'/);
  const lic = read('../LICENSES.md');
  for (const { id, file } of ST.STRUCTS) {
    assert.match(lic, new RegExp(file.replace('data/', '').replace('.', '\\.') + '[\\s\\S]*CC BY-SA 4\\.0'));
    assert.equal(PER[id].days.length, ST.DAYS); assert.equal(PER[id].why.length, ST.DAYS);
  }
});

// "the g7 bishop" is ⟦square⟧ ⟦piece⟧ in the English; Hebrew says the piece first: "ה⟦piece⟧ ב־⟦square⟧". The other way round reads "the g7 on bishop".
test('no Hebrew sentence swaps a piece and its square', () => {
  const bad = [];
  for (const [en, he] of Object.entries(HE)) for (const [, a, b] of en.matchAll(/(?:[Tt]he|[Yy]our|[Hh]is) ⟦(\d+)⟧ ⟦(\d+)⟧/g))
    if (new RegExp(`⟦${a}⟧ (?:שלך |שלו |של הלבן |של השחור )?[במ]־⟦${b}⟧`).test(he)) bad.push(en + ' => ' + he);
  assert.deepEqual(bad, []);
});

test('a day counts for the date it was started on, and leaves the next date its own day', () => {
  const meta = {};
  ST.finishDay(meta, 1, '2026-12-22');   // started on the 22nd, finished after midnight: the caller gives the start date
  assert.equal(ST.stateOf(meta).d1, '2026-12-22');
  assert.equal(ST.structTask(meta, {}, '2026-12-23').href, '#structure-d2');
  // an older start date never moves the last finished date back
  ST.finishDay(meta, 2, '2026-12-24');
  ST.finishDay(meta, 1, '2026-12-23');
  assert.equal(ST.lastDate(meta), '2026-12-24');
});

/* ---- what a play-out says ---- */
test('an outpost knight that can be taken: the piece that can take it is named', () => {
  // cheapest first: the pawn before the knight
  assert.deepEqual(ST.takerOf('6k1/3n1ppp/5p2/4N3/8/8/5PPP/6K1 w - - 0 1', 'e5', 'w'), { type: 'p', square: 'f6', legal: true });
  assert.deepEqual(ST.takerOf('6k1/3n1ppp/8/4N3/8/8/5PPP/6K1 w - - 0 1', 'e5', 'w'), { type: 'n', square: 'd7', legal: true });
  // the d7 knight is pinned to its king: it only looks at the square
  assert.deepEqual(ST.takerOf('3k4/3n1ppp/8/4N3/8/8/5PPP/3R2K1 w - - 0 1', 'e5', 'w'), { type: 'n', square: 'd7', legal: false });
  assert.equal(ST.takerOf('3r2k1/5ppp/8/4N3/8/8/5PPP/6K1 w - - 0 1', 'e5', 'w'), null, 'a rook does not count');
  assert.equal(ST.takerOf('6k1/3n1ppp/8/8/8/5N2/5PPP/6K1 w - - 0 1', 'e5', 'w'), null, 'no knight of his there');
  assert.equal(T.onSquare('e5', 'knight', 'd7'), 'On e5, but his knight on d7 can take it.');
});

test('out of time in a better position: said as not reached and better, not as failure', () => {
  assert.equal(ST.lostKey('slow', 86), 'slowWinning'); assert.equal(ST.lostKey('slow', 65), 'slowBetter');
  assert.equal(ST.lostKey('slow', 52), 'slow'); assert.equal(ST.lostKey('worse', 20), 'worse');
  assert.match(T.goalLost.slowWinning, /winning/); assert.match(T.goalLost.slowBetter, /better/);
});

test('every goal says its whole rule', () => {
  for (const [id, D] of Object.entries(DATA)) for (const day of ['day5', 'day6']) {
    const { goal, goalText } = D[day], at = `${id} ${day}: ${goalText}`;
    if (goal.type === 'outpost') { assert.match(goalText, new RegExp(`on ${goal.square} where no black knight, bishop or pawn can take it`), at); assert.match(goalText, /two more moves without ending up worse/, at); }
    if (goal.type === 'break') { assert.match(goalText, new RegExp(goal.to), at); assert.match(goalText, /Two moves later you must not be worse\.$/, at); }
    if (goal.type === 'blockade') { assert.match(goalText, /two more moves without ending up worse/, at); assert.match(goalText, /if you are clearly better two moves later/, at); }
  }
});

// Stockfish, depth 22: at the start of these days the goal's own move loses more than half a pawn at once (tools/check_struct.py checks the same)
test('a goal that must be prepared says so', () => {
  for (const [id, day] of [['sicilian', 'day5'], ['sicilian', 'day6'], ['iqp', 'day5'], ['caro', 'day6'], ['chain', 'day5']]) assert.match(DATA[id][day].goalText, /^Get ready first/, `${id} ${day}`);
});

/* ---------- the master games of a structure (data/models.json) ---------- */
const MODELS = JSON.parse(read('../data/models.json'));

test('every kind of master game has a decision: the structures it may belong to, or none', () => {
  // the kinds the app names (MODEL_KINDS in js/app.js) and the ones the data uses
  const named = read('../js/app.js').match(/const MODEL_KINDS = \{\n([\s\S]*?)\n\};/)[1];
  const kinds = new Set([...[...named.matchAll(/^ {2}'?([\w-]+)'?: \{/gm)].map(m => m[1]), ...MODELS.map(m => m.kind)]);
  assert.ok(kinds.size >= 7, [...kinds].join(' '));
  assert.deepEqual([...kinds].sort(), Object.keys(ST.MODEL_STRUCTS).sort());
  const ids = ST.STRUCTS.map(s => s.id);
  for (const [kind, list] of Object.entries(ST.MODEL_STRUCTS)) for (const id of list) assert.ok(ids.includes(id), `${kind}: ${id}`);
});

test('a master game belongs to a structure only when those pawns stand on its board for a real stretch', () => {
  for (const { id } of ST.STRUCTS) {
    const shape = id === 'sicblack' ? 'sicilian' : id;
    for (const i of ST.mastersOf(MODELS, id)) {
      const c = new Chess();
      let run = 0, best = 0;
      for (const san of MODELS[i].san) {
        c.move(san);
        const s = shapes(c.fen());
        run = s[shape] ? run + 1 : 0;
        best = Math.max(best, run);
      }
      assert.ok(best >= MIN - 2, `model ${i} under ${id}: stood ${best} half-moves`);   // (one half-move out, an exchange, is bridged)
    }
  }
  for (const id of ['iqp', 'chain', 'carlsbad']) assert.ok(ST.mastersOf(MODELS, id).length, id);
  // the kind alone is not enough, and neither is the board alone
  const chain = MODELS[ST.mastersOf(MODELS, 'chain')[0]];
  assert.deepEqual(ST.mastersOf([{ ...chain, kind: 'carlsbad' }], 'carlsbad'), []);
  assert.deepEqual(ST.mastersOf([{ ...chain, kind: 'centre' }], 'chain'), []);
  assert.deepEqual(ST.mastersOf([{ ...chain, kind: 'new-kind' }], 'chain'), []);
  assert.deepEqual(ST.mastersOf([chain], 'chain'), [0]);
});

test('no master game is one of the short games of the week itself', () => {
  const same = (a, b) => { const n = Math.min(a.length, b.length); return a.slice(0, n).join(' ') === b.slice(0, n).join(' '); };
  for (const { id } of ST.STRUCTS) for (const i of ST.mastersOf(MODELS, id)) {
    for (const g of [...DATA[id].games.d2, ...DATA[id].games.d3]) assert.ok(!same(MODELS[i].san, g.san), `model ${i} is offered twice under ${id}`);
  }
});

test('the master games of a structure: how many are played, which one opens', () => {
  assert.deepEqual(ST.mastersState([4, 5], {}), { total: 2, played: 0, fresh: 4, open: 4 });
  assert.deepEqual(ST.mastersState([4, 5], { 4: 0 }), { total: 2, played: 1, fresh: 5, open: 5 });   // (played with nothing found is played)
  assert.deepEqual(ST.mastersState([4, 5], { 4: 3, 5: 2 }), { total: 2, played: 2, fresh: null, open: 4 });
  assert.deepEqual(ST.mastersState([], {}), { total: 0, played: 0, fresh: null, open: null });
});

test('the finished structures, the one finished last first', () => {
  const week = last => ({ ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map(d => ['d' + d, last])), last });
  const meta = { struct: { iqp: week('2026-01-09'), caro: week('2026-01-20'), chain: { d1: '2026-01-22', last: '2026-01-22' } } };
  assert.deepEqual(ST.finishedIds(meta), ['caro', 'iqp']);
  assert.deepEqual(ST.finishedIds(meta, ['iqp', 'chain']), ['iqp']);
  assert.deepEqual(ST.finishedIds({}), []);
  meta.struct.iqp.last = '2026-02-01';   // its check taken again later: it was still finished before the other one
  assert.deepEqual(ST.finishedIds(meta), ['caro', 'iqp']);
  meta.struct.iqp = week('2026-01-20');
  assert.deepEqual(ST.finishedIds(meta), ['caro', 'iqp']);   // (one date: the one taught later)
});
