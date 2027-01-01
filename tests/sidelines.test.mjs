// Side lines tried on a board: the tree (js/linetree.js), the lines kept on the device (js/linekeep.js) in the game review (js/rvlines.js) and on a
// shared game's page, and that page's engine (js/pageengine.js). docs/specs/2027-01-01-shared-analysis.md, "Trying moves".
// What is read from storage is never trusted: whatever is there, no call throws and no illegal move comes back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { tryMove, removeVar, legal } from '../js/linetree.js';
import { loadLines, saveLines, REVIEW, SHARED } from '../js/linekeep.js';
import { pageEngine, FILE, SHOW_DEPTH } from '../js/pageengine.js';
import { pack, read } from '../js/gamelink.js';
import { gameAna } from '../js/shareana.js';
import { fensOf } from '../js/core.js';

const positions = (ucis, fen) => { const c = fen ? new Chess(fen) : new Chess(), out = [c.fen()]; for (const u of ucis) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); out.push(c.fen()); } return out; };
const GAME = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'], FENS = positions(GAME);
const memory = (init = {}) => { const m = new Map(Object.entries(init)); return { map: m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); } }; };
const words = v => v.moves.map(m => m.uci).join(' ');
const line = (at, text) => { let f = FENS[at]; return { at, moves: text.split(' ').map(u => { const m = legal(f, u); assert.ok(m, u); f = m.fen; return m; }) }; };

/* ---------- the tree ---------- */
// a reader on the page: where the board is, and what a move does
function board(sent = [], max) {
  const rec = { vars: [], seq: 0 };
  let at = 0, prefix = [];
  const fen = () => positions(prefix, FENS[at]).at(-1);
  return { rec, go: (a, p = []) => { at = a; prefix = p; }, move: uci => tryMove({ rec, sent, gameUci: GAME, gameFens: FENS, at, prefix, fen: fen(), uci, max }) };
}

test('the game\'s own move steps on; another move opens a line; it goes on; another move inside it makes another line', () => {
  const B = board();
  assert.deepEqual(B.move('e2e4'), { kind: 'game', at: 1 });
  B.go(2); let r = B.move('d2d4'); assert.equal(r.kind, 'own'); assert.equal(r.added, true); assert.equal(r.k, 1); assert.equal(r.v.at, 2);
  B.go(2, ['d2d4']); r = B.move('e5d4'); assert.equal(r.k, 2); assert.equal(words(r.v), 'd2d4 e5d4'); assert.equal(B.rec.vars.length, 1);
  B.go(2, ['d2d4']); r = B.move('d7d6'); assert.equal(words(r.v), 'd2d4 d7d6'); assert.equal(B.rec.vars.length, 2);
  B.go(2); r = B.move('d2d4'); assert.equal(r.added, false); assert.equal(r.k, 1); assert.equal(B.rec.vars.length, 2);
  B.go(2, ['d2d4']); r = B.move('e5d4'); assert.equal(r.added, false); assert.equal(words(r.v), 'd2d4 e5d4');
  assert.equal(B.move('a1a8'), null);
  assert.ok(removeVar(B.rec, r.v.id)); assert.equal(B.rec.vars.length, 1);
});

test('a sent line is walked into and never changed; a move off it is the reader\'s own line with the moves before it', () => {
  const sent = [{ at: 2, moves: [{ uci: 'd2d4' }, { uci: 'e5d4' }] }], B = board(sent), was = JSON.stringify(sent);
  B.go(2); assert.deepEqual(B.move('d2d4'), { kind: 'sent', j: 0, k: 1 });
  B.go(2, ['d2d4']); assert.deepEqual(B.move('e5d4'), { kind: 'sent', j: 0, k: 2 });
  B.go(2, ['d2d4']); let r = B.move('d7d6'); assert.equal(words(r.v), 'd2d4 d7d6');
  B.go(2, ['d2d4', 'e5d4']); r = B.move('g1f3'); assert.equal(words(r.v), 'd2d4 e5d4 g1f3'); // (a sent line is not made longer)
  assert.equal(JSON.stringify(sent), was);
});

test('a shown line that runs as the game did leaves the game where it differs', () => {
  const B = board();
  B.go(2, ['g1f3', 'b8c6']); const r = B.move('f1b5'); // the game's 2 moves, then another one
  assert.equal(r.v.at, 4); assert.equal(words(r.v), 'f1b5');
  B.go(2, ['g1f3', 'b8c6']); assert.deepEqual(B.move('f1c4'), { kind: 'game', at: 5 });
});

