// sw.js networkFirst: the page and the code come from the network, but a copy kept here beats a server error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
function worker({ status, kept }) {
  const put = [];
  const cache = { put: r => put.push(r), match: async () => kept };
  const net = status ? async () => ({ status, ok: status < 400, clone() { return this; } }) : async () => { throw new Error('offline'); };
  const self = { addEventListener() {} };
  const run = new Function('self', 'caches', 'fetch', 'location', `${src}\nreturn networkFirst;`)(self, { open: async () => cache }, net, { origin: '' });
  return { run, put };
}

test('a good answer is used and kept', async () => {
  const w = worker({ status: 200, kept: 'old' });
  assert.equal((await w.run('js/app.js')).status, 200);
  assert.equal(w.put.length, 1);
});

test('a server error gives way to the kept copy, and is never kept', async () => {
  for (const status of [500, 503, 429]) {
    const w = worker({ status, kept: 'old' });
    assert.equal(await w.run('js/app.js'), 'old');
    assert.equal(w.put.length, 0);
  }
  assert.equal((await worker({ status: 503 }).run('js/app.js')).status, 503); // nothing kept: the page sees the error
  assert.equal((await worker({ status: 404, kept: 'old' }).run('js/gone.js')).status, 404); // a file that is gone is gone
});

test('no network: the kept copy', async () => {
  assert.equal(await worker({ kept: 'old' }).run('js/app.js'), 'old');
});

// The caches across versions: a stand-in CacheStorage, the worker's own handlers.
function store(names = {}) {
  const all = new Map(Object.entries(names).map(([k, urls]) => [k, new Map(urls.map(u => [u, { url: u, kept: true }]))]));
  const cacheOf = m => ({ match: async r => m.get(r.url), put: async (r, v) => { m.set(r.url, v); }, keys: async () => [...m.keys()].map(url => ({ url })), delete: async r => m.delete(r.url) });
  const caches = { open: async n => { if (!all.has(n)) all.set(n, new Map()); return cacheOf(all.get(n)); }, keys: async () => [...all.keys()], delete: async n => all.delete(n) };
  return { all, caches };
}
const load = (caches, fetch, on = {}) => new Function('self', 'caches', 'fetch', 'location', `${src}\nreturn { V, cacheFirstSdk };`)({ addEventListener: (k, f) => { on[k] = f; }, clients: { claim: async () => {} } }, caches, fetch, { origin: '' });
const sdk = (v, f) => `https://www.gstatic.com/firebasejs/${v}/firebase-${f}.js`;
const answer = (status, body) => ({ status, ok: status < 400, body, clone() { return this; } });
const settle = () => new Promise(r => setTimeout(r, 10));

test('a new version keeps the Firebase SDK, the fonts and the nets, and drops the old version\'s cache', async () => {
  const s = store({ 'ct-v1': ['a'], 'firebase-ct': [sdk('10.12.2', 'app')], 'fonts-ct': ['f'], 'models-ct': ['m'], 'art-ct-1': ['x'] }), on = {};
  const { V } = load(s.caches, null, on);
  await s.caches.open(V);
  let done; on.activate({ waitUntil: p => { done = p; } }); await done;
  assert.deepEqual([...s.all.keys()].sort(), [V, 'firebase-ct', 'fonts-ct', 'models-ct'].sort());
});

test('the Firebase SDK: from its own cache first, only good answers kept, an older version\'s files go when a newer one arrives', async () => {
  const s = store({ 'firebase-ct': [sdk('9.23.0', 'app'), sdk('9.23.0', 'auth')] });
  let calls = 0, status = 503;
  const { cacheFirstSdk } = load(s.caches, async r => { calls++; return answer(status, r.url); });
  const kept = () => [...s.all.get('firebase-ct').keys()].sort();
  assert.equal((await cacheFirstSdk({ url: sdk('10.12.2', 'app') })).status, 503);
  await settle();
  assert.deepEqual(kept(), [sdk('9.23.0', 'app'), sdk('9.23.0', 'auth')]); // (a bad answer is not kept and removes nothing)
  status = 200;
  await cacheFirstSdk({ url: sdk('10.12.2', 'app') }); await settle();
  await cacheFirstSdk({ url: sdk('10.12.2', 'auth') }); await settle();
  assert.deepEqual(kept(), [sdk('10.12.2', 'app'), sdk('10.12.2', 'auth')]);
  const n = calls; await cacheFirstSdk({ url: sdk('10.12.2', 'app') });
  assert.equal(calls, n); // (from the cache: the network is not asked)
  await cacheFirstSdk({ url: sdk('9.23.0', 'app') }); await settle(); // (a page still on the older SDK: the newer files stay)
  assert.deepEqual(kept(), [sdk('10.12.2', 'app'), sdk('10.12.2', 'auth'), sdk('9.23.0', 'app')]);
});

test('the install asks the server for every file, not the browser\'s kept copy', async () => {
  const added = [], on = {}, cache = { add: async r => { added.push(r); } };
  new Function('self', 'caches', 'fetch', 'location', 'Request', src)({ addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {} }, { open: async () => cache }, null, { origin: '' },
    class { constructor(url, o) { this.url = url; this.cache = o && o.cache; } });
  let done; on.install({ waitUntil: p => { done = p; } }); await done;
  assert.ok(added.length > 100 && added.some(r => r.url === './js/app.js'));
  assert.deepEqual(added.filter(r => r.cache !== 'no-cache'), []);
});
