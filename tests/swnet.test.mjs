// sw.js: the app's files come from one complete version; an install is all or nothing; an older version stays for the pages that run it.
// The worker's own code, run on a stand-in CacheStorage and network (node's own Response, Blob and crypto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const BASE = 'https://host.test/app/';
const sha = b => createHash('sha256').update(b).digest('hex');
const abs = r => new URL(typeof r === 'string' ? r : r.url, BASE).href;
const bare = u => u.split('?')[0];

function store(init = {}) {
  const all = new Map(Object.entries(init).map(([k, urls]) => [k, new Map(urls.map(u => [abs(u), new Response('kept ' + u)]))]));
  const cacheOf = m => ({
    match: async (r, o) => { const u = abs(r); const hit = o?.ignoreSearch ? [...m].find(([k]) => bare(k) === bare(u))?.[1] : m.get(u); return hit?.clone(); },
    put: async (r, v) => { m.set(abs(r), new Response(await v.arrayBuffer(), { status: v.status, headers: v.headers })); },
    keys: async () => [...m.keys()].map(url => ({ url })),
    delete: async r => m.delete(abs(r)),
  });
  const caches = { open: async n => { if (!all.has(n)) all.set(n, new Map()); return cacheOf(all.get(n)); }, keys: async () => [...all.keys()], delete: async n => all.delete(n) };
  const textOf = async (name, u) => { const r = all.get(name)?.get(abs(u)); return r ? r.clone().text() : undefined; };
  return { all, caches, textOf };
}

class Req {
  constructor(url, o = {}) { this.url = new URL(url, BASE).href; this.cache = o.cache; this.mode = o.mode || 'cors'; this.destination = o.destination || ''; this.method = 'GET'; }
}
// a body that sends its first half and then nothing (until the request is given up)
const half = signal => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('ha')); signal?.addEventListener('abort', () => c.error(new Error('aborted'))); } }));

// src with short limits, loaded with the given stand-ins
function worker(caches, fetch, { host = 'host.test', windows = [], code = src } = {}) {
  const quick = code.replace(/const PAGE_STALL = .*?;/, 'const PAGE_STALL = 40, PAGE_TOTAL = 200;').replace(/const FILE_STALL = .*?;/, 'const FILE_STALL = 40, FILE_TOTAL = 200;');
  assert.notEqual(quick, code);
  const on = {}, state = { skipped: 0 };
  const self = { addEventListener: (k, f) => { on[k] = f; }, skipWaiting: () => { state.skipped++; }, clients: { claim: async () => {}, matchAll: async () => windows, get: async () => null } };
  const api = new Function('self', 'caches', 'fetch', 'location', 'Request', `${quick}\nreturn { appFile, cacheFirstSdk };`)(self, caches, fetch, new URL(`https://${host}/app/sw.js`), Req);
  const run = async (kind, more = {}) => { let done; on[kind]({ ...more, waitUntil: p => { done = p; } }); await done; };
  const get = (url, more = {}) => api.appFile({ request: new Req(url, more), clientId: more.clientId || '', resultingClientId: more.resultingClientId || '' });
  return { ...api, on, run, get, state };
}

// a released site: every file's body is its own address
function site(v, files, over = {}) {
  const body = u => over.body?.(u) ?? 'file ' + abs(u);
  const list = { v, files: Object.fromEntries(files.map(u => [u, sha(body(u))])) };
  const asked = [];
  const fetch = async (req, o) => {
    asked.push(req);
    const u = req.url, odd = over.answer?.(u, o?.signal);
    if (odd) return odd;
    if (u === abs('./shell.json')) return new Response(JSON.stringify(over.list ?? list));
    return new Response(body(files.find(f => abs(f) === u) ?? u));
  };
  return { fetch, asked, body };
}
const V = /const V = '([^']+)'/.exec(src)[1], N = +/(\d+)$/.exec(V)[1], OLD = `ct-v${N - 1}`;
const SHELL = [...src.match(/const SHELL = \[(.*?)\];/s)[1].matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]);
const offline = () => { throw new Error('offline'); };

test('a file of the version is served from it, and the network is not asked', async () => {
  const s = store({ [V]: ['js/app.js', './'] });
  let asked = 0;
  const w = worker(s.caches, async () => { asked++; return new Response('new'); });
  assert.equal(await (await w.get('js/app.js')).text(), 'kept js/app.js');
  assert.equal(await (await w.get('./?dev', { mode: 'navigate' })).text(), 'kept ./'); // (a page's query is no other page)
  assert.equal(asked, 0);
});

