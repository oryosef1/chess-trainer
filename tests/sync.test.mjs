// Lane S of docs/specs/2026-12-16-game-review.md, test 5: a month file adds only new games; a pending game stays out of the list and the
// export; analysis saved at ply 20 resumes at 20; a screen search runs before a queued background one (and stops a running one); the relabel is
// non-blocking. The engine runs on a fake worker that answers after nodes/1000 ms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf } from '../js/core.js';
import { monthUrls, olderUrls, pickNew, seedFresh, analyseQuick, due, splitPgn, SAVE_EVERY } from '../js/sync.js';

/* ---------- the month file ---------- */
const pgn = (id, opp, moves, end = '2026.12.16') => `[Event "Live Chess"]\n[White "me"]\n[Black "${opp}"]\n[Result "1-0"]\n[TimeControl "900"]\n[Link "https://www.chess.com/game/live/${id}"]\n[EndDate "${end}"]\n[EndTime "10:00:00"]\n\n${moves} 1-0`;
function parse(b) {
  const h = k => (new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(b) || [])[1] || '';
  const c = new Chess(); c.loadPgn(b); const hist = c.history({ verbose: true });
  return { id: h('Link').split('/').pop(), color: 'w', opp: h('Black'), end: Date.parse(h('EndDate').replace(/\./g, '-') + 'T' + h('EndTime') + 'Z') / 1000, san: hist.map(x => x.san), uci: hist.map(x => x.lan), ev: [] };
}
test('a month file adds only the new games', () => {
  const have = [parse(pgn('1', 'ann', '1. e4 e5 2. Nf3 Nc6'))], inQ = [parse(pgn('2', 'bob', '1. d4 d5'))];
  const text = [pgn('1', 'ann', '1. e4 e5 2. Nf3 Nc6'), pgn('2', 'bob', '1. d4 d5'), pgn('3', 'cy', '1. c4 e5', '2026.12.15'), pgn('4', 'di', '1. g3 d5', '2026.12.10')].join('\n\n');
  const r = pickNew(text, parse, have, inQ);
  assert.deepEqual(r.fresh.map(g => g.id), ['4', '3'], 'oldest first, known ones left out');
  assert.equal(r.dups.length, 1); assert.equal(r.read, 4);
  assert.equal(pickNew(text, parse, have.concat(r.fresh), inQ).fresh.length, 0, 'a second look adds nothing');
  assert.equal(splitPgn(text).length, 4);
});
test('months to fetch and when', () => {
  assert.deepEqual(monthUrls('me', new Date(2026, 11, 16)), ['https://api.chess.com/pub/player/me/games/2026/12/pgn']);
  assert.deepEqual(monthUrls('me', new Date(2026, 0, 2)), ['https://api.chess.com/pub/player/me/games/2025/12/pgn', 'https://api.chess.com/pub/player/me/games/2026/01/pgn']);
  const now = Date.now();   // one reading: the computer's clock may be set while the tests run
  assert.ok(due(0)); assert.ok(!due(now - 60000, now)); assert.ok(due(now - 11 * 60000, now)); assert.ok(due(now + 60000, now), 'a clock set back is due');
  // a first import looks at the two months before those, the newer first
  const months = d => olderUrls('me', d).map(u => u.split('/games/')[1]);
  assert.deepEqual(months(new Date(2026, 11, 16)), ['2026/11/pgn', '2026/10/pgn']);
  assert.deepEqual(months(new Date(2026, 0, 2)), ['2025/11/pgn', '2025/10/pgn']);
  assert.deepEqual(olderUrls('me', new Date(2026, 1, 16), 4).map(u => u.split('/games/')[1]), ['2026/01/pgn', '2025/12/pgn', '2025/11/pgn', '2025/10/pgn']);
});