test('no more than `max` lines of the reader\'s own: the oldest goes; a promotion keeps its piece', () => {
  const B = board([], 3);
  for (const u of ['a2a3', 'a2a4', 'b2b3', 'b2b4']) { B.go(2); B.move(u); }
  assert.deepEqual(B.rec.vars.map(words), ['a2a4', 'b2b3', 'b2b4']);
  const fen = '7k/P7/8/8/8/8/8/K7 w - - 0 1', rec = { vars: [], seq: 0 };
  const r = tryMove({ rec, gameUci: ['a1b2'], gameFens: positions(['a1b2'], fen), at: 0, fen, uci: 'a7a8n' });
  assert.equal(words(r.v), 'a7a8n'); assert.match(r.v.moves[0].san, /=N/);
  const st = memory(); saveLines(SHARED, 'p', rec.vars, st);
  assert.equal(loadLines(SHARED, 'p', [fen], st)[0].moves[0].uci, 'a7a8n');
});

/* ---------- kept on the device ---------- */
test('lines come back as they were kept; removing the last one removes the entry', () => {
  const st = memory(), vars = [line(2, 'd2d4 e5d4 g1f3'), line(6, 'c2c3 g8f6')];
  saveLines(REVIEW, 'game-1', vars, st);
  assert.deepEqual(loadLines(REVIEW, 'game-1', FENS, st), vars);
  assert.equal(st.map.get(REVIEW.key).includes('fen'), false); // (the moves only)
  assert.deepEqual(loadLines(REVIEW, 'game-2', FENS, st), []);
  assert.deepEqual(loadLines(SHARED, 'game-1', FENS, st), []); // (the page's lines are a store of their own)
  saveLines(REVIEW, 'game-1', [], st); assert.equal(st.map.size, 0);
});

test('at most 12 lines a game, 60 moves a line, and the 100 games touched last', () => {
  const st = memory(), many = ['a2a3', 'a2a4', 'b2b3', 'b2b4', 'c2c3', 'c2c4', 'd2d3', 'd2d4', 'h2h3', 'h2h4', 'g2g3', 'g2g4', 'b1c3', 'b1a3'].map(u => line(2, u));
  saveLines(REVIEW, 'g', many, st);
  assert.deepEqual(loadLines(REVIEW, 'g', FENS, st).map(words), many.slice(2).map(words));
  const long = line(0, Array.from({ length: 30 }, () => 'g1f3 g8f6 f3g1 f6g8').join(' '));
  saveLines(REVIEW, 'long', [long], st); assert.equal(loadLines(REVIEW, 'long', FENS, st)[0].moves.length, 60);
  for (let i = 0; i < 130; i++) saveLines(REVIEW, 'n' + i, [line(0, 'd2d4')], st);
  assert.equal(JSON.parse(st.map.get(REVIEW.key)).length, 100);
  assert.equal(loadLines(REVIEW, 'n29', FENS, st).length, 0); assert.equal(loadLines(REVIEW, 'n30', FENS, st).length, 1);
  saveLines(REVIEW, 'n30', [line(0, 'd2d4')], st); saveLines(REVIEW, 'one more', [line(0, 'd2d4')], st);
  assert.equal(loadLines(REVIEW, 'n30', FENS, st).length, 1); assert.equal(loadLines(REVIEW, 'n31', FENS, st).length, 0); // (the one touched again stayed)
});

test('whatever is in the storage, nothing throws and no illegal move comes back', () => {
  const st = memory(), good = JSON.stringify([['g', [[2, 'd2d4 e5d4'], [6, 'c2c3']]], ['h', [[0, 'd2d4']]]]);
  const bits = ['', '0', 'null', '{}', '[]', '[[]]', '"x"', '[null,1,"g"]', '[["g"]]', '[["g",5]]', '[["g",[5,null,"x",{},[]]]]', '[["g",[[-1,"d2d4"],[99,"d2d4"],[1.5,"d2d4"],["2","d2d4"],[2,7],[2,""],[2,"d2d5"],[2,"zz"],[2,"d2d4 d2d4"],[2,"d2d4q"],[2,"__proto__"]]]]]', '[["g",[[0,"' + 'a'.repeat(5000) + '"]]]]', '{"length":1e9}', '[' + '['.repeat(20000)];
  for (let n = 0; n < 4000; n++) {
    let s = good;
    for (let k = 0; k <= n % 5; k++) { const i = (n * 7919 + k * 104729) % s.length, c = '[]{}",0123456789abcdefgh qrnx-.\\'[(n * 31 + k * 17) % 31]; s = n % 3 === 0 ? s.slice(0, i) + s.slice(i + 1) : n % 3 === 1 ? s.slice(0, i) + c + s.slice(i) : s.slice(0, i) + c + s.slice(i + 1); }
    bits.push(s);
  }
  let came = 0;
  for (const text of bits) {
    st.map.set(REVIEW.key, text);
    for (const id of ['g', 'h', '__proto__', 'constructor']) {
      const got = loadLines(REVIEW, id, FENS, st); came += got.length;
      for (const v of got) { const c = new Chess(FENS[v.at]); for (const m of v.moves) assert.equal(c.move({ from: m.uci.slice(0, 2), to: m.uci.slice(2, 4), promotion: m.uci[4] }).san, m.san, text.slice(0, 80)); }
    }
    saveLines(REVIEW, 'g', [line(2, 'd2d4')], st); assert.equal(loadLines(REVIEW, 'g', FENS, st).length, 1, text.slice(0, 80));
  }
  assert.ok(came > 100, `the fuzz reached real lines ${came} times`);
});

