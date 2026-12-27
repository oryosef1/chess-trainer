// The review's Retry (js/retry.js): his tried move against the best one, both values from one search at one depth (the stored lines at the
// floor, else one search of the two moves together), right within 5 win % (the rule of goodMoves); a failed search is "couldn't check";
// two moves of his own the engine must reject; the retry moments and Next mistake. (The deep check going on through a Retry: resumesearch.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeTry, gradeMove, closer, repairs, keeps, goodEnough, confirmRight, sameMove, nextPly, nearestPly, TOL, MARGIN, CONFIRM, LIMIT } from '../js/retry.js';
import { gradeKey } from '../js/keyrev.js';
import { LiteWorker, haveLite } from '../tools/sfnode.mjs';
import { readFileSync } from 'node:fs';
import { after } from 'node:test';
import { winFor, goodMoves } from '../js/core.js';
import { Chess } from '../lib/chess.js';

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

// A slow engine is not an error: the limit is long, it counts from when the engine is up, and only a real failure is "couldn't check"
const fine = { l: [L(40, ['e2e4'], 16), L(38, ['g1f3'], 16)] }, asked = { fen: 'x', uci: 'g1f3', me: 'w', lines, depth: 16, floor: 14, movetime: 1500 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
test('gradeMove: a search that takes 8 s ends in a verdict', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const p = gradeMove({ ...asked, search: () => new Promise(r => setTimeout(() => r(fine), 8000)) });
  t.mock.timers.tick(8000);
  assert.equal((await p).right, true);
});
test('gradeMove: the time counts from when the engine is up, not from his tap', async () => {
  const search = async () => { await sleep(60); return fine; };
  search.up = () => sleep(250);
  assert.equal((await gradeMove({ ...asked, search, total: 200, start: Date.now() })).right, true);
});
test('gradeMove: an engine that failed is started afresh and the same move checked once more, only then "couldn\'t check"', async () => {
  let calls = 0, restarts = 0;
  const made = f => { const s = async (...a) => { calls++; return f(...a); }; s.restart = () => { restarts++; }; calls = 0; restarts = 0; return s; };
  for (const bad of [() => { throw new Error('engine gone'); }, () => ({ b: null, l: [] })]) {
    const once = made(() => (calls === 1 ? bad() : fine));
    assert.equal((await gradeMove({ ...asked, search: once })).right, true); assert.equal(restarts, 1);
    const never = made(bad), x = await gradeMove({ ...asked, search: never });
    assert.equal(x.right, null); assert.deepEqual([calls, restarts], [2, 1]);
  }
  let ups = 0; const late = made(() => fine); late.up = async () => { if (!ups++) throw new Error('Engine did not start'); };
  assert.equal((await gradeMove({ ...asked, search: late })).right, true); assert.deepEqual([ups, restarts], [2, 1]);
  // a silent engine was already run again on a fresh one by js/engine.js: not a third and fourth time here
  const mute = made(() => { throw Object.assign(new Error('The engine stopped answering'), { silent: true }); });
  assert.equal((await gradeMove({ ...asked, search: mute })).right, null); assert.deepEqual([calls, restarts], [1, 0]);
  // a check dropped on purpose (Show me, or the screen left) and a result too shallow are not failures: nothing is started again
  for (const r of [{ b: null, l: [], gone: true }, { l: [L(40, ['e2e4'], 9), L(38, ['g1f3'], 9)] }]) {
    const s = made(() => r); assert.equal((await gradeMove({ ...asked, search: s })).right, null); assert.equal(restarts, 0);
  }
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

// Two moves of the player's own (the private backup) that must be graded wrong by the app's lite engine at its Retry depth (tests/fixtures/retry-reject.json)
const RJ = JSON.parse(readFileSync(new URL('./fixtures/retry-reject.json', import.meta.url), 'utf8'));
const store1 = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store1.get(k) ?? null, setItem: (k, v) => store1.set(k, String(v)) };
globalThis.Worker = LiteWorker;
after(() => LiteWorker.killAll());
test('the lite engine at its Retry depth rejects a move that hangs a piece and one that loses to a 6-ply tactic (two real games)', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  const D = engine.retryDepth();
  assert.deepEqual(D, { depth: 16, floor: 14, movetime: 1500, total: LIMIT });
  assert.equal(LIMIT, 15000);
  for (const k of ['hang', 'tactic']) {
    const x = RJ[k];
    const r = await gradeMove({ fen: x.fen, uci: x.uci, me: x.me, lines: [], search: (f, o) => engine.search(f, o), ...D });
    assert.equal(r.right, false, `${k}: ${x.uci} (${x.why}): ${JSON.stringify(r)}`); assert.ok(r.depth >= D.floor, `${k}: depth ${r.depth}`);
    const ok = await gradeMove({ fen: x.fen, uci: x.best, me: x.me, lines: [], search: (f, o) => engine.search(f, o), ...D });
    assert.equal(ok.right, true, `${k}: the best move ${x.best} is right`);
  }
});

