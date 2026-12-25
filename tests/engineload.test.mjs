// An engine that starts badly (js/engine.js start): the full engine is noted as too much for a device only when it had loaded and then
// crashed or hung, never for a download that failed; and a screen that waits long for an engine is told so (onSlow). The workers are fakes.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map([['engineKind', 'full'], ['enps2:lite', '500000']]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };

let full = null; // what a full engine does once it is made
class Fake {
  constructor(file) {
    this.lite = /lite/.test(file);
    if (!this.lite) queueMicrotask(() => full(this));
  }
  say(l) { queueMicrotask(() => this.onmessage({ data: l })); }
  answers() { this.ok = true; this.say('uciok'); this.say('readyok'); }
  crash() { this.onerror({ message: '' }); }
  postMessage(c) {
    if (!this.lite && !this.ok) return;
    if (c === 'uci') this.say('uciok');
    if (c === 'isready') this.say('readyok');
  }
  terminate() {}
}
globalThis.Worker = Fake;
const engine = await import('../js/engine.js');

// the full engine does `how`; the small one then serves. -> was the full one noted as failed?
async function startWith(how) {
  engine.restart(); engine.choose('full');
  full = how;
  await engine.start();
  assert.equal(engine.kind(), 'lite', 'the small engine serves meanwhile');
  return engine.fullFailed();
}

test('a download that fails does not mark the full engine as failed', async () => {
  assert.equal(await startWith(w => w.crash()), false, 'its script did not arrive');
  assert.equal(await startWith(w => { w.say('info string download 2/4'); setTimeout(() => w.crash(), 0); }), false, 'the network dropped half way');
});

test('a full engine that loaded and then crashed is marked as failed', async () => {
  assert.equal(await startWith(w => { w.say('info string download 4/4'); setTimeout(() => w.crash(), 0); }), true, 'it had all its files');
  assert.equal(await startWith(w => { w.say('uciok'); setTimeout(() => w.crash(), 0); }), true, 'it had answered');
});

test('a screen that waits long for the engine is told, background work is not', async () => {
  const said = [];
  engine.restart(); engine.choose('full');
  engine.cancelAll(); // (the screens of the tests above are left)
  engine.onSlow(on => said.push(on));
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  const tick = async ms => { for (let t = 0; t < ms; t += 500) { mock.timers.tick(500); await Promise.resolve(); } };
  let made = null; full = w => { made = w; };
  const p = engine.start({ background: true });
  await tick(20000);
  assert.deepEqual(said, [], 'nobody waits');
  engine.start(); // now a screen does
  await tick(1000);
  assert.deepEqual(said, [true]);
  engine.cancelAll(); // the screen is left
  await tick(500);
  assert.deepEqual(said, [true, false]);
  engine.start();
  await tick(500);
  made.answers(); made.postMessage('uci');
  for (let i = 0; i < 20; i++) await Promise.resolve();
  await p;
  assert.deepEqual(said, [true, false, true, false], 'gone once it is up');
  mock.timers.reset();
});