test('every storage error is harmless: no storage, one that throws, a full one', () => {
  const boom = () => { throw new Error('denied'); };
  for (const st of [null, { getItem: boom, setItem: boom, removeItem: boom }, { getItem: () => null, setItem: boom, removeItem: boom }]) {
    assert.deepEqual(loadLines(REVIEW, 'g', FENS, st), []);
    saveLines(REVIEW, 'g', [line(0, 'd2d4')], st); saveLines(REVIEW, 'g', [], st);
  }
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { get: boom, configurable: true }); // (a browser with storage off throws on the name)
  try { assert.deepEqual(loadLines(REVIEW, 'g', FENS), []); saveLines(REVIEW, 'g', [line(0, 'd2d4')]); }
  finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
  // a storage with room for less: the oldest entries go, the newest is kept
  const st = memory(), room = 900, set = st.setItem; st.setItem = (k, v) => { if (v.length > room) throw new Error('quota'); set(k, v); };
  for (let i = 0; i < 60; i++) saveLines(REVIEW, 'g' + i, [line(0, 'd2d4 d7d5 c2c4')], st);
  assert.equal(loadLines(REVIEW, 'g59', FENS, st).length, 1);
});

/* ---------- the game review ---------- */
test('a line tried in the review is there after a reload, goes into the shared link, and is gone once removed', async () => {
  const st = memory(), had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: st, configurable: true });
  try {
    const g = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')).find(x => x.san.length > 20 && x.ev && !x.startFen), fens = fensOf(g);
    // (a new copy of the module is a page loaded again: its lines of the session are gone)
    const page = async n => { const RVL = await import(`../js/rvlines.js?page=${n}`); return RVL.make({ id: g.id, g, fens, LB: () => [], alive: () => false, change() {}, cancel() {} }); };
    const a = await page(1); assert.equal(a.count(), 0);
    const u = new Chess(fens[4]).moves({ verbose: true }).map(m => m.lan).find(x => x !== g.uci[4]);
    assert.equal(a.play(4, u).kind, 'new');
    const reply = new Chess(a.fen()).moves({ verbose: true })[0].lan; assert.equal(a.play(4, reply).kind, 'ext');
    const b = await page(2); assert.equal(b.count(), 1); assert.deepEqual(b.rec.vars[0].moves.map(m => m.uci), [u, reply]); assert.equal(b.rec.vars[0].at, 4);
    const shared = gameAna(g, { vars: b.rec.vars }), o = read(pack({ white: 'A', black: 'B', san: g.san, labels: shared.labels, ana: shared.ana }));
    assert.deepEqual(o.ana.vars.map(v => [v.at, v.moves.map(m => m.uci)]), [[4, [u, reply]]]);
    assert.equal(b.jump(b.rec.vars[0].id, 1), true); b.remove(b.rec.vars[0].id);
    assert.equal((await page(3)).count(), 0); assert.equal(st.map.size, 0);
  } finally { if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage; }
});

/* ---------- the shared page's engine ---------- */
function fake({ head = true, wait, quick } = {}) {
  const made = [], states = [];
  class Worker {
    constructor(file) { this.file = file; this.sent = []; this.dead = false; made.push(this); }
    postMessage(c) { this.sent.push(c); if (c === 'uci') queueMicrotask(() => this.say('uciok')); if (c === 'isready') queueMicrotask(() => this.say('readyok')); }
    say(l) { if (!this.dead && this.onmessage) this.onmessage({ data: l }); }
    terminate() { this.dead = true; }
  }
  const E = pageEngine({ Worker, fetch: async () => { if (head === 'throws') throw new Error('offline'); return { ok: head }; }, change: () => states.push(E.state()), wait, quick });
  return { E, made, states };
}
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms));
const pos = (moves) => ({ fen: FENS[0], moves, at: positions(moves).at(-1) });