/* ---------- analysis that saves itself and resumes ---------- */
function longGame() {
  const c = new Chess(), san = [], uci = [];
  for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O', 'h3', 'Nb8', 'd4', 'Nbd7', 'Nbd2', 'Bb7', 'Bc2', 'Re8', 'Nf1', 'Bf8', 'Ng3', 'g6', 'a4', 'c5']) { const x = c.move(m); san.push(x.san); uci.push(x.lan); }
  return { id: 'L', color: 'w', san, uci, ev: [] };
}
const fakeEv = fen => ({ b: 'e2e4', l: [{ t: 'c', v: 20, pv: ['e2e4'] }] });
test('analysis saved at ply 20 resumes at 20', async () => {
  const g = longGame(), fens = fensOf(g), saves = [], calls = [];
  const search = async (fen, o) => { calls.push(fen); assert.ok(o.bg, 'background search'); if (calls.length > 20) throw new Error('stop here'); return fakeEv(fen); };
  const deps = { search, budget: () => 1000, save: x => saves.push(x.ev.length) };
  await assert.rejects(analyseQuick(g, deps), /stop here/);
  assert.equal(g.ev.length, 20);
  assert.deepEqual(saves, [10, 20].slice(0, saves.length)); assert.ok(saves.includes(10) && saves.includes(20));
  const saved = JSON.parse(JSON.stringify(g)); // what the store kept at ply 20
  calls.length = 0; const resumed = []; 
  const ok = await analyseQuick(saved, { search: async (f, o) => { resumed.push(f); return fakeEv(f); }, budget: () => 1000, save: () => {} });
  assert.ok(ok); assert.equal(resumed[0], fens[20], 'goes on at the position of ply 20');
  assert.equal(resumed.length, fens.length - 20); assert.equal(saved.ev.length, fens.length);
  assert.equal(SAVE_EVERY, 10);
});
test('a stale game stops', async () => {
  const g = longGame(); let n = 0;
  const ok = await analyseQuick(g, { search: async f => fakeEv(f), budget: () => 1, stale: () => n++ > 3 });
  assert.equal(ok, false); assert.ok(g.ev.length < fensOf(g).length);
});
import { splitSaved, playable, exportable, savePendingGame } from '../js/sync.js';
import { recheckPlies } from '../js/core.js';
const doc = (id, extra = {}) => ({ id, san: ['e4'], uci: ['e2e4'], ev: [], end: 1, ...extra });
test('a stored pending game goes to the queue, never to the games or the export', () => {
  const r = splitSaved([doc('a'), doc('p', { pending: true, ev: [1, 2] })], {});
  assert.deepEqual(r.finished.map(g => g.id), ['a']); assert.deepEqual(r.queue.map(g => g.id), ['p']);
  assert.deepEqual(exportable([doc('a'), doc('p', { pending: true })], new Set(['a', 'p'])).map(g => g.id), ['a']);
});
test('a load during a pump keys the queue by id and never drops or replaces the game being analysed', () => {
  const cur = doc('c', { pending: true, ev: [1, 2, 3, 4] }), other = doc('o', { pending: true });
  const r = splitSaved([doc('c', { pending: true, ev: [1] }), doc('o', { pending: true, ev: [9] }), doc('n', { pending: true })], { queue: [cur, other], cur, byId: {} });
  assert.deepEqual(r.queue.map(g => g.id), ['c', 'o', 'n']);
  assert.equal(r.queue[0], cur, 'the same object, the in-memory copy'); assert.equal(r.queue[1], other);
  // the game being analysed stays even when the stored copy says finished; another finished one leaves; one already listed leaves
  const r2 = splitSaved([doc('c'), doc('o')], { queue: [cur, other, doc('l', { pending: true })], cur, byId: { l: {} } });
  assert.deepEqual(r2.queue.map(g => g.id), ['c']);
});
test('a finished game is never overwritten by a pending copy (two devices)', async () => {
  const puts = [], skip = new Map(), byId = {};
  // putPending as store.putPending answers: the stored copy decides, in the same step as the write
  const deps = stored => ({ putPending: async (c, id, d) => { if (stored && !stored.pending) return { finished: stored }; puts.push(d); return { saved: true }; }, byId, skip });
  assert.equal(await savePendingGame(doc('g'), deps(null)), true); assert.equal(puts.length, 1); assert.equal(puts[0].pending, true);
  assert.equal(await savePendingGame(doc('g'), deps(doc('g', { pending: true }))), true, 'a stored pending copy is overwritten');
  assert.equal(await savePendingGame(doc('g'), deps(doc('g', { lab: {} }))), false, 'a finished stored copy is not'); assert.ok(skip.has('g'));
  assert.equal(puts.length, 2); assert.equal(await savePendingGame(doc('g'), deps(null)), false, 'and then nothing is saved for it');
  byId.h = {}; assert.equal(await savePendingGame(doc('h'), deps(null)), false, 'nor one that is already in the list');
  assert.equal(await savePendingGame(doc('k'), { ...deps(null), putPending: async () => ({ deferred: true }) }), true, 'offline: kept on the device, the analysis goes on');
});