test('a grade under way is dropped at once (Show me, or the screen left): its search ends and answers "gone"', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js'), x = RJ.hang;
  const ask = engine.grading(); await ask.up();
  const t0 = Date.now(), p = ask(x.fen, { multipv: 2, only: [x.uci, x.best], depth: 40, movetime: 20000 });
  setTimeout(engine.dropGrades, 300);
  assert.deepEqual(await p, { b: null, l: [], gone: true }); assert.ok(Date.now() - t0 < 3000, `ended at once: ${Date.now() - t0} ms`);
  assert.equal((await ask(x.fen, { depth: 8 })).gone, true, 'and nothing more is searched for it');
  assert.ok((await engine.grading()(x.fen, { depth: 8 })).l.length, 'the next grade is its own');
});

test('deeper(): of two runs of one search, the one whose exact first line went deeper', async () => {
  const { deeper } = await import('../js/engine.js');
  const a = ['info depth 12 seldepth 18 multipv 1 score cp 20 nodes 90000 nps 1 pv e2e4', 'info depth 14 seldepth 20 multipv 1 score cp 25 upperbound nodes 99000 nps 1 pv e2e4'];
  const b = ['info depth 13 seldepth 30 multipv 1 score cp 22 nodes 50000 nps 1 pv d2d4', 'info depth 16 seldepth 22 multipv 2 score cp 10 nodes 60000 nps 1 pv c2c4'];
  assert.equal(deeper(a, b), b, '13 exact beats 12 exact (a bound line and a second line do not count)');
  assert.equal(deeper(b, a.slice(0, 1)), b); assert.equal(deeper(null, a), a); assert.equal(deeper(a, []), a);
});
// (which plies are retry moments: js/review.js stopPlies, tests/review-r.test.mjs)
test('the next retry moment; the nearest from the move shown', () => {
  const ps = [2, 4, 6];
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

test('closer: not good enough, yet clearly better than the move he played in the game (not wrong, no try)', () => {
  const L = (v, pv) => ({ t: 'cp', v, dp: 16, pv }), no = (tried) => ({ right: false, tried });
  const o = { uci: 'g1f3', played: 'f2f3', me: 'w', lines: [L(40, ['e2e4'])], next: L(-300, ['e7e5']) }, old = winFor(o.next, 'w');
  assert.equal(closer(no(old + TOL + MARGIN + 1), o), true);
  assert.equal(closer(no(old + TOL + MARGIN - 1), o), false, 'within what a search can be off: as any wrong move');
  assert.equal(closer(no(old - 5), o), false, 'worse than the game\'s move');
  assert.equal(closer({ right: true, tried: old + 40 }, o), false, 'a right move is right');
  assert.equal(closer({ right: null, tried: null }, o), false, 'not checked');
  assert.equal(closer(no(old + 40), { ...o, uci: 'f2f3' }), false, 'the move of the game itself');
  assert.equal(closer(no(old + 40), { ...o, next: null }), false, 'the game\'s move has no value: nothing to say');
  // its stored line and the line after it disagree: it must be clearly better than both
  assert.equal(closer(no(old + 15), { ...o, lines: [L(40, ['e2e4']), L(-100, ['f2f3'])] }), false);
  assert.equal(closer(no(60), { ...o, me: 'b', next: L(300, ['e7e5']), played: 'f7f6', uci: 'g8f6' }), true, 'as Black');
});

// A move that repairs the mistake is the move found. He played a move worth -0.8 where +4.5 was there.
test('repairs: within 10 % of the best and 70 % of what was lost won back is right; an only move that changes the result is not', () => {
  const played = L(-80, ['g3f5']), best = L(450, ['g3h5']), say = (tried, lines) => repairs({ tried: winFor(L(tried, []), 'w'), best: winFor(best, 'w') }, { uci: 'f2f6', played: 'g3f5', me: 'w', lines });
  const lines = [best, L(360, ['g3e2']), played];
  assert.equal(say(330, lines), true, '+3.3'); assert.equal(say(360, lines), true, '+3.6');
  assert.equal(say(150, lines), false, 'more than 10 % under the best');
  // a smaller mistake: the same try wins back less than 70 % of it
  assert.equal(say(330, [best, L(360, ['g3e2']), L(150, ['g3f5'])]), false);
  // the only move that keeps the win: a try that only draws stays "Closer"; with a second winning move it is right
  const only = [L(300, ['g3h5']), L(0, ['g3e2']), L(-600, ['g3f5'])], two = [L(300, ['g3h5']), L(280, ['g3e2']), L(-600, ['g3f5'])];
  const at = l => repairs({ tried: winFor(L(200, []), 'w'), best: winFor(l[0], 'w') }, { uci: 'f2f6', played: 'g3f5', me: 'w', lines: l });
  assert.equal(at(only), false); assert.equal(at(two), true);
  // a mate given up: right only when the position stays clearly winning (which "within 10 %" of a mate is)
  const mate = [{ t: 'm', v: 3, pv: ['g3h5'], dp: 16 }, L(900, ['g3e2']), L(-80, ['g3f5'])];
  const m = v => repairs({ tried: winFor(L(v, []), 'w'), best: winFor(mate[0], 'w') }, { uci: 'f2f6', played: 'g3f5', me: 'w', lines: mate });
  assert.equal(m(900), true); assert.equal(m(300), false);
  // never the move of the game, never without a value of it
  assert.equal(repairs({ tried: 80, best: 82 }, { uci: 'g3f5', played: 'g3f5', me: 'w', lines }), false);
  assert.equal(repairs({ tried: 80, best: 82 }, { uci: 'f2f6', played: 'h2h3', me: 'w', lines }), false);
  // Black's side, the game move valued by the line after it
  assert.equal(repairs({ tried: winFor(L(-330, []), 'b'), best: winFor(L(-450, []), 'b') }, { uci: 'd8d5', played: 'd8d1', me: 'b', lines: [L(-450, ['d8d4']), L(-400, ['d8d6'])], next: L(80, ['a2a3']) }), true);
});

test('a narrow yes is looked at once more, deeper: taken back when the deeper pair says so, kept when it cannot say', async () => {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const g = { color: 'w', uci: ['a2a3'], ev: [{ l: [L(50, ['e2e4'], 16)] }] };
  const at = v => winFor(L(50, []), 'w') - winFor(L(v, []), 'w');
  assert.ok(at(-19) > 6 && at(-19) <= TOL + MARGIN && at(-90) > TOL + MARGIN, `${at(-19)} ${at(-90)}`);
  const searches = deep => { const depths = []; return { depths, search: async (f, o) => {
    depths.push(o.depth);
    const v = o.depth >= CONFIRM.depth ? deep : -19;
    return { l: [L(50, ['e2e4'], o.depth), L(v, ['g1f3', 'e7e5'], v === deep && deep === null ? 0 : o.depth)] };
  } }; };
  const grade = s => gradeKey(g, 0, start, 'g1f3', { search: s.search, depth: 16, floor: 14 });
  const no = searches(-90), r = await grade(no);
  assert.deepEqual(no.depths, [16, CONFIRM.depth]);
  assert.equal(r.right, false, 'the deeper pair takes it back'); assert.equal(r.confirmed, true); assert.ok(r.best - r.tried > TOL + MARGIN);
  assert.equal((await grade(searches(-19))).right, true, 'the deeper pair agrees');
  const shallow = { search: async (f, o) => ({ l: [L(50, ['e2e4'], 16), L(o.depth >= CONFIRM.depth ? -90 : -19, ['g1f3'], o.depth >= CONFIRM.depth ? CONFIRM.floor - 1 : 16)] }) };
  assert.equal((await grade(shallow)).right, true, 'a deeper search that stayed shallow changes nothing');
  const fails = { search: async (f, o) => { if (o.depth >= CONFIRM.depth) throw new Error('gone'); return { l: [L(50, ['e2e4'], 16), L(-19, ['g1f3'], 16)] }; } };
  assert.equal((await grade(fails)).right, true);
  const clear = searches(-90); // a clear yes is not looked at again
  await gradeKey(g, 0, start, 'g1f3', { search: async (f, o) => { clear.depths.push(o.depth); return { l: [L(50, ['e2e4'], 16), L(30, ['g1f3'], 16)] }; }, depth: 16, floor: 14 });
  assert.deepEqual(clear.depths, [16]);
  // a repair that is still a repair at the deeper values stays right (within 10 and most of a big loss won back)
  const mend = { color: 'w', uci: ['a2a3'], ev: [{ l: [L(300, ['e2e4'], 16), L(280, ['d2d4'], 16)] }, { l: [L(-200, ['e7e5'], 16)] }] };
  const still = { search: async (f, o) => ({ l: [L(300, ['e2e4'], o.depth), L(o.depth >= CONFIRM.depth ? 190 : 200, ['g1f3'], o.depth)] }) };
  const m = await gradeKey(mend, 0, start, 'g1f3', { ...still, depth: 16, floor: 14 });
  assert.deepEqual([m.right, m.better, m.confirmed], [true, true, undefined]);
});

test('a move clearly better than the game\'s that keeps what the best keeps is good enough; one that gives it away is not', () => {
  const played = 'g3f5', judged = (lines, extra = {}) => ({ uci: 'f2f6', played, me: 'w', lines, ...extra });
  const of = (tried, lines) => ({ right: false, tried: winFor(L(tried, []), 'w'), best: winFor(lines[0], 'w') });
  // winning: +3.2 where +5.1 was there, after a move that left a level game: more than 10 % from the best, so not a repair, but still winning
  const won = [L(510, ['g3h5']), L(360, ['g3e2']), L(-40, ['g3f5'])];
  assert.equal(repairs(of(320, won), judged(won)), false);
  assert.equal(keeps(of(320, won)), true);
  assert.equal(goodEnough(of(320, won), judged(won)), true);
  assert.equal(goodEnough(of(200, won), judged(won)), false, 'the win is gone: +2.0 is not a win by the app\'s count');
  assert.equal(goodEnough(of(-40, won), judged(won)), false);
  // never the move of the game, and never a move that is no better than it
  assert.equal(goodEnough(of(320, won), judged(won, { uci: played })), false);
  const already = [L(700, ['g3h5']), L(360, ['g3e2']), L(320, ['g3f5'])];
  assert.equal(goodEnough(of(320, already), judged(already)), false, 'as good as the game move: nothing was repaired');
  // level: not lost and less than 10 % under the best
  const level = [L(0, ['g3h5']), L(-20, ['g3e2']), L(-300, ['g3f5'])];
  assert.equal(repairs(of(-100, level), judged(level)), false);
  assert.equal(goodEnough(of(-100, level), judged(level)), true);
  assert.equal(goodEnough(of(-200, level), judged(level)), false, 'still "level" by the band, but 18 % under the best');
  const edge = [L(-150, ['g3h5']), L(-200, ['g3e2']), L(-600, ['g3f5'])];
  assert.equal(goodEnough(of(-260, edge), judged(edge)), false, 'level to lost');
});

test('keeping the win is not enough when too much is left behind: 15 % or more under the best, or a forced mate traded for that much less', () => {
  // r1b1k2r/ppppqppp/2N5/4n3/8/2P5/PP3PPP/RN1QKB1R b: ...Nf3 is mate; ...dxc6 (74 %) was once "Good" after ...Nd3 in the game (25 %)
  const fen = 'r1b1k2r/ppppqppp/2N5/4n3/8/2P5/PP3PPP/RN1QKB1R b KQkq - 0 9', m = new Chess(fen);
  m.move('Nf3+'); assert.equal(m.isCheckmate(), true, 'the best move of the position is mate');
  const mate = { t: 'm', v: -1, pv: ['e5f3'], dp: 16 }, value = w => -Math.round(Math.log(w / (100 - w)) / 0.00368208); // (black's win % as a cp line)
  const at = w => ({ t: 'cp', v: value(w), pv: ['e5d3'], dp: 16 });
  const lines = [mate, { ...at(25) }], judged = { uci: 'd7c6', played: 'e5d3', me: 'b', lines };
  const best = winFor(mate, 'b');
  assert.equal(goodEnough({ right: false, tried: 74, best }, judged), false, 'mate given up for 74 %');
  assert.equal(goodEnough({ right: false, tried: 90, best }, judged), true, 'still completely winning');
  assert.equal(goodEnough({ right: false, tried: best, best }, judged), true, 'a slower mate');
  assert.equal(keeps({ tried: 71, best: 86 }), false, '15 under the best');
  assert.equal(keeps({ tried: 71.5, best: 86 }), true);
});

test('confirmRight asks the same rule of the deeper values: a move that keeps the win stays right', async () => {
  const lines = [L(510, ['g3h5'], 16), L(-40, ['g3f5'], 16)];
  const r = { right: false, tried: winFor(L(320, []), 'w'), best: winFor(lines[0], 'w'), after: null };
  const search = v => async (f, o) => ({ l: [L(510, ['g3h5'], o.depth), L(v, ['f2f6'], o.depth)] });
  const judged = { uci: 'f2f6', played: 'g3f5', me: 'w', lines };
  const kept = await confirmRight(r, { fen: 'x', search: search(300), ...judged });
  assert.equal(goodEnough(kept, judged), true);
  const taken = await confirmRight(r, { fen: 'x', search: search(100), ...judged });
  assert.equal(goodEnough(taken, judged), false); assert.equal(taken.confirmed, true);
});
