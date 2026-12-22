// The guard on Auth's first lookup (js/startfetch.js): only that request, only at a start of a device that signed in before.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guardFirstLookup, LOOKUP_MS } from '../js/startfetch.js';

const win = (store, fetch) => ({ localStorage: { getItem: k => store[k] ?? null }, fetch });
const hang = () => new Promise(() => {});
test('a lookup that hangs fails like a network error after 1.2 s; other requests pass straight through', async () => {
  const w = win({ ctUid: 'u1' }, u => (/lookup/.test(String(u)) ? hang() : Promise.resolve('ok')));
  guardFirstLookup({ ms: 30, win: w });
  const t0 = Date.now();
  await assert.rejects(w.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=k', { method: 'POST' }), e => e instanceof TypeError && /Failed to fetch/.test(e.message));
  assert.ok(Date.now() - t0 >= 25);
  assert.equal(await w.fetch('https://firestore.googleapis.com/x'), 'ok');
  assert.equal(await w.fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=k'), 'ok', 'only the lookup');
  assert.equal(LOOKUP_MS, 1200);
});
test('a lookup that answers in time is the real answer', async () => {
  const w = win({ ctUid: 'u1' }, () => new Promise(r => setTimeout(() => r('real'), 5)));
  guardFirstLookup({ ms: 100, win: w });
  assert.equal(await w.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup'), 'real');
});
test('no guard without a kept uid (a first sign-in) or while a redirect sign-in is under way', () => {
  for (const store of [{}, { ctUid: 'u1', ctRedirect: '1' }]) { const f = () => 1, w = win(store, f); guardFirstLookup({ win: w }); assert.equal(w.fetch, f); }
});
test('release puts fetch back, and only if nobody wrapped it since', () => {
  const f = () => 1, w = win({ ctUid: 'u1' }, f), release = guardFirstLookup({ win: w });
  assert.notEqual(w.fetch, f); release(); assert.equal(typeof w.fetch, 'function'); assert.notEqual(w.fetch, undefined);
  const w2 = win({ ctUid: 'u1' }, f), r2 = guardFirstLookup({ win: w2 }), other = () => 2; w2.fetch = other; r2(); assert.equal(w2.fetch, other);
});
