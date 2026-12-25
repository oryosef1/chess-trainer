// js/engine.js search({ full }) on a scripted worker: a first line that is only a bound is searched again until exact, and a failing
// extension search (the worker dies) leaves the search's own answer instead of failing it. (The real engine: tests/pv.test.mjs.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';

// each `go` on a position takes the next step of its plan: the info lines and bestmove to answer, or 'crash' (the worker dies)
const plan = {};
class Scripted {
  postMessage(c) {
    const say = ls => setTimeout(() => { for (const l of ls) this.onmessage && this.onmessage({ data: l }); }, 1);
    if (c === 'uci') say(['uciok']);
    else if (c === 'isready') say(['readyok']);
    else if (c.startsWith('position fen ')) this.fen = c.slice(13);
    else if (c.startsWith('go nodes')) {
      const step = plan[this.fen] && plan[this.fen].length ? plan[this.fen].shift() : ['info depth 10 multipv 1 score cp 10 pv e2e4', 'bestmove e2e4'];
      if (step === 'crash') setTimeout(() => this.onerror && this.onerror({ message: 'the worker died', preventDefault() {} }), 1);
      else say(step);
    }
  }
  terminate() {}
}
globalThis.Worker = Scripted;
const store0 = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store0.get(k) ?? null, setItem: (k, v) => store0.set(k, String(v)) };
const engine = await import('../js/engine.js');
const after = (fen, ...uci) => { const c = new Chess(fen); for (const u of uci) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); return c.fen(); };
const START = new Chess().fen();
const LONG = 'd2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7';

test('full: a first line that is only a bound is searched again, and the exact answer is kept', async () => {
  const fen = after(START, 'g1f3', 'g8f6');
  const bound = ['info depth 12 multipv 1 score cp 300 lowerbound pv d2d4', 'bestmove d2d4'];
  plan[fen] = [bound];
  const plain = await engine.search(fen, { nodes: 1000 });
  assert.deepEqual(plain.l, [{ t: 'c', v: 300, pv: ['d2d4'], dp: 12, bnd: 'lower' }], 'without full: flagged, as the engine said it');
  plan[fen] = [bound, ['info depth 13 multipv 1 score cp 280 pv ' + LONG, 'bestmove d2d4']];
  const r = await engine.search(fen, { nodes: 1000, full: true });
  assert.deepEqual(r.l, [{ t: 'c', v: 280, pv: LONG.split(' '), dp: 13 }]); assert.equal(plan[fen].length, 0, 'searched twice');
});
test('full: when the extension search fails (the worker dies), the search answers with its own lines', async () => {
  const fen = after(START, 'b1c3', 'b8c6');
  plan[fen] = [['info depth 10 multipv 1 score cp 20 pv e2e4 e7e5', 'bestmove e2e4']];
  plan[after(fen, 'e2e4', 'e7e5')] = ['crash'];
  const r = await engine.search(fen, { nodes: 1000, full: true, bg: true });
  assert.deepEqual(r, { b: 'e2e4', l: [{ t: 'c', v: 20, pv: ['e2e4', 'e7e5'], dp: 10 }] });
  // the engine starts again for the next search
  const again = await engine.search(START, { nodes: 1000 }); assert.equal(again.b, 'e2e4');
});
test('full: when the search again fails, the first answer stays (flagged) and is still lengthened', async () => {
  const fen = after(START, 'c2c4', 'c7c5');
  plan[fen] = [['info depth 12 multipv 1 score cp 50 upperbound pv e2e4 e7e5', 'bestmove e2e4'], 'crash'];
  plan[after(fen, 'e2e4', 'e7e5')] = [['info depth 11 multipv 1 score cp 40 pv g1f3 b8c6 f1b5 a7a6 b5a4 g8f6', 'bestmove g1f3']];
  const r = await engine.search(fen, { nodes: 1000, full: true });
  assert.deepEqual(r.l, [{ t: 'c', v: 50, pv: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5a4', 'g8f6'], dp: 12, bnd: 'upper' }]);
});

test('promote: a queued background search goes to the screen queue and is kept when the screen changes', async () => {
  const fen = after(START, 'c2c4', 'e7e5');
  engine.hold();   // (background searches wait)
  const p = engine.search(fen, { nodes: 1000, bg: true, owner: 'ahead' });
  engine.promote('ahead'); engine.cancelAll();
  const r = await p; engine.release();
  assert.equal(r.b, 'e2e4');
});
