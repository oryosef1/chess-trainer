// A phone that dies while the engine starts gets the safe engine next time (js/engine.js bootMark); a page that was only left, closed or
// reloaded meanwhile does not. The page and the worker are fakes; the worker never answers, so the start stays open.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map(), on = {};
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.document = { hidden: false, addEventListener: (k, f) => { (on[k] ||= []).push(f); } };
globalThis.addEventListener = (k, f) => { (on[k] ||= []).push(f); };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'iPhone Mobile' }, configurable: true });
globalThis.Worker = class { postMessage() {} terminate() {} };
const fire = k => { for (const f of on[k] || []) f(); };
const hide = h => { document.hidden = h; fire('visibilitychange'); };
let n = 0;
const open = async () => { for (const k in on) delete on[k]; document.hidden = false; return import('../js/engine.js?p=' + n++); }; // a fresh page over the same storage
const FULL = { engineMarks: '2', engineKind: 'full' };
const begin = async seed => { store.clear(); for (const k in seed) store.set(k, seed[k]); const e = await open(); e.start().catch(() => {}); return e; };

test('a page that dies while the engine starts: the next start is the safe one', async () => {
  await begin(FULL);
  assert.match(store.get('engineBooting'), /^full/);
  const e = await open();
  assert.equal(e.fullFailed(), true); assert.equal(e.crashed(), true);
});
test('a page left, closed or reloaded while the engine starts has not crashed', async () => {
  for (const leave of [() => hide(true), () => fire('pagehide')]) {
    await begin(FULL); leave();
    const e = await open();
    assert.equal(e.fullFailed(), false); assert.equal(e.crashed(), false);
  }
});
test('back on the page with the engine still starting, a crash counts again', async () => {
  await begin(FULL); hide(true); hide(false);
  assert.equal((await open()).crashed(), true);
});
test('a start made while the page is hidden is noted once it is seen', async () => {
  store.clear(); for (const k in FULL) store.set(k, FULL[k]);
  const e = await open(); document.hidden = true; e.start().catch(() => {});
  assert.equal(store.get('engineBooting'), '');
  hide(false); assert.match(store.get('engineBooting'), /^full/);
});
test('marks from before this rule are forgiven once', async () => {
  store.clear(); store.set('engineFail:full', '1'); store.set('engineNoMT', '1'); store.set('engineCrash', 'x');
  let e = await open(); assert.equal(e.fullFailed(), false); assert.equal(e.crashed(), false); assert.equal(store.get('engineNoMT'), '');
  store.set('engineFail:full', '2'); e = await open(); assert.equal(e.fullFailed(), true, 'a new one stays');
});
setTimeout(() => process.exit(), 3000).unref();