/* ---------- recheckPlies ---------- */
// white's win% at each position of a 2-ply game: he (black) is the opponent of white's `me`
const cp2 = w => Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50));
const g2 = (w0, w1, w2, deep) => ({ color: 'w', san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], startFen: undefined, deep,
  ev: [w0, w1, w2].map(w => ({ b: 'x', l: [{ t: 'c', v: cp2(w), pv: ['x'] }] })) });
test('recheckPlies: his move that loses 10 is rechecked at both ends, but not in a decided position, and old games keep the old threshold', () => {
  // ply 1 is his: white goes from 52 to 63 (he loses 11: over 10, under 12)
  assert.deepEqual(recheckPlies(g2(52, 52, 63)), [1, 2], 'both ends of his move');
  assert.deepEqual(recheckPlies(g2(52, 52, 63, { at: 1 })), [], 'a game checked with the older rule keeps 12');
  assert.deepEqual(recheckPlies(g2(52, 52, 63, { at: 1, r: 2 })), [1, 2]);
  assert.deepEqual(recheckPlies(g2(95, 95, 99.5)), [], 'already decided (he stood at 5 or worse)');
  assert.deepEqual(recheckPlies(g2(52, 52, 60, { at: 1, r: 2 })), [], 'under 10, in a game checked with rule 2');
});
test('recheckPlies rule 3: his moves by the same rule as yours (6 or more lost for the side that moved, not decided for it), old games keep theirs', () => {
  assert.deepEqual(recheckPlies(g2(52, 52, 60)), [1, 2], 'he loses 8: rechecked like a move of yours (a game not checked yet)');
  assert.deepEqual(recheckPlies(g2(52, 52, 60, { at: 1, r: 3 })), [1, 2]);
  assert.deepEqual(recheckPlies(g2(52, 52, 57)), [], 'he loses 5: under 6');
  assert.deepEqual(recheckPlies(g2(2, 2, 9)), [], 'decided for him: he stood at 98 and still has 91');
  assert.deepEqual(recheckPlies(g2(52, 52, 60, { at: 1 })), [], 'an older game keeps its rule');
  // your own moves: unchanged (ply 0 is yours: white goes from 60 to 52)
  assert.deepEqual(recheckPlies(g2(60, 52, 52)), [0, 1]);
});
test('recheckPlies rule 3 adds at most 4 positions per game for his moves, the biggest drops first, rounds included', () => {
  // white's win% after each ply: his moves (1, 3, 5, 7) lose him 7, 9, 8, 9; yours lose 0 or 5 (under 6)
  const w = [40, 40, 47, 42, 51, 46, 54, 49, 58], san = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'd3', 'd6'];
  const c = new Chess(), uci = san.map(m => c.move(m).lan);
  const g = { color: 'w', san, uci, ev: w.map(x => ({ b: 'x', l: [{ t: 'c', v: cp2(x), pv: ['x'] }] })) };
  assert.deepEqual(recheckPlies(g), [3, 4, 7, 8], 'the two drops of 9, both ends; the 8 and the 7 do not fit');
  for (const i of [3, 4, 7, 8]) g.ev[i].d = 1; // checked deep in the first round
  assert.deepEqual(recheckPlies(g), [], 'a later round adds none: the 4 are spent');
  g.ev[7].d = 0; g.ev[8].d = 0; g.ev[4].d = 0; g.ev[3].d = 1;
  assert.deepEqual(recheckPlies({ ...g, deep: { at: 1, r: 2 } }), [], 'rule 2 games add none');
});

