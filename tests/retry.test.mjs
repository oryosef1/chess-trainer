// The review's Retry (js/retry.js): his tried move against the best one, both values from one search at one depth (the stored lines at the
// floor, else one search of the two moves together), right within 5 win % (the rule of goodMoves); a failed search is "couldn't check";
// two moves of his own the engine must reject; the deep check's search goes on through a Retry; the retry moments and Next mistake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeTry, gradeMove, sameMove, retryPlies, nextPly, nearestPly, TOL, MARGIN } from '../js/retry.js';
import { LiteWorker, haveLite, uci } from '../tools/sfnode.mjs';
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
  // the depth rule: a stored value stands in for a search only at the floor or deeper, the stored best move itself too
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines: shallow, floor: 12 }).right, null, 'the stored best move itself, below the floor: searched');
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines: shallow, floor: 9 }).from, 'stored', 'the same at the floor: stored');
  assert.equal(gradeTry({ uci: 'd2d4', me: 'w', lines: [L(50, ['e2e4'], 14), L(30, ['d2d4'], 11)], floor: 12 }).right, null, 'his line below the floor, the best above: searched');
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
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines: [L(900, ['a1a8'], 9)], end: 'draw', floor: 12 }).right, null, 'a stalemate against a stored best below the floor: searched');
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines: [L(900, ['a1a8'], 12)], end: 'draw', floor: 12 }).right, false, 'at the floor: the stored best stands');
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
  // his move is the stored best, but below the floor: the position is searched (3 lines) and graded from that one search
  const c3 = []; const s3 = async (fen, o) => { c3.push(o); return { l: [L(60, ['e2e4'], 14), L(20, ['d2d4'], 14), L(10, ['c2c4'], 14)] }; };
  const z = await gradeMove({ fen: 'x', uci: 'e2e4', me: 'w', lines: [L(50, ['e2e4'], 9), L(30, ['d2d4'], 9)], search: s3, depth: 14, floor: 12 });
  assert.equal(z.right, true); assert.equal(z.from, 'search'); assert.deepEqual(c3.map(c => [c.multipv, c.only || 'all']), [[3, 'all']]);
});

test('gradeMove: a result still below the floor after the second search is no grade; every search ends by the deadline from his tap', async () => {
  // below the floor twice (depth 11 when the floor is 12): "couldn't check", not a shallow grade
  const c = []; const low = async (fen, o) => { c.push(o); return { l: [L(40, ['e2e4'], 11), L(-300, ['g1f3'], 11)] }; };
  const a = await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search: low, depth: 14, floor: 12 });
  assert.equal(a.right, null); assert.match(a.error, /below 12/); assert.deepEqual(c.map(o => o.depth), [14, 12], 'to the depth, then to the floor, then no grade');
  // a search that never answers: "couldn't check" at the deadline
  const t0 = Date.now(), b = await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search: () => new Promise(() => {}), depth: 14, floor: 12, total: 300, start: t0 });
  assert.equal(b.right, null); assert.ok(Date.now() - t0 < 900, `answered at the deadline: ${Date.now() - t0} ms`);
  // a slow engine: the first search takes 200 ms of a 300 ms total and comes back shallow; the second gets only what is left, then stops
  const d = []; const slow = (fen, o) => { d.push(o); return new Promise(r => setTimeout(() => r({ l: [L(40, ['e2e4'], 10), L(38, ['g1f3'], 10)] }), 200)); };
  const t1 = Date.now(), e = await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search: slow, depth: 14, floor: 12, movetime: 1500, total: 300, start: t1 });
  assert.equal(e.right, null); assert.ok(Date.now() - t1 < 900);
  assert.ok(d[0].movetime <= 300 && (d.length < 2 || d[1].movetime <= 100), `each search's movetime fits what is left: ${d.map(o => o.movetime)}`);
  // the time counts from his tap: a tap long ago leaves none
  assert.equal((await gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, search: low, total: 3000, start: Date.now() - 5000 })).right, null);
});