test('what the version does not hold comes from the network; trouble there gives way to the copy under the same path', async () => {
  const s = store({ [V]: ['js/version.js'] });
  let answer = () => new Response('net');
  const w = worker(s.caches, async () => answer());
  const ask = async () => (await w.get('js/version.js?latest')).text();
  assert.equal(await ask(), 'net');
  for (const status of [500, 503, 429]) { answer = () => new Response('err', { status }); assert.equal(await ask(), 'kept js/version.js'); }
  answer = () => new Response('<html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  assert.equal(await ask(), 'kept js/version.js');
  answer = offline;
  assert.equal(await ask(), 'kept js/version.js');
  await assert.rejects(w.get('js/never-kept.js'));
  answer = () => new Response('gone', { status: 404 });
  assert.equal((await w.get('js/version.js?latest')).status, 404); // a file that is gone is gone
});

test('a data file or picture outside SHELL: the kept copy at once, the new one for next time', async () => {
  const s = store({ [V]: ['data/extra.json', 'img/x.png'] });
  const w = worker(s.caches, async () => new Response('new'));
  for (const f of ['data/extra.json', 'img/x.png']) {
    assert.equal(await (await w.get(f)).text(), 'kept ' + f);
    await new Promise(r => setTimeout(r, 20));
    assert.equal(await s.textOf(V, f), 'new');
  }
});

test('a body that stops half way is given up, not waited for', async () => {
  const s = store({ [V]: ['js/version.js'] });
  const w = worker(s.caches, async (req, o) => half(o.signal));
  assert.equal(await (await w.get('js/version.js?latest')).text(), 'kept js/version.js');
  await assert.rejects(w.get('js/other.js'));
});

test('at run time only files outside SHELL are kept: the version\'s own files are written by an install alone', async () => {
  const s = store({ [V]: [] });
  let html = false;
  const w = worker(s.caches, async () => new Response('net', html ? { headers: { 'content-type': 'text/html' } } : {}));
  await w.get('js/app.js'); await w.get('data/openings.json'); await w.get('js/extra.js?x');
  assert.equal(s.all.get(V).size, 0);
  await w.get('js/extra.js'); await w.get('data/extra.json');
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual([...s.all.get(V).keys()].sort(), [abs('data/extra.json'), abs('js/extra.js')]);
  html = true; await w.get('js/portal.js'); await w.get('data/portal.json');
  await new Promise(r => setTimeout(r, 20));
  assert.equal(s.all.get(V).size, 2, 'a page answered instead of code or data is never kept');
});

test('install: every file asked of the server and checked against the list; it does not take over by itself', async () => {
  const s = store(), net = site(V, SHELL), w = worker(s.caches, net.fetch);
  await w.run('install');
  assert.equal(s.all.get(V).size, SHELL.length);
  assert.equal(await s.textOf(V, './js/app.js'), net.body('./js/app.js'));
  assert.ok(net.asked.length > SHELL.length && net.asked.every(r => r.cache === 'no-cache'));
  assert.equal(w.state.skipped, 0);
  w.on.message({ data: 'ct-skip' });
  assert.equal(w.state.skipped, 1);
});

test('install is all or nothing: a 503, a stall, a page instead of code, a file of another release, a list that is wrong or missing', async () => {
  const one = abs('./js/core.js');
  const cases = {
    'a 503': { answer: u => u === one && new Response('no', { status: 503 }) },
    'half a body': { answer: (u, signal) => u === one && half(signal) },
    'a page instead of code': { answer: u => u === one && new Response('<html>', { headers: { 'content-type': 'text/html' } }) },
    'a file of another release': { answer: u => u === one && new Response('older') },
    'a list of another version': { list: { v: OLD, files: {} } },
    'a list without a file': { list: { v: V, files: {} } },
    'no list': { answer: u => u === abs('./shell.json') && new Response('not found', { status: 404 }) },
  };
  for (const [name, over] of Object.entries(cases)) {
    const s = store({ [OLD]: ['js/app.js'] }), w = worker(s.caches, site(V, SHELL, over).fetch);
    await assert.rejects(w.run('install'), undefined, name);
    assert.equal(s.all.has(V), false, name);
    assert.equal(await s.textOf(OLD, 'js/app.js'), 'kept js/app.js', name);
  }
});

test('a failed install keeps what it got, and neither that nor an older cache\'s identical files are downloaded again', async () => {
  const s = store(), one = abs('./js/core.js');
  let down = true;
  const net = site(V, SHELL, { answer: u => down && u === one && new Response('no', { status: 503 }) });
  await assert.rejects(worker(s.caches, net.fetch).run('install'));
  const got = s.all.get('stage-' + V).size;
  assert.ok(got > 0);
  down = false; net.asked.length = 0;
  await worker(s.caches, net.fetch).run('install');
  assert.equal(s.all.get(V).size, SHELL.length);
  assert.equal(net.asked.length, SHELL.length - got + 1); // (the list, and what was missing)

  const next = `ct-v${N + 1}`, net2 = site(next, SHELL, { body: u => (abs(u) === one ? 'changed' : null) });
  const s2 = store(); s2.all.set(V, s.all.get(V));
  const code = src.replace(`const V = '${V}'`, `const V = '${next}'`);
  await worker(s2.caches, net2.fetch, { code }).run('install');
  assert.deepEqual(net2.asked.map(r => r.url).sort(), [one, abs('./shell.json')].sort());
  assert.equal(await s2.textOf(next, './js/core.js'), 'changed');
});

test('on localhost (work in a branch) no list is asked for, and every file must still arrive', async () => {
  const s = store(), net = site(V, SHELL, { list: { v: OLD, files: {} } });
  await worker(s.caches, net.fetch, { host: 'localhost' }).run('install');
  assert.equal(s.all.get(V).size, SHELL.length);
  assert.ok(net.asked.every(r => r.url !== abs('./shell.json')));
  const bad = store(), net2 = site(V, SHELL, { answer: u => u === abs('./js/core.js') && new Response('no', { status: 500 }) });
  await assert.rejects(worker(bad.caches, net2.fetch, { host: 'localhost' }).run('install'));
});

test('activate keeps the Firebase SDK, the fonts, the sounds and the nets, and drops an old version nobody runs', async () => {
  const s = store({ [OLD]: ['a'], [V]: ['a'], 'firebase-ct': ['x'], 'fonts-ct': ['f'], 'models-ct': ['m'], 'sounds-ct': ['s'], 'engine-lite-1': ['e'], 'art-ct-1': ['x'], 'art-ct-4': ['x'], 'explorer-ct': ['x'] });
  await worker(s.caches, null).run('activate');
  assert.deepEqual([...s.all.keys()].sort(), [V, 'art-ct-4', 'engine-lite-1', 'explorer-ct', 'firebase-ct', 'fonts-ct', 'models-ct', 'pins-ct', 'sounds-ct'].sort());
});

test('a page still open on the older version keeps getting that version\'s files, until it is gone', async () => {
  const s = store({ [OLD]: ['js/lazy.js'], [V]: ['js/lazy.js'] });
  s.all.get(OLD).set(abs('js/lazy.js'), new Response('old lazy'));
  s.all.get(V).set(abs('js/lazy.js'), new Response('new lazy'));
  const windows = [{ id: 'old-tab' }];
  const w = worker(s.caches, offline, { windows });
  await w.run('activate');
  assert.ok(s.all.has(OLD), 'kept while a page runs it');
  const lazy = async (who, more) => (await who.get('js/lazy.js', more)).text();
  assert.equal(await lazy(w, { clientId: 'old-tab' }), 'old lazy');
  assert.equal(await lazy(w, { clientId: 'new-tab' }), 'new lazy');
  // a worker the old page starts gets the same version
  await w.get('js/lazy.js', { clientId: 'old-tab', resultingClientId: 'its-worker', destination: 'worker' });
  assert.equal(await lazy(w, { clientId: 'its-worker' }), 'old lazy');
  // the browser ends and restarts the worker: the pins are kept in a cache
  const again = worker(s.caches, offline, { windows });
  assert.equal(await lazy(again, { clientId: 'old-tab' }), 'old lazy');
  // the old page is closed: at the next page its cache goes
  windows.length = 0; windows.push({ id: 'new-tab' });
  let kept = null;
  again.on.fetch({ request: new Req('./', { mode: 'navigate' }), respondWith: p => p.catch(() => {}), waitUntil: p => { kept = p; }, clientId: '' });
  await kept;
  assert.equal(s.all.has(OLD), false);
  assert.equal(await lazy(again, { clientId: 'old-tab' }), 'new lazy');
});

test('activate puts back what a page of the older version deleted while this one waited', async () => {
  const s = store(), net = site(V, SHELL), w = worker(s.caches, net.fetch);
  await w.run('install');
  s.all.delete(V); // (the released "Try again" deletes every ct-v cache)
  await w.run('activate');
  assert.equal(s.all.get(V).size, SHELL.length);
  assert.equal(s.all.has('stage-' + V), false);
});

test('the Firebase SDK: from its own cache first, only good answers kept, an older version\'s files go when a newer one arrives', async () => {
  const sdk = (v, f) => `https://www.gstatic.com/firebasejs/${v}/firebase-${f}.js`;
  const s = store({ 'firebase-ct': [sdk('9.23.0', 'app'), sdk('9.23.0', 'auth')] });
  let calls = 0, status = 503;
  const { cacheFirstSdk } = worker(s.caches, async r => { calls++; return new Response(r.url, { status }); });
  const kept = () => [...s.all.get('firebase-ct').keys()].sort();
  const settle = () => new Promise(r => setTimeout(r, 10));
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

test("index.html's question whether the server answers is not the worker's to answer", () => {
  const w = worker(store({ [V]: ['js/version.js'] }).caches, offline);
  let answered = false;
  w.on.fetch({ request: new Req('js/version.js?ct-net=1'), respondWith: () => { answered = true; }, waitUntil: () => {} });
  assert.equal(answered, false);
});