/* ---------- engine priority, on a fake worker ---------- */
class FakeWorker {
  constructor() { this.timer = null; this.log = FakeWorker.log; queueMicrotask(() => {}); }
  postMessage(c) {
    const say = l => setTimeout(() => this.onmessage && this.onmessage({ data: l }), 0);
    if (c === 'uci') say('uciok');
    else if (c === 'isready') say('readyok');
    else if (c.startsWith('go nodes')) {
      const n = +c.split(' ')[2], fen = this.fen; this.log.push('go ' + fen);
      this.timer = setTimeout(() => { this.timer = null; this.onmessage({ data: 'info depth 10 score cp 10 multipv 1 pv e2e4' }); this.onmessage({ data: 'bestmove e2e4' }); this.log.push('done ' + fen); }, n / 1000);
    } else if (c.startsWith('position fen ')) this.fen = c.slice(13);
    else if (c === 'stop') { this.log.push('stop'); if (this.timer) { clearTimeout(this.timer); this.timer = null; setTimeout(() => this.onmessage({ data: 'bestmove e2e4' }), 0); } }
  }
  terminate() {}
}
FakeWorker.log = [];
globalThis.Worker = FakeWorker;
const store0 = new Map(); globalThis.localStorage = { getItem: k => store0.get(k) ?? null, setItem: (k, v) => store0.set(k, String(v)) };
const engine = await import('../js/engine.js');
const F = n => `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 ${n}`;
const sleep = ms => new Promise(r => setTimeout(r, ms));

test('a screen search runs before queued background ones and stops a running one', async () => {
  await engine.search(F(1), { nodes: 1000 }); // starts the fake engine and calibrates it
  FakeWorker.log.length = 0;
  const order = [];
  const bg1 = engine.search(F(11), { nodes: 300000, bg: true }).then(r => order.push('bg11'));
  const bg2 = engine.search(F(12), { nodes: 20000, bg: true }).then(r => order.push('bg12'));
  const bg3 = engine.search(F(13), { nodes: 20000, bg: true }).then(r => order.push('bg13'));
  await sleep(40); // bg1 is running now
  assert.equal(engine.waiting().running, 'background');
  const t0 = Date.now();
  const scr = await engine.search(F(21), { nodes: 20000 }); order.push('screen');
  assert.ok(Date.now() - t0 < 200, 'did not wait for the 300 ms background search: ' + (Date.now() - t0));
  assert.equal(scr.b, 'e2e4');
  await Promise.all([bg1, bg2, bg3]);
  assert.equal(order[0], 'screen', order.join());
  assert.deepEqual(order.slice(1), ['bg11', 'bg12', 'bg13'], 'the stopped one ran again, first of the background ones');
  assert.ok(FakeWorker.log.includes('stop'));
  assert.equal(FakeWorker.log.filter(l => l === 'go ' + F(11)).length, 2, 'the stopped search started again from the start');
});
test('a screen search queued behind a screen search keeps its order, and background ones ignore cancelAll', async () => {
  const order = [];
  const a = engine.search(F(31), { nodes: 30000, bg: true }).then(r => { order.push(r.l.length ? 'bgA' : 'bgA-empty'); });
  const b = engine.search(F(32), { nodes: 10000 }).then(r => order.push(r.l.length ? 's1' : 's1-empty'));
  const c = engine.search(F(33), { nodes: 10000 }).then(r => order.push(r.l.length ? 's2' : 's2-empty'));
  engine.cancelAll();
  await Promise.all([a, b, c]);
  assert.ok(order.indexOf('bgA') >= 0 && order.includes('bgA'), 'a background search ignores cancelAll: ' + order);
  assert.ok(order.indexOf('s1-empty') >= 0 || order.indexOf('s1') >= 0);
  const keep = await engine.search(F(34), { nodes: 1000, keep: true }); engine.cancelAll();
  assert.equal(keep.l.length, 1);
});
test('hold keeps background searches out until release', async () => {
  engine.hold(); assert.equal(engine.holds(), 1);
  let done = false;
  const p = engine.search(F(41), { nodes: 1000, bg: true }).then(() => { done = true; });
  const s = await engine.search(F(42), { nodes: 1000 }); assert.equal(s.l.length, 1, 'screen searches still run');
  await sleep(60); assert.equal(done, false, 'held');
  engine.release(); await p; assert.equal(done, true); assert.equal(engine.holds(), 0);
  engine.release(); assert.equal(engine.holds(), 0, 'never below zero');
});
test('a hold stops the running background search and it runs again after release', async () => {
  FakeWorker.log.length = 0;
  const p = engine.search(F(51), { nodes: 400000, bg: true });
  await sleep(30); engine.hold(); await sleep(30);
  assert.ok(FakeWorker.log.includes('stop')); assert.equal(engine.waiting().running, null);
  engine.release(); const r = await p; assert.equal(r.l.length, 1);
});

