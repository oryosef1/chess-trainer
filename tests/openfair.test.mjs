// Fairness while learning an opening line (js/openfair.js): a good move from memory is not a miss; one missed move is asked again alone;
// a line he left is gone on with, for a day; a surprise's second best is not "wrong"; one count of lines per Openings row.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { alsoGood, transposes, nextRun, placeState, placeMidway, surVerdict, rowTrees, ALSO_MS } from '../js/openfair.js';
import { makeResume, contentId, TTL_MS } from '../js/resume.js';
import { WPIECES } from '../js/white.js';
import { EPIECES } from '../js/evans.js';
import { LiteWorker, haveLite } from '../tools/sfnode.mjs';

const store = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.Worker = LiteWorker;
after(() => LiteWorker.killAll());

const line = (list, id) => list.find(P => P.id === id).moves.split(' ');
const lines = [...WPIECES, ...EPIECES].map(P => P.moves);
const maxLange = line(WPIECES, 'w-ml5-fxg7'), evans = line(EPIECES, 'ev-bc5'), ba5 = line(EPIECES, 'ev-ba5');

test('his moves in another order lead back into a line of his: at once, or a move later', () => {
  const own = ['Nf3 d5 g3 Nf6'];
  assert.equal(transposes({ lines: own, moves: ['g3', 'd5', 'Nf3', 'Nf6'], ply: 2, san: 'Nf3' }), 'now');
  const it = 'e4 e5 Nf3 Nc6 Bc4 Bc5';
  assert.equal(transposes({ lines: [it], moves: it.split(' '), ply: 2, san: 'Bc4' }), 'later');
  assert.equal(transposes({ lines: [it], moves: it.split(' '), ply: 2, san: 'h4' }), null);
});

test('without an engine: only a move that is at once a position of his lines; the line\'s own move and an illegal one never', async () => {
  const q = { lines: ['Nf3 d5 g3 Nf6'], side: 'w', moves: ['g3', 'd5', 'Nf3', 'Nf6'], ply: 2 };
  assert.equal(await alsoGood({ ...q, san: 'Nf3' }), false, 'the move asked itself');
  assert.equal(await alsoGood({ ...q, san: 'Ke2' }), false, 'illegal');
  assert.equal(await alsoGood({ lines, side: 'w', moves: maxLange, ply: 14, san: 'Bg5' }), false);
});

test('an engine that does not answer in time: a miss, as before, and not later than the limit', async () => {
  const t0 = Date.now();
  assert.equal(await alsoGood({ lines: [], side: 'w', moves: maxLange, ply: 14, san: 'Re1+', search: () => new Promise(() => {}), ms: 300 }), false);
  assert.ok(Date.now() - t0 < 900, `${Date.now() - t0} ms`);
  assert.equal(await alsoGood({ lines: [], side: 'w', moves: maxLange, ply: 14, san: 'Re1+', search: async () => { throw new Error('gone'); } }), false);
  assert.equal(ALSO_MS, 1500);
});

test('the engine: a move as good as the line\'s is not a miss, a worse one is (Max Lange 8.fxg7, Evans 7.O-O)', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 20000 }); // loaded, as on a screen that asks
  const ask = (moves, ply, san) => alsoGood({ lines, side: 'w', moves, ply, san, search: (f, o) => engine.search(f, o), ms: 30000 });
  const at = (moves, san) => moves.indexOf(san);
  assert.equal(maxLange[14], 'fxg7'); assert.equal(at(evans, 'O-O'), 12); assert.equal(at(ba5, 'O-O'), 12);
  assert.equal(await ask(maxLange, 14, 'Re1+'), true, '8.Re1+');
  assert.equal(await ask(evans, 12, 'cxd4'), true, '7.cxd4');
  assert.equal(await ask(maxLange, 14, 'Bg5'), false, '8.Bg5 gives a piece away');
  assert.equal(await ask(ba5, 12, 'Bd5'), false, '7.Bd5 in the 5...Ba5 line');
});

