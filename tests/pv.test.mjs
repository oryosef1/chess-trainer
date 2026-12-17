// Engine lines long enough to read (js/pv.js): the cause of the short lines, the 6-ply rule, the extension of a short line, the one-time
// repair of stored games, and the app's own engine path (js/engine.js on the lite WASM engine in node, and analyseQuick) giving every line 6+ plies.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf } from '../js/core.js';
import { readInfo, pickLines, lineOk, pvEnd, fillLines, shortPlies, repairGame, exactFirst, ANAV, MIN_PV, KEEP_PV, BOUND_DEPTH, REPAIR_TRIES } from '../js/pv.js';
import { analyseQuick } from '../js/sync.js';
import { LiteWorker, haveLite } from '../tools/sfnode.mjs';

const FX = JSON.parse(readFileSync(new URL('./fixtures/pv-bound.json', import.meta.url), 'utf8')).positions;
// what js/engine.js kept before the fix: the last info line of each multipv, bound or not
const lastLine = (infos, k) => infos.map(readInfo).filter(x => x && x.k === k).pop();

/* ---------- the cause ---------- */
test('the cause: a node-limited search ends on a bound line whose PV is 1-2 plies (real searches by the app\'s lite engine)', () => {
  assert.ok(FX.length >= 6);
  for (const p of FX) {
    const old = lastLine(p.infos, 1);
    assert.ok(old.bound === 'lowerbound' || old.bound === 'upperbound', `${p.fen}: the last line is a bound`);
    assert.ok(old.pv.length <= 2, `${p.fen}: its PV is cut to ${old.pv.length} plies`);
    assert.equal(old.pv[0], p.bestmove, 'it is still the engine\'s move');
  }
  const one = FX.filter(p => p.multipv === 1), three = FX.filter(p => p.multipv === 3);
  assert.ok(one.length >= 4 && three.length >= 2, 'both kinds of search: one line (after his move) and three (his own)');
});
test('pickLines keeps the last exact line of the same move: 6+ plies, an exact score, the engine\'s move first, White\'s point of view', () => {
  for (const p of FX) {
    const lines = pickLines(p.infos, p.fen, p.multipv);
    assert.equal(lines.length, p.multipv);
    assert.equal(lines[0].pv[0], p.bestmove, 'bestmove and the first line agree');
    for (const l of lines) {
      assert.ok(l.pv.length >= MIN_PV && l.pv.length <= KEEP_PV, `${p.fen}: ${l.pv.join(' ')}`);
      assert.ok(pvEnd(p.fen, l.pv), 'every move of it plays');
    }
    const ex = p.infos.map(readInfo).filter(x => x && x.k === 1 && !x.bound && x.pv[0] === p.bestmove).pop();
    assert.ok(ex.depth >= lastLine(p.infos, 1).depth - BOUND_DEPTH, 'the exact line is at most 2 plies shallower'); assert.equal(lines[0].bnd, undefined);
    const sgn = p.fen.split(' ')[1] === 'w' ? 1 : -1;
    assert.equal(lines[0].v, ex.v * sgn, 'the score is the exact line\'s, not the window edge'); assert.equal(lines[0].dp, ex.depth);
    assert.deepEqual(new Set(lines.map(l => l.pv[0])).size, lines.length, 'no move twice');
  }
});
test('pickLines: an exact last line is kept as it is; a bound line with no exact line of its move stays (fillLines extends it)', () => {
  const fen = new Chess().fen();
  const ex = ['info depth 9 multipv 1 score cp 30 nodes 1 pv e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1', 'info depth 10 multipv 1 score cp 25 nodes 2 pv d2d4 d7d5'];
  assert.deepEqual(pickLines(ex, fen, 1), [{ t: 'c', v: 25, pv: ['d2d4', 'd7d5'], dp: 10 }], 'an exact line is never swapped, even a short one');
  assert.deepEqual(pickLines([ex[0], 'info depth 10 multipv 1 score cp 40 lowerbound nodes 3 pv c2c4'], fen, 1)[0].pv, ['c2c4'], 'a new move that failed high keeps its own line');
  assert.deepEqual(pickLines([ex[0], 'info depth 10 multipv 1 score cp 40 upperbound nodes 3 pv e2e4 c7c5'], fen, 1)[0], { t: 'c', v: 30, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6'], dp: 9 });
  assert.deepEqual(pickLines(['info depth 5 multipv 1 score mate -2 nodes 9 pv a7a6 d1h5'], '4k3/8/8/8/8/8/8/4K3 b - - 0 1', 1)[0], { t: 'm', v: 2, pv: ['a7a6', 'd1h5'], dp: 5 }, 'black to move: White\'s point of view');
  assert.equal(readInfo('info depth 3 currmove e2e4 currmovenumber 1'), null); assert.equal(readInfo('bestmove e2e4'), null);
});
test('pickLines takes an exact line only from at most 2 plies shallower and the same multipv; else the bound stays, flagged bnd', () => {
  const fen = new Chess().fen(), black = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  // a depth-3 score is no answer to a depth-14 bound: the bound's move and score stay
  assert.deepEqual(pickLines(['info depth 3 multipv 1 score cp -10 pv e2e4 e7e5 g1f3 b8c6', 'info depth 14 multipv 1 score cp 300 lowerbound pv e2e4'], fen, 1),
    [{ t: 'c', v: 300, pv: ['e2e4'], dp: 14, bnd: 'lower' }]);
  assert.deepEqual(pickLines(['info depth 12 multipv 1 score cp 41 pv e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', 'info depth 14 multipv 1 score cp 60 lowerbound pv e2e4 e7e5'], fen, 1)[0],
    { t: 'c', v: 41, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'], dp: 12 }, 'two plies shallower: taken');
  // the exact line of that move in another multipv is not taken; a multipv line that is only a bound is flagged
  const two = pickLines(['info depth 13 multipv 1 score cp 30 pv d2d4 d7d5 c2c4 e7e6 b1c3 g8f6', 'info depth 13 multipv 2 score cp 25 pv e2e4 e7e5 g1f3 b8c6 f1b5 a7a6',
    'info depth 14 multipv 1 score cp 31 pv d2d4 d7d5 c2c4 e7e6 b1c3 g8f6', 'info depth 14 multipv 2 score cp 30 upperbound pv c2c4 e7e5', 'info depth 14 multipv 3 score cp 20 upperbound pv e2e4 c7c5'], fen, 3);
  assert.equal(two[0].bnd, undefined); assert.deepEqual(two[1], { t: 'c', v: 30, pv: ['c2c4', 'e7e5'], dp: 14, bnd: 'upper' }, 'bound only');
  assert.deepEqual(two[2], { t: 'c', v: 20, pv: ['e2e4', 'c7c5'], dp: 14, bnd: 'upper' }, 'its exact line is in multipv 2: not taken');
  // Black to move: a lower bound for Black is an upper bound in White's point of view
  assert.deepEqual(pickLines(['info depth 14 multipv 1 score cp 50 lowerbound pv c7c5'], black, 1)[0], { t: 'c', v: -50, pv: ['c7c5'], dp: 14, bnd: 'upper' });
});
test('exactFirst searches a bound first line again, twice at most, and keeps what it had when a search fails', async () => {
  const bound = { b: 'e2e4', l: [{ t: 'c', v: 300, pv: ['e2e4'], dp: 14, bnd: 'lower' }] }, exact = { b: 'e2e4', l: [{ t: 'c', v: 280, pv: ['e2e4', 'e7e5'], dp: 15 }] };
  let n = 0; assert.equal(await exactFirst(bound, async () => (++n === 1 ? bound : exact)), exact); assert.equal(n, 2);
  n = 0; const r = await exactFirst(bound, async () => { n++; return { ...bound }; }); assert.equal(n, 2, 'twice at most'); assert.equal(r.l[0].bnd, 'lower', 'still flagged');
  assert.equal(await exactFirst(bound, async () => { throw new Error('gone'); }), bound); assert.equal(await exactFirst(bound, async () => ({ b: null, l: [] })), bound);
  n = 0; assert.equal(await exactFirst(exact, async () => { n++; return bound; }), exact); assert.equal(n, 0, 'an exact first line is not searched again');
  const second = { b: 'e2e4', l: [exact.l[0], { t: 'c', v: 0, pv: ['d2d4'], bnd: 'upper' }] };
  assert.equal(await exactFirst(second, async () => { n++; return bound; }), second); assert.equal(n, 0, 'a bound second line is only flagged');
});

/* ---------- the 6-ply rule ---------- */
test('the 6-ply rule: 6+ plies, a tablebase line, or a line that ends the game (mate, stalemate, a repeat) first', () => {
  const start = new Chess().fen();
  assert.ok(lineOk(start, { pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'] }));
  assert.ok(!lineOk(start, { pv: ['e2e4', 'e7e5'] }), 'two plies');
  assert.ok(!lineOk(start, { pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] }), 'five plies');
  assert.ok(lineOk(start, { pv: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] }), 'ends in mate');
  assert.ok(!lineOk(start, { t: 'm', v: -9, pv: ['f2f3', 'e7e5'] }), 'a mate score is not enough: the line must reach it');
  assert.ok(lineOk('7k/8/5QK1/8/8/8/8/8 w - - 0 1', { pv: ['f6f7'] }), 'stalemate ends it');
  assert.ok(lineOk(start, { pv: ['g1f3', 'g8f6', 'f3g1', 'f6g8'] }), 'back where it started: the engine stops a line at a repeat');
  assert.ok(lineOk('8/8/8/4k3/8/8/2K5/8 w - - 0 60', { pv: ['c2d2'], tb: 1 }), 'a tablebase line');
  assert.ok(!lineOk(start, { pv: ['e2e5', 'e7e5', 'g1f3'] }), 'a line that does not play is not long enough');
  assert.ok(!lineOk(start, null));
});
test('fillLines extends a short line from where it ends, keeps its moves and evaluation, and stops at 8 plies or the game end', async () => {
  const start = new Chess().fen(), asked = [];
  const more = async f => { asked.push(f); return { t: 'c', v: 999, pv: ['g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6', 'e1g1', 'f8e7'] }; };
  const [l] = await fillLines(start, [{ t: 'c', v: 20, pv: ['e2e4', 'e7e5'], dp: 14 }], more);
  assert.deepEqual(l, { t: 'c', v: 20, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6'], dp: 14 });
  assert.deepEqual(asked, [pvEnd(start, ['e2e4', 'e7e5']).fen], 'one search, of the position at the line\'s end');
  const long = { t: 'c', v: 5, pv: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6'] }, mate = { t: 'm', v: -2, pv: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] };
  asked.length = 0; const r = await fillLines(start, [long, mate], more);
  assert.equal(r[0], long); assert.equal(r[1], mate); assert.equal(asked.length, 0, 'nothing to search');
  // a search that gives short lines again: up to 3 rounds
  let n = 0; const short = async f => { n++; const c = new Chess(f); const m = c.moves({ verbose: true })[0]; return { t: 'c', v: 0, pv: [m.lan] }; };
  const [s] = await fillLines(start, [{ t: 'c', v: 0, pv: ['e2e4', 'e7e5'] }], short);
  assert.equal(n, 3); assert.equal(s.pv.length, 5, 'still short after 3 rounds: left as it is');
  const [z] = await fillLines(start, [{ t: 'c', v: 0, pv: ['e2e4'] }], async () => null); assert.deepEqual(z.pv, ['e2e4'], 'no answer: unchanged');
});

/* ---------- the one-time repair of stored games ---------- */
// a real game with the lines of its stored analysis: line 1 long everywhere but at a few plies
function gameWith(shortAt, { tbAt = -1 } = {}) {
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const g = JSON.parse(JSON.stringify(seed.find(x => x.ev.length > 40))), fens = fensOf(g);
  delete g.anav;
  for (let i = 0; i < g.ev.length; i++) {
    const e = g.ev[i]; if (!e) continue;
    const pv = pvOf(fens[i], shortAt.includes(i) ? 2 : 8);
    g.ev[i] = { ...e, b: pv[0], l: [{ ...e.l[0], pv }, ...e.l.slice(1).map(l => ({ ...l, pv: l.pv.slice(0, 2) }))] };
    if (i === tbAt) g.ev[i] = { b: pv[0], l: [{ t: 'c', v: 0, pv: [pv[0]], tb: 1 }], d: 1, tb: 1 };
  }
  return g;
}
// some legal line of n plies from fen (the first legal move each time)
function pvOf(fen, n) { const c = new Chess(fen), out = []; for (let k = 0; k < n; k++) { const ms = c.moves({ verbose: true }); if (!ms.length) break; const m = ms[k % ms.length]; c.move(m); out.push(m.lan); } return out; }
test('the repair picks only the plies whose first line is short (not long ones, tablebase ones, finished ones or lines 2-3)', () => {
  const g = gameWith([3, 18, 31], { tbAt: 25 });
  assert.deepEqual(shortPlies(g), [3, 18, 31], 'short lines 2-3 everywhere do not count; the tablebase entry at 25 neither');
  g.ev[40] = null; assert.deepEqual(shortPlies(g), [3, 18, 31], 'a finished position (null) neither');
  // a one-ply line that mates is long enough: 1.f3 e5 2.g4, and Black's line is Qh4#
  const fool = { color: 'w', san: ['f3', 'e5', 'g4', 'Qh4#'], uci: ['f2f3', 'e7e5', 'g2g4', 'd8h4'] }, ff = fensOf(fool);
  fool.ev = [0, 1, 2].map(i => ({ b: 'x', l: [{ t: 'c', v: 0, pv: pvOf(ff[i], 8) }] })).concat([{ b: 'd8h4', l: [{ t: 'm', v: -1, pv: ['d8h4'] }] }, null]);
  assert.deepEqual(shortPlies(fool), []);
  fool.ev[1] = { b: 'x', l: [{ t: 'c', v: 0, pv: pvOf(ff[1], 3) }] }; assert.deepEqual(shortPlies(fool), [1]);
});
test('the repair extends only those plies, keeps every evaluation and move, re-reads nothing else, and stamps ANAV', async () => {
  const g = gameWith([3, 18, 31]), fens = fensOf(g), before = JSON.parse(JSON.stringify(g.ev)), asked = [];
  const more = async f => { asked.push(f); return { t: 'c', v: 0, pv: pvOf(f, 8) }; };
  const n = await repairGame(g, { more });
  assert.equal(n, 3); assert.equal(g.anav, ANAV); assert.equal(asked.length, 3, 'one search per short ply');
  assert.deepEqual(asked, [3, 18, 31].map(i => pvEnd(fens[i], before[i].l[0].pv).fen));
  for (let i = 0; i < g.ev.length; i++) {
    if (![3, 18, 31].includes(i)) { assert.deepEqual(g.ev[i], before[i], `ply ${i} untouched`); continue; }
    const a = g.ev[i], b = before[i];
    assert.equal(a.b, b.b); assert.equal(a.l[0].v, b.l[0].v); assert.equal(a.l[0].t, b.l[0].t); assert.deepEqual(a.l.slice(1), b.l.slice(1));
    assert.deepEqual(a.l[0].pv.slice(0, 2), b.l[0].pv, 'its moves stay first'); assert.equal(a.l[0].pv.length, KEEP_PV); assert.ok(lineOk(fens[i], a.l[0]));
  }
  assert.deepEqual(shortPlies(g), [], 'nothing left'); assert.equal(await repairGame(g, { more }), 0, 'a second run searches nothing'); assert.equal(asked.length, 3);
});
test('a game with a line no search could lengthen is not stamped: tried again at later starts, 3 times in all, then stamped', async () => {
  const g = gameWith([3, 18]), fens = fensOf(g);
  const more = async f => (f === pvEnd(fens[18], g.ev[18].l[0].pv).fen ? null : { t: 'c', v: 0, pv: pvOf(f, 8) }); // the end of ply 18's line gets no answer
  assert.equal(await repairGame(g, { more }), 1); assert.deepEqual(shortPlies(g), [18]);
  assert.equal(g.anav, undefined); assert.equal(g.anavTry, 1, 'one attempt counted');
  assert.equal(await repairGame(g, { more }), 0); assert.equal(g.anav, undefined); assert.equal(g.anavTry, 2);
  assert.equal(await repairGame(g, { more }), 0); assert.equal(g.anav, ANAV, `stamped after ${REPAIR_TRIES} tries`); assert.equal(g.anavTry, undefined);
  const h = gameWith([3]); h.anavTry = 1; await repairGame(h, { more: async f => ({ t: 'c', v: 0, pv: pvOf(f, 8) }) });
  assert.equal(h.anav, ANAV, 'a later try that repairs everything stamps'); assert.equal(h.anavTry, undefined);
});
test('a repair cut short stamps nothing; a failing engine leaves the game as it was', async () => {
  const g = gameWith([3, 18]); let k = 0;
  assert.equal(await repairGame(g, { more: async f => ({ t: 'c', v: 0, pv: pvOf(f, 8) }), stale: () => k++ > 0 }), -1); assert.equal(g.anav, undefined); assert.equal(g.anavTry, undefined);
  const h = gameWith([3]); await assert.rejects(repairGame(h, { more: async () => { throw new Error('engine gone'); } }), /engine gone/); assert.equal(h.anav, undefined);
  // a ply searched again while the repair waits (the deep check of the game on screen) keeps the newer entry
  const d = gameWith([3, 18]), fresh = { b: 'x', l: [{ t: 'c', v: 77, pv: pvOf(fensOf(d)[18], 8) }], d: 1 };
  const n = await repairGame(d, { more: async f => { if (d.ev[18] !== fresh) d.ev[18] = fresh; return { t: 'c', v: 0, pv: pvOf(f, 8) }; } });
  assert.equal(d.ev[18], fresh); assert.equal(n, 1); assert.equal(d.anav, ANAV);
});

/* ---------- the app's own engine path, on the real lite engine ---------- */
// js/engine.js runs its Worker here as a child process with the app's lite WASM engine (tools/sfnode.mjs).
const store0 = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store0.get(k) ?? null, setItem: (k, v) => store0.set(k, String(v)) };
globalThis.Worker = LiteWorker;
const live = haveLite() && !process.env.CT_NO_ENGINE;
after(() => LiteWorker.killAll());
test('js/engine.js on the lite engine: the fixture positions now give lines of 6+ plies, with and without `full`', { skip: !live && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  try {
    for (const p of FX) {
      const r = await engine.search(p.fen, { nodes: p.nodes, multipv: p.multipv, full: true });
      assert.equal(r.l.length, p.multipv); assert.equal(r.l[0].pv[0], r.b);
      for (const l of r.l) assert.ok(lineOk(p.fen, l), `${p.fen}: ${l.pv.join(' ')}`);
    }
    const plain = await Promise.all(FX.map(p => engine.search(p.fen, { nodes: p.nodes, multipv: p.multipv })));
    const short = plain.flatMap((r, i) => r.l.filter(l => !lineOk(FX[i].fen, l))).length;
    assert.ok(short <= 1, `without full, at most one short exact line in ${FX.length} searches: ${short}`);
  } finally { engine.cancelAll(); }
});
test('analyseQuick on the lite engine: every line 6+ plies, his and his opponent\'s positions at the same budget, stamped ANAV', { skip: !live && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const src = seed.find(x => x.san.length > 40);
  const g = { id: 't', color: src.color, san: src.san.slice(20, 36), uci: src.uci.slice(20, 36), startFen: fensOf(src)[20], ev: [] };
  const opts = [];
  const ok = await analyseQuick(g, { search: (f, o) => { opts.push(o); return engine.search(f, o); }, budget: engine.budget });
  assert.ok(ok); assert.equal(g.anav, ANAV);
  const fens = fensOf(g);
  for (let i = 0; i < g.ev.length; i++) { const e = g.ev[i]; if (!e) continue; for (const l of e.l) assert.ok(lineOk(fens[i], l), `ply ${i}: ${l.pv.join(' ')}`); }
  const main = opts.filter(o => o.full), nodes = new Set(main.map(o => o.nodes));
  assert.equal(nodes.size, 1, 'one budget for both sides'); assert.deepEqual([...new Set(main.map(o => o.multipv))].sort(), [1, 3]);
  assert.equal(shortPlies(g).length, 0);
});