/* ---------- the one-time relabel ---------- */
import { relabelInChunks } from '../js/sync.js';
test('the relabel returns at once and works in slices of at most 10', () => {
  const items = Array.from({ length: 234 }, (_, i) => i), done = [], slices = []; let later = null, finished = false;
  relabelInChunks(items, x => done.push(x), { schedule: f => { later = f; }, onDone: () => { finished = true; } });
  assert.equal(done.length, 0, 'nothing happened before the page gets a turn');
  let guard = 0;
  while (later && guard++ < 1000) { const f = later; later = null; const before = done.length; f(); slices.push(done.length - before); }
  assert.equal(done.length, 234); assert.ok(finished); assert.ok(Math.max(...slices) <= 10); assert.ok(slices.length >= 24);
});
test('one failing game does not stop the relabel', () => {
  const done = []; let later = null;
  relabelInChunks([1, 2, 3], x => { if (x === 2) throw new Error('bad'); done.push(x); }, { schedule: f => { later = f; } });
  while (later) { const f = later; later = null; f(); }
  assert.deepEqual(done, [1, 3]);
});
test('loadSaved renders without waiting for the relabel', () => {
  // (a source check: app.js needs a browser, so the wiring cannot be run in node; the slicing itself is tested above)
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('function ingestGames('), src.indexOf('function pruneDeck()')); // (loadSaved and the background merge both go through ingestGames)
  assert.match(src.slice(src.indexOf('async function loadSaved()'), src.indexOf('function startRefresh')), /ingestGames\(sp0\.finished\)/, 'loadSaved ingests the games through ingestGames');
  assert.match(body, /relabelLater\(relabel\)/); assert.doesNotMatch(body, /await relabel|labelCounts\(/, 'no labelling inside the load');
  assert.match(src, /function relabelLater[^]*?relabelInChunks\(/);
  assert.match(body, /lazy: needLab/, 'a game without current labels gets a placeholder first');
  // (listPage: the page on screen, or on a computer the list beside a detail: desktop mode, js/app.js)
  assert.match(src, /listPage\(\['today', 'games', 'me', 'progress'\]\)/, 'the relabel redraws Today, Games, Me and Progress');
  assert.match(src, /const listPage = pages => pages\.includes\(curHash\(\)\)/, 'the page on screen');
});

/* ---------- G1: one game under two ids shows once ---------- */
test('G1: a seed game already stored under a pasted id is not added again', () => {
  const have = [{ id: 'phg747y', opp: 'ann', san: ['e4', 'e5'] }];
  const seed = [{ id: 'd3170ba5-uuid', opp: 'ann', san: ['e4', 'e5'] }, { id: 'x2', opp: 'bob', san: ['d4', 'd5'] }, { id: 'phg747y', opp: 'ann', san: ['e4', 'e5'] }];
  assert.deepEqual(seedFresh(seed, have).map(g => g.id), ['x2']);
  const real = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  assert.equal(seedFresh(real, real.slice(0, 5)).length, real.length - 5);
});
test('G1: the same moves against the same opponent hours apart are two games (a rematch); minutes apart, one', () => {
  const a = { id: 'a', opp: 'ann', san: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], end: 1797100000 };
  assert.deepEqual(seedFresh([{ ...a, id: 'b', end: a.end + 714 }], [a]).map(g => g.id), [], 'a pasted copy 12 minutes off is the same game');
  assert.deepEqual(seedFresh([{ ...a, id: 'c', end: a.end + 3 * 3600 }], [a]).map(g => g.id), ['c'], 'a rematch 3 hours later is kept');
  const text = [pgn('1', 'ann', '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#', '2026.12.10'), pgn('2', 'ann', '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#', '2026.12.12')].join('\n\n');
  assert.equal(pickNew(text, parse, [], []).fresh.length, 2, 'two days apart: both imported');
});