test('after a run from memory: one missed move is asked again alone and that is all; two or more, then one last run', () => {
  assert.deepEqual(nextRun({ errors: 1, missed: [8] }), { do: 'redo', plies: [8] });
  assert.deepEqual(nextRun({ redo: [8] }), { do: 'plan' }, 'the one move again, then the plan');
  assert.deepEqual(nextRun({ redo: [8], errors: 1, missed: [8] }), { do: 'plan' });
  assert.deepEqual(nextRun({ errors: 3, missed: [10, 8] }), { do: 'redo', plies: [8, 10] });
  assert.deepEqual(nextRun({ redo: [8, 10] }), { do: 'last' });
  assert.deepEqual(nextRun({ last: true, errors: 1, missed: [8] }), { do: 'plan' });
  assert.deepEqual(nextRun({}), { do: 'again', streak: 1 });
  assert.deepEqual(nextRun({ streak: 1 }), { do: 'plan' });
  assert.deepEqual(nextRun({ knew: true }), { do: 'plan' }, '"I remember it": one clean run');
  assert.deepEqual(nextRun({ knew: true, errors: 1, missed: [8] }), { do: 'relearn' });
});

test('a line he left: gone on with the same day, at the same step and move; not after a day, a reset or a finished line', () => {
  let now = 1000;
  const mem = new Map(), AT = makeResume({ storage: () => ({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }), now: () => now });
  const cid = reset => contentId([maxLange.join(' '), '9', String(reset)]);
  const state = { round: 'memory', errors: 1, weak: [14], redo: null, missedHere: true, slipped: true };
  AT.save('line:x', cid(0), 14, state);
  const n = maxLange.length, p = placeState(AT.load('line:x', cid(0)), n);
  assert.equal(p.step, 14); assert.equal(p.round, 'memory'); assert.deepEqual(p.weak, [14]); assert.equal(p.errors, 1); assert.ok(p.missedHere && p.slipped && !p.plan);
  assert.ok(placeMidway(p, 0));
  assert.ok(!placeMidway(placeState({ step: 0, round: 'guided' }, n), 0), 'at the start: nothing to start again');
  assert.ok(placeMidway(placeState({ step: 2, round: 'guided' }, n), 0));
  assert.ok(placeMidway(placeState({ step: 0, round: 'memory' }, n), 0));
  now += TTL_MS - 1; assert.ok(AT.load('line:x', cid(0)), 'still the same day');
  now += 2; assert.equal(placeState(AT.load('line:x', cid(0)), n), null, 'a day later');
  AT.save('line:x', cid(0), 14, state);
  assert.equal(AT.load('line:x', cid(123)), null, 'his openings were reset');
  AT.save('line:x', cid(0), 14, state); AT.clear('line:x');
  assert.equal(placeState(AT.load('line:x', cid(0)), n), null, 'finished');
  assert.equal(placeState({ step: n + 1, round: 'memory' }, n), null);
  assert.equal(placeState({ step: 3, round: 'x' }, n), null);
  assert.deepEqual(placeState({ step: 3, round: 'memory', redo: [99] }, n).redo, null);
});

test('a surprise: as good as the best is right; second best and still clearly better is good; else not', () => {
  assert.equal(surVerdict(80, 82), 'right');
  assert.equal(surVerdict(70, 85), 'good');
  assert.equal(surVerdict(60, 85), 'no');
  assert.equal(surVerdict(45, 55), 'no');
});

test('one count of lines per Openings row: White counts its Open Sicilian chapter, wherever it is said', () => {
  const white = { off: false }, najdorf = { off: false }, black = {};
  assert.deepEqual(rowTrees(white, { white, najdorf }), [white, najdorf]);
  assert.deepEqual(rowTrees(najdorf, { white, najdorf }), [white, najdorf]);
  assert.deepEqual(rowTrees(black, { white, najdorf }), [black]);
  const off = { off: true };
  assert.deepEqual(rowTrees(white, { white, najdorf: off }), [white]);
});
