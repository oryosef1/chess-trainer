// The player is not left waiting without a sign (js/engine.js): a small engine answers what is only shown while the full one starts
// (standIn), and an engine gone silent is replaced once and the search repeated. The workers are fakes, the clock is the test's.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const doc = { hidden: false, addEventListener() {} };
globalThis.document = doc;

const FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const info = (cp, move) => `info depth 16 seldepth 20 multipv 1 score cp ${cp} nodes 1000 nps 1000 pv ${move} e7e5`;

let workers = [], plan = null; // plan(w): what the next workers do
class Fake {
  constructor(file) {
    this.lite = /lite/.test(file); this.got = []; this.dead = false;
    this.ready = true; // answers uci and isready
    this.onGo = w => { w.say(info(w.lite ? 10 : 50, w.lite ? 'd2d4' : 'e2e4')); w.say('bestmove ' + (w.lite ? 'd2d4' : 'e2e4')); };
    this.onStop = () => {};
    workers.push(this); plan?.(this);
  }
  say(l) { queueMicrotask(() => { if (!this.dead) this.onmessage({ data: l }); }); }
  up() { this.ready = true; this.say('uciok'); this.say('readyok'); }
  postMessage(c) {
    this.got.push(c);
    if (!this.ready) return;
    if (c === 'uci') this.say('uciok');
    else if (c === 'isready') this.say('readyok');
    else if (c.startsWith('go')) this.onGo(this);
    else if (c === 'stop') this.onStop(this);
  }
  terminate() { this.dead = true; }
}
globalThis.Worker = Fake;

const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
const tick = async ms => { await flush(); for (let t = 0; t < ms; t += 500) { mock.timers.tick(500); await flush(); } };
let n = 0;
// a fresh page: the engine he has is `kind`, its speed already measured
async function page(kind = 'full') {
  store.clear();
  for (const [k, v] of Object.entries({ engineMarks: '2', engineKind: kind, 'enps2:lite': '500000', 'enps2:full': '200000' })) store.set(k, v);
  workers = []; plan = null; doc.hidden = false;
  mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  return import('../js/engine.js?w=' + n++);
}
const full = () => workers.filter(w => !w.lite), lite = () => workers.filter(w => w.lite);
const slowFull = () => { plan = w => { if (!w.lite) w.ready = false; }; };
const watch = p => { const s = { state: 'pending' }; p.then(v => { s.state = 'ok'; s.v = v; }, e => { s.state = 'failed'; s.e = e; }); return s; };

test('full engine slow to start: the small one shows, the search waits for the full one, then the small one ends', async () => {
  const E = await page(); slowFull();
  const real = watch(E.search(FEN, { multipv: 3 })), other = watch(E.search(FEN, { nodes: 90000 }));
  const early = watch(E.standIn(FEN));
  await tick(500);
  assert.equal(lite().length, 0, 'not before a second');
  await tick(1000);
  assert.equal(early.v.l[0].v, 10, 'the small engine answered');
  assert.equal(early.v.l[0].pv[0], 'd2d4');
  assert.deepEqual([real.state, other.state], ['pending', 'pending'], 'no search answers with it');
  assert.ok(lite()[0].dead, 'the small worker is gone once it has answered');
  full()[0].ready = true; full()[0].say('uciok'); await tick(500);
  assert.deepEqual([real.v.l[0].v, other.v.l[0].v], [50, 50], 'both from the full engine');
  assert.equal(await E.standIn(FEN), null, 'nothing to stand in for now');
  assert.equal(full().length, 1); assert.equal(lite().length, 1);
});

test('the full engine comes up while the small one still searches: the small one ends at once', async () => {
  const E = await page(); plan = w => { if (w.lite) w.onGo = () => {}; else w.ready = false; };
  watch(E.search(FEN));
  const early = watch(E.standIn(FEN));
  await tick(1500);
  assert.equal(early.state, 'pending');
  full()[0].ready = true; full()[0].say('uciok'); await tick(500);
  assert.equal(early.v, null); assert.ok(lite()[0].dead);
});

test('a full engine up within a second: no small engine at all', async () => {
  const E = await page();
  const real = watch(E.search(FEN));
  const early = watch(E.standIn(FEN));
  await tick(2000);
  assert.equal(early.v, null); assert.equal(real.v.l[0].v, 50); assert.equal(lite().length, 0);
});

test('a device on the small engine never makes a second one', async () => {
  const E = await page('lite'); plan = w => { w.ready = false; };
  watch(E.search(FEN));
  assert.equal(await E.standIn(FEN), null);
  await tick(3000);
  assert.equal(workers.length, 1);
});