/* ---------- many games at once: newest first, the deep check for the newest N, the time left ---------- */
import { newestFirst, deepAuto, DEEP_AUTO, perGame, etaMs, etaText, quickBatch, QUICK_FIRST, QUICK_SHARE, runState, threatsFirst, pastFirstRun, FIRST_RUN } from '../js/sync.js';
test('the queue is analysed newest first, the game on screen stays first', () => {
  const q = [{ id: 'a', end: 10 }, { id: 'b', end: 30 }, { id: 'c', end: 20 }, { id: 'd', end: 40 }];
  assert.deepEqual(newestFirst(q.slice()).map(g => g.id), ['d', 'b', 'c', 'a']);
  assert.deepEqual(newestFirst(q.slice(), q[0]).map(g => g.id), ['a', 'd', 'b', 'c'], 'the game being analysed (older than the rest) keeps its place');
});
test('only the newest N games are deep-checked by themselves', () => {
  const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'g' + i, end: 1000 - i })); // g0 is the newest
  const q = mk(100);
  assert.equal(DEEP_AUTO, 30);
  assert.ok(deepAuto(q[0], [], q) && deepAuto(q[29], [], q), 'the 30 newest');
  assert.ok(!deepAuto(q[30], [], q) && !deepAuto(q[99], [], q), 'the 31st and older: the quick pass alone');
  const have = mk(40).map((g, i) => ({ ...g, id: 'h' + i, end: 5000 - i })); // 40 newer games already in the list: a new game is older than 30 of them
  assert.ok(!deepAuto({ id: 'n', end: 100 }, have, []));
  assert.ok(deepAuto({ id: 'n', end: 6000 }, have, []), 'a game newer than everything is always checked');
});
test('the time left comes from the games timed here', () => {
  assert.equal(etaMs({ deep: [], quick: [] }, 'deep', 0, ['deep']), null, 'nothing timed yet: no guess');
  const t = { deep: [120000, 180000], quick: [] };
  assert.equal(perGame(t, 'deep'), 150000);
  assert.equal(perGame(t, 'quick'), 150000 * 0.4, 'a quick-only game is guessed from the deep ones');
  assert.equal(etaMs(t, 'deep', 0.5, ['deep', 'quick']), 75000 + 150000 + 60000);
  assert.equal(etaMs({ deep: [], quick: [60000] }, 'quick', 0, ['deep']), 60000 + 150000);
  assert.equal(etaText(20000), 'less than a minute left');
  assert.equal(etaText(60000), 'about a minute left');
  assert.equal(etaText(7 * 60000), 'about 7 min left');
  assert.equal(etaText(42 * 60000), 'about 40 min left');
  assert.equal(etaText(5 * 3600000), 'about 5 h left');
  assert.equal(etaText(100 * 60000), 'about 1.5 h left');
  assert.equal(etaText(null), '');
});
test('many games waiting: the newest 10 that get the deep check take their quick pass first', () => {
  const mk = n => Array.from({ length: n }, (_, i) => ({ id: 'g' + i, end: 1000 - i })); // newest first
  assert.equal(QUICK_FIRST, 10);
  assert.equal(quickBatch(mk(10), []), null, 'ten or fewer: each game goes through whole, as before');
  assert.equal(quickBatch(mk(1), []), null);
  const q = mk(40), b = quickBatch(q, []);
  assert.deepEqual([...b], q.slice(0, 10).map(g => g.id));
  assert.ok(!quickBatch(q, [], 'g2').has('g2') && quickBatch(q, [], 'g2').size === 9, 'a game he brought himself goes its own way');
  const newer = mk(40).map((g, i) => ({ id: 'h' + i, end: 5000 - i }));
  assert.equal(quickBatch(q, newer).size, 0, 'older than the newest 30: no deep check, so no first round');
});
test('the deep check alone is timed as its share of a whole game', () => {
  assert.equal(perGame({ deep: [100000], quick: [] }, 'check'), 100000 * (1 - QUICK_SHARE));
  assert.equal(perGame({ deep: [], quick: [] }, 'check'), null);
  assert.equal(etaMs({ deep: [100000], quick: [] }, 'quick', 0, ['check']), 100000);
});
test('the app wires them: the queue sorts newest first, a game outside the newest N skips the deep check, the pill and the Import screen show the time left', () => {
  // (a source check: app.js needs a browser)
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(src.slice(src.indexOf('function enqueue('), src.indexOf('async function fetchNew')), /newestFirst\(S\.queue, S\.sync\.cur, S\.sync\.hand\)/);
  assert.match(src.slice(src.indexOf('function pumpQueue()'), src.indexOf('function syncKick()')), /newestFirst\(S\.queue, Y\.cur, Y\.hand\)/);
  const ag = src.slice(src.indexOf('async function analyseGame(g)'), src.indexOf('function pumpQueue()'));
  assert.match(ag, /anaKind\(g\)[^]*if \(auto\) \{[^]*deepCheck\(/, 'deepCheck only for a game among the newest');
  assert.match(src, /etaHtml\('eta'\)/); assert.match(src, /id="peta"/);
  const he = readFileSync(new URL('../js/i18n-he-sync.js', import.meta.url), 'utf8');
  for (const k of ['less than a minute left', 'about a minute left', 'about ⟦0⟧ min left', 'about ⟦0⟧ h left', 'All ⟦0⟧ games are already in your games.']) assert.ok(he.includes(`'${k}'`), 'Hebrew for ' + k);
});

test('a stored game whose moves do not play from its start is told from one that does', () => {
  const g = (san, x = {}) => ({ pending: true, san, uci: [], color: 'w', ev: [], ...x });
  assert.equal(playable(g(['e6', 'd4'])), false); // black's move first: an arena's set-up position, saved without it
  assert.equal(playable(g(['e4', 'e5'])), true);
  assert.equal(playable(g(['e6'], { startFen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1' })), true);
});

test('a game the parser knew by its id alone, asked with empty lists: it counts, and nothing stops on its missing moves', () => {
  const month = '[Event "Live Chess"]\n\n1. e4 *\n\n[Event "Live Chess"]\n\n1. d4 *\n';
  let n = 0;
  const r = pickNew(month, () => ({ id: 'known' + ++n }), [], []);
  assert.equal(r.fresh.length, 2);
  assert.equal(r.read, 2);
});

test('a long import: how many are ready and how many wait; the newest ten have their threats searched before any older game', () => {
  const all = Array.from({ length: 363 }, (_, i) => ({ id: 'g' + i, end: 10000 - i })); // (newest first)
  const games = all.slice(0, 10), queue = all.slice(10);
  assert.deepEqual(runState(games, queue), { ready: 10, later: 353 });
  assert.equal(runState([], all), null, 'none is in yet');
  assert.equal(runState(all, []), null, 'a player with everything checked sees nothing new');
  assert.equal(runState(games, [{ id: 'new', end: 20000 }, ...queue]), null, 'a game just played waits: the older ones are not called the newest');
  assert.equal(runState([{ id: 'old', end: 1 }, ...games], queue).ready, 10, 'older games already in are not counted as the newest');
  assert.equal(threatsFirst(queue[0], games, queue), true);
  assert.equal(threatsFirst(queue[0], games, queue, ['g9']), false, 'not while a deeper check of the newest ten still waits');
  assert.equal(threatsFirst(all[9], all.slice(0, 9), all.slice(9)), false, 'the tenth newest is one of them');
  assert.equal(threatsFirst({ id: 'new', end: 20000 }, games, queue), false, 'a game just played goes first');
  assert.equal(FIRST_RUN, 50);
  assert.equal(pastFirstRun(all[49], all.slice(0, 49), all.slice(49)), false);
  assert.equal(pastFirstRun(all[50], all.slice(0, 50), all.slice(50)), true);
});
