// Structure of the week (docs/specs/2026-12-22-structures.md): the progress rules, today's task, the reviews of the check, the goals of the two
// play-outs, the content (seven days, legal moves, the structure on the board, no position twice) and the Hebrew of every sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as ST from '../js/struct.js';
import { T, allSamples } from '../js/structtext.js';
import { nextStep } from '../js/srs.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_STRUCT } = await import('../js/i18n-he-struct.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
const D = JSON.parse(read('../' + ST.STRUCTS[0].file));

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
  assert.equal(ST.structTask(meta, deck, '2026-12-28'), null);
  assert.equal(ST.structTask(undefined, undefined, '2026-12-28').day, 1);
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

/* ---- the content ---- */
const inStruct = fen => {
  const c = new Chess(fen), pawns = col => 'abcdefgh'.split('').filter(f => [2, 3, 4, 5, 6, 7].some(r => { const p = c.get(f + r); return p && p.type === 'p' && p.color === col; }));
  return !pawns('w').includes('d') && !pawns('b').includes('c');
};
const legal = (fen, san) => new Chess(fen).moves().some(m => m === san);   // the course screen compares SAN
const quizzes = [...D.day1.steps.filter(s => s.t === 'pick' || s.t === 'find'), ...D.day4, ...D.check];

test('day 1 is facts and then four questions; day 4 has three plans, one right; day 7 has eight positions', () => {
  const show = D.day1.steps.filter(s => s.t === 'show'), ask = D.day1.steps.filter(s => s.t !== 'show');
  assert.ok(show.length >= 8); assert.equal(ask.length, 4);
  assert.ok(D.day1.steps.indexOf(ask[0]) === show.length, 'the questions come after the facts');
  for (const s of ask) assert.equal(s.options.filter(o => o.ok).length, 1);
  assert.equal(D.day4.length, 6);
  for (const x of D.day4) { assert.equal(x.plans.length, 3); assert.equal(x.plans.filter(p => p.ok).length, 1); assert.ok(inStruct(x.fen), x.fen); }
  assert.equal(D.check.length, 8); assert.equal(new Set(D.check.map(x => x.key)).size, 8);
});

test('every accepted move is legal; the check and the play-outs are in the structure', () => {
  for (const x of [...D.day4, ...D.check]) for (const u of x.accept) assert.ok(legal(x.fen, u), x.fen + ' ' + u);
  for (const x of D.check) assert.ok(inStruct(x.fen), x.key);
  for (const k of ['day5', 'day6']) { assert.ok(inStruct(D[k].fen), k); assert.equal(new Chess(D[k].fen).turn(), D[k].me, k); }
  assert.equal(D.day5.me, 'w'); assert.equal(D.day6.me, 'b');
});

test('no position is used twice, also not mirrored or with the colours swapped', () => {
  const grid = fen => fen.split(' ')[0].split('/').map(r => r.replace(/\d/g, n => '.'.repeat(+n)));
  const flip = g => g.map(r => [...r].reverse().join(''));
  const swap = g => [...g].reverse().map(r => [...r].map(ch => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join(''));
  const canon = fen => { const g = grid(fen); return [g, flip(g), swap(g), flip(swap(g))].map(x => x.join('/')).sort()[0]; };
  const all = [...D.day4, ...D.check, D.day5, D.day6].map(x => canon(x.fen));
  assert.equal(new Set(all).size, all.length);
});

test('days 2 and 3: real games with a source, replayable, Black wins one', () => {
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

/* ---- the Hebrew ---- */
const strings = () => {
  const out = [...allSamples()];
  const add = x => { if (typeof x === 'string' && x) out.push(x); };
  for (const s of D.day1.steps) { add(s.title); (s.text || []).forEach(add); add(s.q); add(s.ask); add(s.why); (s.options || []).forEach(o => { add(o.t); add(o.why); }); }
  for (const x of D.day4) { add(x.note); add(x.why); x.plans.forEach(p => { add(p.t); add(p.why); }); }
  for (const x of D.check) add(x.why);
  for (const m of [...D.games.d2, ...D.games.d3]) { add(m.plan); m.moments.forEach(g => add(g.note)); }
  for (const k of ['day5', 'day6']) { add(D[k].text); add(D[k].src); add(D[k].goalText); }
  return [...new Set(out)];
};

test('every sentence of the screens and the data has Hebrew with its placeholders', () => {
  const miss = [];
  for (const s of strings()) { const t = mask(s).t; if (!HE[t] && !hasHebrew(s)) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []);
  for (const [k, v] of Object.entries(HE_STRUCT)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); }
  assert.ok(Object.keys(HE_STRUCT).length > 150);
});

test('it is wired: shell, index, dictionary, the view and the Train row; the licence names the source', () => {
  const sw = read('../sw.js'), idx = read('../index.html'), app = read('../js/app.js');
  for (const f of ['./js/struct.js', './js/structtext.js', './js/structui.js', './js/i18n-he-struct.js', './data/struct-sicilian.json']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/struct.js', 'js/structtext.js', 'js/structui.js']) assert.ok(idx.includes(f), f);
  assert.match(read('../js/i18n-he.js'), /from '\.\/i18n-he-struct\.js'/);
  assert.match(app, /from '\.\/structui\.js'/); assert.match(app, /structure: a => structUI\(\)\.route/); assert.match(app, /href: '#structure'/);
  assert.match(read('../LICENSES.md'), /struct-sicilian\.json[\s\S]*CC BY-SA 4\.0/);
  assert.equal(T.days.length, ST.DAYS); assert.equal(T.why.length, ST.DAYS);
});
