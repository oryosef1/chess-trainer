// The review's Retry (js/retry.js): his tried move against the best one, both values from one search at one depth (the stored lines at the
// floor, else one search of the two moves together), right within 5 win % (the rule of goodMoves); a failed search is "couldn't check";
// two moves of his own the engine must reject; the deep check's search goes on through a Retry; the retry moments and Next mistake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeTry, gradeMove, sameMove, retryPlies, nextPly, nearestPly, TOL } from '../js/retry.js';
import { LiteWorker, haveLite } from '../tools/sfnode.mjs';
import { readFileSync } from 'node:fs';
import { after } from 'node:test';
import { winFor, goodMoves } from '../js/core.js';

const L = (v, pv, dp = 14) => ({ t: 'cp', v, pv, dp }); // a line in White's view (centipawns), at a depth
// White to move: the best line +50, then +30, then -150 (one stored search)
const lines = [L(50, ['e2e4', 'e7e5']), L(30, ['d2d4', 'd7d5']), L(-150, ['f2f3', 'e7e5'])];

test('a stored line: both values from that one search; right within 5 %, wrong beyond', () => {
  const a = gradeTry({ uci: 'd2d4', me: 'w', lines });
  assert.equal(a.from, 'stored'); assert.equal(a.right, winFor(lines[0], 'w') - winFor(lines[1], 'w') <= TOL);
  assert.equal(a.right, goodMoves({ l: lines }, 'w').includes('d2d4'), 'the same rule as goodMoves');
  const b = gradeTry({ uci: 'f2f3', me: 'w', lines });
  assert.equal(b.right, false); assert.deepEqual(b.after.pv, ['e7e5'], 'the line after his move starts with the reply');
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines }).right, true, 'the best move');
});

test('a move outside the stored lines: graded only by the search of his move and the best one together (the same depth)', () => {
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', lines }).right, null, 'not known: the caller searches {best, g1f3}');
  const pair = [L(48, ['e2e4', 'e7e5'], 16), L(45, ['g1f3', 'b8c6', 'f1c4'], 16)];
  const near = gradeTry({ uci: 'g1f3', me: 'w', pair });
  assert.equal(near.right, true); assert.equal(near.from, 'search'); assert.deepEqual(near.after.pv, ['b8c6', 'f1c4']);
  assert.equal(near.best, winFor(pair[0], 'w'), 'the best move\'s value from the same search, not the stored one');
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', pair: [L(48, ['e2e4']), L(-120, ['g1f3', 'e7e5'])] }).right, false);
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', pair: [L(48, ['e2e4'])] }).right, null, 'his move missing from the search: not known');
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', pair: [L(48, ['e2e4']), L(90, ['g1f3', 'e7e5'])] }).right, true, 'better than the best: right');
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', lines: [] }).right, null, 'nothing stored is never "right" by itself');
  assert.equal(gradeTry({ uci: 'd2d4', me: 'w', lines, floor: 14 }).from, 'stored', 'stored lines at the floor: their own values');
  const shallow = [L(50, ['e2e4'], 9), L(30, ['d2d4'], 9)];
  assert.equal(gradeTry({ uci: 'd2d4', me: 'w', lines: shallow, floor: 12 }).right, null, 'stored lines below the floor (a quick pass): searched again');
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines: shallow, floor: 12 }).right, true, 'the stored best move itself: right at any depth');
  assert.equal(gradeTry({ uci: 'd2d4', me: 'w', lines: [{ t: 'cp', v: 50, pv: ['e2e4'] }, { t: 'cp', v: 30, pv: ['d2d4'] }], floor: 12 }).right, null, 'no depth stored: searched again');
});

test('Black: the win % is his side\'s', () => {
  const bl = [L(-60, ['c7c5']), L(-20, ['e7e6']), L(80, ['g7g5'])]; // Black to move: -60 best for Black
  assert.equal(gradeTry({ uci: 'c7c5', me: 'b', lines: bl }).right, true);
  assert.equal(gradeTry({ uci: 'g7g5', me: 'b', lines: bl }).right, false);
});

test('a mate is right, a stalemate is a draw; promotions', () => {
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines, end: 'mate' }).right, true);
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines: [L(900, ['a1a8'])], end: 'draw' }).right, false, 'a stalemate when winning');
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines: [], end: 'draw' }).right, null, 'a stalemate with nothing stored: searched, not "right"');
  assert.ok(sameMove('a7a8', 'a7a8q') && sameMove('a7a8q', 'a7a8q') && !sameMove('a7a8n', 'a7a8q') && !sameMove('e2e4', 'e2e3'));
});

test('gradeMove: one search of {best, his move} at the depth, again to the floor when shallower; a failed search is "couldn\'t check"', async () => {
  const calls = [];
  const search = async (fen, o) => { calls.push(o); return { l: o.depth === 16 ? [L(40, ['e2e4'], 13), L(38, ['g1f3'], 13)] : [L(42, ['e2e4'], 14), L(39, ['g1f3'], 14)] }; };
  const r = await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search, depth: 16, floor: 14, movetime: 1500 });
  assert.equal(r.right, true); assert.equal(r.depth, 14);
  assert.deepEqual(calls.map(c => [c.depth, c.multipv, c.only.join(' ')]), [[16, 2, 'e2e4 g1f3'], [14, 2, 'e2e4 g1f3']], 'the stored best and his move, together; then to the floor');
  for (const bad of [async () => { throw new Error('engine gone'); }, async () => ({ b: null, l: [] }), async () => ({ l: [L(40, ['e2e4'])] })]) {
    const x = await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search: bad, depth: 16, floor: 14 });
    assert.equal(x.right, null, 'a search that throws, comes back empty (cancelled) or without his move: not "wrong"');
  }
  // nothing stored: the best first (3 lines), then his move against it
  const c2 = []; const s2 = async (fen, o) => { c2.push(o); return o.only ? { l: [L(60, ['d2d4'], 14), L(-200, ['f2f3'], 14)] } : { l: [L(60, ['d2d4'], 14), L(55, ['e2e4'], 14), L(50, ['c2c4'], 14)] }; };
  const y = await gradeMove({ fen: 'x', uci: 'f2f3', me: 'w', lines: [], search: s2, depth: 14, floor: 12 });
  assert.equal(y.right, false); assert.deepEqual(c2.map(c => c.only ? c.only.join(' ') : 'all'), ['all', 'd2d4 f2f3']);
});