test('a grade from a search has a margin over the rule; the stored lines and the move he played in the game do not', async () => {
  assert.equal(MARGIN, 2);
  const at = v => winFor(L(50, []), 'w') - winFor(L(v, []), 'w'); // how far a line at v centipawns is below the best (+50), in win %
  const border = L(-15, ['g1f3', 'e7e5']), far = L(-60, ['g1f3', 'e7e5']);
  assert.ok(at(-15) > TOL && at(-15) <= TOL + MARGIN && at(-60) > TOL + MARGIN, `${at(-15)} ${at(-60)}`);
  const pair = v => async () => ({ l: [L(50, ['e2e4'], 16), { ...v, dp: 16 }] });
  const ask = o => gradeMove({ fen: 'x', uci: 'g1f3', me: 'w', lines, depth: 16, floor: 14, ...o });
  assert.equal((await ask({ search: pair(border) })).right, true, 'just past the rule, from a search: right');
  assert.equal((await ask({ search: pair(far) })).right, false, 'past the margin: wrong');
  assert.equal((await ask({ search: pair(border), played: 'g1f3' })).right, false, 'the move of the game gets no margin');
  assert.equal((await ask({ search: pair(border), played: 'e2e3' })).right, true);
  const stored = await ask({ search: pair(border), lines: [L(50, ['e2e4'], 16), L(-15, ['g1f3'], 16)] });
  assert.equal(stored.from, 'stored'); assert.equal(stored.right, false, 'stored lines: the rule itself');
  // the first search of a position with nothing stored grades with the margin too
  const first = async () => ({ l: [L(50, ['e2e4'], 16), { ...border, dp: 16 }, L(-90, ['c2c4'], 16)] });
  assert.equal((await ask({ search: first, lines: [] })).right, true);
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
  assert.deepEqual(D, { depth: 16, floor: 14, movetime: 1500, total: 4000 });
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
// The review's deep check through a Retry (js/engine.js requeue, `resume`): stopped about halfway for a screen's search, it goes on with what
// it has left. Not restarted, two ways: it ends at least as deep as the same search run once, uninterrupted, on a fresh engine, and all its
// runs together search at most 1.3x the nodes of that run. Without `resume` (every other background caller) a stopped search starts over.
test('a background search with resume, stopped for a screen\'s search, goes on where it stopped; without resume it starts over', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 20000 }); // the engine is up
  const N = 1500000, FEN = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R2QKB1R w KQ - 0 9', FEN2 = 'r2q1rk1/1b2bppp/p2ppn2/1p6/3NP3/1BN1B3/PPP2PPP/R2Q1RK1 w - - 0 11';
  const once = await uci('lite', { hash: 32 }); const u = await once.go(FEN, N, 1, { fresh: true }); once.quit();
  const uDepth = engine.infoDepth(u.infos), uNodes = +/ nodes (\d+) /.exec(u.infos[u.infos.length - 1])[1];
  // stop it once it has searched 40-70 % of its nodes, with a screen's search
  const interrupt = async fen => {
    for (let i = 0; i < 3000; i++) { const p = engine.waiting().progress; if (p && p.bg && p.fen === fen && p.est >= 0.5 * N) break; await new Promise(r => setTimeout(r, 5)); }
    const p = engine.waiting().progress; assert.ok(p && p.bg && p.fen === fen && p.at < 0.8 * N, `stopped while running: ${JSON.stringify(p)}`);
    const fg = await engine.search(RJ.hang.fen, { nodes: 60000, multipv: 2, only: [RJ.hang.uci, RJ.hang.best] });
    assert.equal(fg.l.length, 2, 'the screen\'s search answers first');
  };
  const c0 = engine.waiting().resumes;
  const bg = engine.search(FEN, { nodes: N, multipv: 1, bg: true, resume: true });
  await interrupt(FEN);
  const r = await bg, w = engine.waiting(), rec = w.resumed[w.resumed.length - 1];
  assert.ok(r.l.length === 1 && r.l[0].pv.length >= 2, 'the background search answers with its line');
  assert.equal(w.resumes, c0 + 1, 'it went on once');
  assert.ok(rec && rec.fen === FEN && rec.runs === 2 && rec.first >= 0.3 * N, `stopped after 30 % or more of its nodes (so a restart would cost 1.3x or more): ${JSON.stringify(rec)}`);
  assert.ok(rec.depth >= uDepth, `at least as deep as one uninterrupted run: ${rec.depth} vs ${uDepth}`);
  assert.ok(rec.spent <= 1.3 * uNodes, `its runs together: ${rec.spent} nodes, at most 1.3x the uninterrupted ${uNodes}`);
  // without resume: it starts over (no resume counted), as before
  const bg2 = engine.search(FEN2, { nodes: N, multipv: 1, bg: true });
  await interrupt(FEN2); const r2 = await bg2;
  assert.ok(r2.l.length === 1); assert.equal(engine.waiting().resumes, c0 + 1, 'a search without resume is not resumed');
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