test('cancelled while the full engine starts: the small engine ends and nothing is shown', async () => {
  for (const cancel of [(E, o) => E.cancelOwner(o), E => E.cancelAll(), E => E.restart()]) {
    const E = await page(); plan = w => { if (w.lite) w.onGo = () => {}; else w.ready = false; };
    const owner = {}, real = watch(E.search(FEN, { owner }));
    const early = watch(E.standIn(FEN, { owner }));
    await tick(1500);
    cancel(E, owner); await flush();
    assert.equal(early.v, null); assert.ok(lite()[0].dead);
    assert.ok(real.state !== 'ok' || !real.v.l.length, 'no lines for a screen that is gone');
  }
  const E = await page(); plan = w => { if (!w.lite) w.ready = false; };
  watch(E.search(FEN));
  const a = watch(E.standIn(FEN)), b = watch(E.standIn(FEN));
  await tick(1500);
  assert.equal(a.v, null, 'a newer position replaces the older'); assert.equal(b.v.l[0].v, 10); assert.equal(lite().length, 1);
});

test('a silent engine is replaced once and the search repeated', async () => {
  const E = await page(); plan = w => { if (full().length === 1) { w.onGo = () => { w.ready = false; }; } };
  const real = watch(E.search(FEN));
  await tick(5000);
  assert.ok(full()[0].got.includes('isready') && !full()[0].dead, 'asked after 3 s of nothing');
  await tick(3000);
  assert.ok(full()[0].dead, 'gone after 7 s');
  assert.equal(real.v.l[0].v, 50, 'the fresh one answered'); assert.equal(full().length, 2);
});

test('silent twice: the screen is told, and the next search starts fresh', async () => {
  const E = await page(); plan = w => { if (full().length < 3) w.onGo = () => { w.ready = false; }; };
  const real = watch(E.search(FEN));
  await tick(16000);
  assert.equal(real.state, 'failed'); assert.match(real.e.message, /stopped answering/);
  assert.equal(full().length, 2, 'once more, not for ever');
  const next = watch(E.search(FEN));
  await tick(500);
  assert.equal(next.v.l[0].v, 50);
});

test('an engine that answers isready but does not search is silent too', async () => {
  const E = await page(); plan = w => { if (full().length === 1) w.onGo = () => {}; };
  const real = watch(E.search(FEN));
  await tick(19500);
  assert.ok(!full()[0].got.includes('stop') && !full()[0].dead);
  await tick(6000);
  assert.ok(full()[0].got.includes('stop') && full()[0].dead);
  assert.equal(real.v.l[0].v, 50);
});

test('a slow engine is not a silent one, however long the search takes', async () => {
  const E = await page(); plan = w => { w.onGo = () => {}; };
  const real = watch(E.search(FEN, { nodes: 30000000 }));
  for (let i = 0; i < 8; i++) { full()[0].say(info(20, 'g1f3')); await tick(5000); }
  assert.ok(!full()[0].dead); assert.equal(full().length, 1); assert.ok(!full()[0].got.includes('stop'));
  full()[0].say('bestmove g1f3'); await flush();
  assert.equal(real.v.l[0].pv[0], 'g1f3');
  // no line for a long while, but asked to stop it gives its move: it was searching
  const quiet = await page(); plan = w => { w.onGo = () => {}; w.onStop = () => { w.say(info(30, 'c2c4')); w.say('bestmove c2c4'); }; };
  const r = watch(quiet.search(FEN));
  await tick(21000);
  assert.equal(r.v.l[0].v, 30); assert.equal(full().length, 1); assert.ok(!full()[0].dead);
});

test('a hidden page is not judged', async () => {
  const E = await page(); plan = w => { w.onGo = () => { w.ready = false; }; };
  const real = watch(E.search(FEN));
  doc.hidden = true; await tick(30000);
  assert.equal(real.state, 'pending'); assert.equal(full().length, 1); assert.ok(!full()[0].dead);
});

test('the fresh engine is the small one: the search is not repeated with another engine', async () => {
  const E = await page(); plan = w => { if (w.lite) return; if (full().length === 1) w.onGo = () => { w.ready = false; }; else { w.ready = false; queueMicrotask(() => w.onerror({ message: '' })); } };
  const real = watch(E.search(FEN));
  await tick(9000);
  assert.equal(real.state, 'failed'); assert.equal(E.kind(), 'lite');
  assert.ok(!lite()[0].got.some(c => c.startsWith('go')), 'the small engine searched nothing for it');
});

test('a search whose screen is gone is not repeated', async () => {
  const E = await page(); plan = w => { if (full().length === 1) w.onGo = () => { w.ready = false; }; };
  const owner = {}, real = watch(E.search(FEN, { owner }));
  await tick(1000);
  E.cancelOwner(owner);
  await tick(9000);
  assert.deepEqual(real.v, { b: null, l: [] });
  assert.equal(full().length, 1, 'the silent one is gone, a new one comes with the next search'); assert.ok(full()[0].dead);
});