test('no worker until a position is asked for; one search at a time; the lines in White\'s view; a finished one is kept', async () => {
  const { E, made, states } = fake();
  assert.equal(made.length, 0); assert.equal(E.state(), 'off'); E.stop(); assert.equal(made.length, 0);
  const got = [], other = [];
  E.analyse(pos(['d2d4']), r => got.push(r)); await tick();
  const w = made[0]; assert.equal(w.file, FILE); assert.deepEqual(states, ['loading', 'ready']);
  assert.ok(w.sent.includes(`position fen ${FENS[0]} moves d2d4`)); assert.ok(w.sent.some(c => /^go depth \d+ movetime \d+$/.test(c)));
  w.say(`info depth ${SHOW_DEPTH - 1} multipv 1 score cp 10 nodes 1 pv d7d5`); assert.equal(got.length, 0);
  w.say(`info depth ${SHOW_DEPTH} multipv 1 score cp 25 lowerbound nodes 1 pv d7d5`); assert.equal(got.length, 0);
  w.say(`info depth ${SHOW_DEPTH} multipv 1 score cp 30 nodes 1 pv d7d5 c2c4`); assert.equal(got.at(-1).line.v, -30); // (Black to move)
  // another position while it runs: the search is stopped, its late lines are not told, then the new one is sent
  E.analyse(pos(['e2e4']), r => other.push(r));
  assert.equal(w.sent.at(-1), 'stop'); w.say(`info depth 20 multipv 1 score cp 99 pv g8f6`); w.say('bestmove d7d5');
  assert.equal(got.length, 1); assert.equal(w.sent.filter(c => c.startsWith('position')).length, 2);
  w.say(`info depth 12 multipv 1 score mate 3 pv e7e5`); w.say('bestmove e7e5'); assert.deepEqual(other.at(-1).line.t, 'm'); assert.equal(E.busy(), false);
  // asked again: told at once, no new search
  const n = w.sent.length; let again = null; E.analyse(pos(['e2e4']), r => { again = r; }); assert.equal(again.line.t, 'm'); assert.equal(w.sent.length, n);
  assert.equal(made.length, 1);
});

test('stop ends the search; one that cannot load says so, and a move later tries again', async () => {
  const { E, made } = fake();
  E.analyse(pos(['d2d4']), () => assert.fail('told after stop')); await tick(); E.stop(); assert.equal(made[0].sent.at(-1), 'stop'); made[0].say('bestmove d7d5');
  made[0].onerror({ preventDefault() {} }); assert.equal(E.state(), 'failed'); assert.ok(made[0].dead);
  E.analyse(pos(['c2c4']), () => {}); assert.equal(made.length, 1, 'no new try on a step');
  E.retry(); E.analyse(pos(['c2c4']), () => {}); await tick(); assert.equal(made.length, 2); assert.equal(E.state(), 'ready');
});

test('a worker that never answers is given up; sooner when its file does not answer', async () => {
  for (const [head, wait, quick] of [[true, 30, 5000], [false, 5000, 30], ['throws', 5000, 30]]) {
    const { E, made } = fake({ head, wait, quick });
    E.analyse(pos(['d2d4']), () => {}); made[0].postMessage = () => {}; made[0].say = () => {}; // (the wasm never arrived: the worker is silent)
    await tick(120); assert.equal(E.state(), 'failed', String(head)); assert.ok(made[0].dead);
  }
});

/* ---------- the page stays light ---------- */
test('the shared page loads neither the app, its engine, its coach nor the database', () => {
  const seen = new Set();
  const walk = url => { if (seen.has(url.href)) return; seen.add(url.href); for (const m of readFileSync(url, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s+'([^']+)'/gm)) walk(new URL(m[1], url)); };
  walk(new URL('../js/gamepage.js', import.meta.url));
  const names = [...seen].map(h => h.split('/').slice(-1)[0]);
  assert.ok(names.includes('linetree.js') && names.includes('pageengine.js') && names.includes('linekeep.js'));
  assert.deepEqual(names.filter(n => /^(app|engine|fb|store|rvlines|anacoach|explain)\.js$|firebase/.test(n)), []);
  assert.doesNotMatch(readFileSync(new URL('../js/gamepage.js', import.meta.url), 'utf8'), /import\(/);
});