// Two moves of Or's own (his backup) that must be graded wrong by the app's lite engine at its Retry depth (tests/fixtures/retry-reject.json)
const RJ = JSON.parse(readFileSync(new URL('./fixtures/retry-reject.json', import.meta.url), 'utf8'));
const store1 = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store1.get(k) ?? null, setItem: (k, v) => store1.set(k, String(v)) };
globalThis.Worker = LiteWorker;
after(() => LiteWorker.killAll());
test('the lite engine at its Retry depth rejects a move that hangs a piece and one that loses to a 6-ply tactic (Or\'s games)', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  const D = engine.retryDepth();
  assert.deepEqual(D, { depth: 14, floor: 12, movetime: 1500 });
  for (const k of ['hang', 'tactic']) {
    const x = RJ[k];
    const r = await gradeMove({ fen: x.fen, uci: x.uci, me: x.me, lines: [], search: (f, o) => engine.search(f, o), ...D });
    assert.equal(r.right, false, `${k}: ${x.uci} (${x.why}): ${JSON.stringify(r)}`); assert.ok(r.depth >= D.floor, `${k}: depth ${r.depth}`);
    const ok = await gradeMove({ fen: x.fen, uci: x.best, me: x.me, lines: [], search: (f, o) => engine.search(f, o), ...D });
    assert.equal(ok.right, true, `${k}: the best move ${x.best} is right`);
  }
});

test('deeper(): of two runs of one search, the one whose exact first line went deeper', async () => {
  const { deeper } = await import('../js/engine.js');
  const a = ['info depth 12 seldepth 18 multipv 1 score cp 20 nodes 90000 nps 1 pv e2e4', 'info depth 14 seldepth 20 multipv 1 score cp 25 upperbound nodes 99000 nps 1 pv e2e4'];
  const b = ['info depth 13 seldepth 30 multipv 1 score cp 22 nodes 50000 nps 1 pv d2d4', 'info depth 16 seldepth 22 multipv 2 score cp 10 nodes 60000 nps 1 pv c2c4'];
  assert.equal(deeper(a, b), b, '13 exact beats 12 exact (a bound line and a second line do not count)');
  assert.equal(deeper(b, a.slice(0, 1)), b); assert.equal(deeper(null, a), a); assert.equal(deeper(a, []), a);
});
test('a background search stopped for a screen\'s search goes on where it stopped (the review\'s deep check through a Retry)', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 20000 }); // the engine is up
  const N = 1500000, before = engine.waiting().resumed.length;
  const bg = engine.search(RJ.tactic.fen, { nodes: N, multipv: 1, bg: true });
  for (let i = 0; i < 100 && engine.waiting().running !== 'background'; i++) await new Promise(r => setTimeout(r, 20));
  await new Promise(r => setTimeout(r, 500)); // part of it searched
  const fg = await engine.search(RJ.hang.fen, { nodes: 60000, multipv: 2, only: [RJ.hang.uci, RJ.hang.best] });
  assert.equal(fg.l.length, 2, 'the screen\'s search answers first');
  const r = await bg, res = engine.waiting().resumed.slice(before);
  assert.ok(r.l.length === 1 && r.l[0].pv.length >= 2, 'the background search answers with its line');
  assert.ok(res.length >= 1 && res[0].nodes === N && res[0].done > 0 && res[0].left < N, `it went on with what was left, not from the start: ${JSON.stringify(res)}`);
});

test('the retry moments: his inaccuracies and worse; the next one; the nearest from the move shown', () => {
  const LB = [{ color: 'w', label: 'best' }, { color: 'b', label: 'blunder' }, { color: 'w', label: 'mistake' }, null, { color: 'w', label: 'inaccuracy' }, { color: 'w', label: 'good' }, { color: 'w', label: 'miss' }];
  const ps = retryPlies(LB, 'w');
  assert.deepEqual(ps, [2, 4, 6], 'his own only, inaccuracy or worse');
  assert.equal(nextPly(ps, 2), 4); assert.equal(nextPly(ps, 6), null);
  assert.equal(nearestPly(ps, 1), 2, 'from move 1: the first one ahead'); assert.equal(nearestPly(ps, 5), 4, 'the move shown is ply 4: that one');
  assert.equal(nearestPly(ps, 7), 6); assert.equal(nearestPly(ps, 20), 6, 'past the last: the last'); assert.equal(nearestPly([], 3), null);
});

test('the sentence why has its Hebrew (whyNotText, the forms without "Try again.")', async () => {
  globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
  globalThis.document ||= { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
  const { hasHebrew } = await import('../js/i18n.js');
  const S = ['Be3 is not the best: he answers Bxe3, and your chances fall from 52% to 47%.', 'Be3 is not the best: he answers Bxe3.',
    ...['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'].map(w => `Be3 is an even trade after Bxe3, but it leaves you ${w}.`)];
  for (const t of S) assert.ok(hasHebrew(t), t);
});
