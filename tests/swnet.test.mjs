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
  const caches = { open: async n => { if (!all.has(n)) all.set(n, new Map()); return cacheOf(all.get(n)); }, has: async n => all.has(n), match: async (r, o) => (all.has(o.cacheName) ? cacheOf(all.get(o.cacheName)).match(r, o) : undefined), keys: async () => [...all.keys()], delete: async n => all.delete(n) };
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

const sdk = (v, f) => `https://www.gstatic.com/firebasejs/${v}/firebase-${f}.js`;
const SDK_FILES = ['app', 'auth', 'firestore'].map(f => sdk(/const SDK_V = '([^']+)'/.exec(src)[1], f));
const ofSite = asked => asked.filter(r => !r.url.startsWith('https://www.gstatic.com/'));

// a released site (and Google's three files): every file's body is its own address
function site(v, files, over = {}, data = []) {
  const body = u => over.body?.(u) ?? 'file ' + abs(u);
  const hashes = some => Object.fromEntries(some.map(u => [u, sha(body(u))]));
  const list = { v, files: hashes(files), data: hashes(data) };
  const asked = [];
  const fetch = async (req, o) => {
    asked.push(req);
    const u = req.url, odd = over.answer?.(u, o?.signal);
    if (odd) return odd;
    if (u === abs('./shell.json')) return new Response(JSON.stringify(over.list ?? list));
    return new Response(body([...files, ...data].find(f => abs(f) === bare(u)) ?? u)); // (a static host: a query is no other file)
  };
  return { fetch, asked, body };
}
const V = /const V = '([^']+)'/.exec(src)[1], N = +/(\d+)$/.exec(V)[1], OLD = `ct-v${N - 1}`;
const SHELL = [...src.match(/const SHELL = \[(.*?)\];/s)[1].matchAll(/'(\.\/[^']*)'/g)].map(m => m[1]);
const offline = () => { throw new Error('offline'); };
const HELD = SHELL.length + 1; // a version's cache: its files, and the release's list beside them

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
  assert.equal(s.all.get(V).size, HELD);
  assert.equal(JSON.parse(await s.textOf(V, './__list')).v, V);
  assert.equal(await s.textOf(V, './js/app.js'), net.body('./js/app.js'));
  assert.ok(ofSite(net.asked).length > SHELL.length && ofSite(net.asked).every(r => r.cache === 'no-cache'));
  assert.deepEqual([...s.all.get('firebase-ct').keys()].sort(), SDK_FILES);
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
    'Google refusing a file of the SDK': { answer: u => u === SDK_FILES[1] && new Response('no', { status: 403 }) },
    'half a file of the SDK': { answer: (u, signal) => u === SDK_FILES[2] && half(signal) },
    'no way to Google': { answer: u => u.startsWith('https://www.gstatic.com/') && Promise.reject(new Error('blocked')) },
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
  assert.equal(s.all.get(V).size, HELD);
  assert.equal(net.asked.length, SHELL.length - got + 1); // (the list, and what was missing: the SDK is already there)

  const next = `ct-v${N + 1}`, net2 = site(next, SHELL, { body: u => (abs(u) === one ? 'changed' : null) });
  const s2 = store(); s2.all.set(V, s.all.get(V));
  const code = src.replace(`const V = '${V}'`, `const V = '${next}'`);
  await worker(s2.caches, net2.fetch, { code }).run('install');
  assert.deepEqual(ofSite(net2.asked).map(r => r.url).sort(), [one, abs('./shell.json')].sort());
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
  assert.equal(s.all.get(V).size, HELD);
  assert.equal(s.all.has('stage-' + V), false);
});

test('the Firebase SDK: from its own cache first, only whole good answers kept', async () => {
  const s = store(), url = SDK_FILES[0];
  let calls = 0, answer = () => new Response('no', { status: 503 });
  const { cacheFirstSdk } = worker(s.caches, async (r, o) => { calls++; return answer(o.signal); });
  const get = () => cacheFirstSdk({ url }), kept = () => s.textOf('firebase-ct', url);
  assert.equal((await get()).status, 503);
  answer = () => new Response('<html>', { headers: { 'content-type': 'text/html' } });
  await get();
  answer = signal => half(signal);
  await assert.rejects(get());
  assert.equal(await kept(), undefined);
  answer = () => new Response('sdk');
  assert.equal(await (await get()).text(), 'sdk');
  assert.equal(await kept(), 'sdk');
  const n = calls; assert.equal(await (await get()).text(), 'sdk');
  assert.equal(calls, n); // (from the cache: the network is not asked)
});

test('install saves the SDK files it does not have, on localhost too, and asks nothing for those it has', async () => {
  const s = store({ 'firebase-ct': [SDK_FILES[0]] }), net = site(V, SHELL);
  await worker(s.caches, net.fetch, { host: 'localhost' }).run('install');
  assert.deepEqual(net.asked.map(r => r.url).filter(u => u.includes('gstatic')).sort(), SDK_FILES.slice(1));
  assert.equal(await s.textOf('firebase-ct', SDK_FILES[0]), 'kept ' + SDK_FILES[0]);
  const none = store(), blocked = site(V, SHELL, { answer: u => u.includes('gstatic') && new Response('no', { status: 503 }) });
  await assert.rejects(worker(none.caches, blocked.fetch, { host: 'localhost' }).run('install'));
  assert.equal(none.all.has(V), false);
});

test("an older SDK's files stay while a page still runs an older version, and go after", async () => {
  const old = sdk('9.23.0', 'app'), mine = SDK_FILES[0], other = abs('not-sdk.js');
  const s = store({ [OLD]: ['a'], [V]: ['a'], 'firebase-ct': [old, mine, other] });
  const windows = [{ id: 'old-tab' }];
  const w = worker(s.caches, offline, { windows });
  await w.run('activate');
  assert.equal(s.all.get('firebase-ct').size, 3);
  windows.length = 0;
  await w.run('message', { data: 'ct-prune' }); // (a page that has drawn its first screen says so)
  assert.equal(s.all.has(OLD), false);
  assert.deepEqual([...s.all.get('firebase-ct').keys()].sort(), [other, mine].sort());
});

test("the SDK the install saves is the one the code imports: js/fb.js, index.html's preloads, js/warm.js", () => {
  const text = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const urls = re => f => [...new Set([...text(f).matchAll(re)].map(m => m[1]))].sort();
  assert.deepEqual(urls(/from '(https:\/\/www\.gstatic\.com\/firebasejs\/[^']+)'/g)('js/fb.js'), SDK_FILES);
  assert.deepEqual(urls(/rel="modulepreload" href="(https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+)"/g)('index.html'), SDK_FILES);
  assert.ok(text('js/warm.js').includes(`firebasejs/${/const SDK_V = '([^']+)'/.exec(src)[1]}/`));
});

test("an update brings the older version's data files along as the release has them, and never an older copy", async () => {
  const DATA = ['./data/same.json', './data/changed.json', './data/gone-wrong.json', './data/never-kept.json'];
  const s = store({ [OLD]: ['data/same.json', 'data/changed.json', 'data/gone-wrong.json', 'data/dropped.json'] });
  s.all.get(OLD).set(abs('data/same.json'), new Response('file ' + abs('./data/same.json')));
  // (an earlier try of this install left another release's copy)
  s.all.set('stage-' + V, new Map([[abs('data/gone-wrong.json'), new Response('left over')]]));
  const net = site(V, SHELL, { answer: u => u === abs('./data/gone-wrong.json') && new Response('no', { status: 503 }) }, DATA);
  const w = worker(s.caches, net.fetch);
  await w.run('install');
  const asked = ofSite(net.asked).map(r => r.url);
  assert.ok(!asked.includes(abs('./data/same.json')), 'the same file is copied, not downloaded');
  assert.ok(!asked.includes(abs('./data/never-kept.json')), 'what no version had is not fetched');
  assert.equal(await s.textOf(V, 'data/same.json'), 'file ' + abs('./data/same.json'));
  assert.equal(await s.textOf(V, 'data/changed.json'), 'file ' + abs('./data/changed.json'));
  assert.equal(await s.textOf(V, 'data/gone-wrong.json'), undefined);
  await w.run('activate');
  assert.equal(await s.textOf(V, 'data/gone-wrong.json'), undefined, 'and activate does not fill it from what was left over');
  assert.equal(s.all.get(V).size, HELD + 2);
});

const later = () => new Promise(r => setTimeout(r, 30));
async function installed(over = {}) {
  const s = store(), down = { now: false, over: {} };
  const net = site(V, SHELL, { answer: u => (down.now ? Promise.reject(new Error('offline')) : down.over[u]?.()), ...over });
  const w = worker(s.caches, net.fetch);
  await w.run('install');
  return { s, net, w, down };
}
const lose = (s, name, f) => assert.ok(s.all.get(name).delete(abs(f)), f);

test('a file the version has lost goes back when it is asked for, and only the release\'s own', async () => {
  const { s, net, w, down } = await installed();
  for (const [f, how] of [['./js/core.js', {}], ['./index.html', { mode: 'navigate' }], ['./css/base.css', {}]]) {
    lose(s, V, f);
    const got = await w.get(f === './index.html' ? './index.html?dev' : f, how);
    assert.equal(await got.text(), net.body(f));
    await later();
    assert.equal(await s.textOf(V, f), net.body(f), f);
    down.now = true;
    assert.equal(await (await w.get(f, how)).text(), net.body(f), 'and is there with no network');
    down.now = false;
  }
  // the server has moved on: the page gets its answer as before, and it is not kept as this version's file
  lose(s, V, './js/core.js');
  down.over[abs('./js/core.js')] = () => new Response('the next release');
  assert.equal(await (await w.get('./js/core.js')).text(), 'the next release');
  await later();
  assert.equal(await s.textOf(V, './js/core.js'), undefined);
  down.over[abs('./js/core.js')] = () => new Response('no', { status: 503 });
  assert.equal((await w.get('./js/core.js')).status, 503);
  await later();
  assert.equal(await s.textOf(V, './js/core.js'), undefined);
});

test('a question to the server about a file (?latest) is not a lost file', async () => {
  const { s, net, w } = await installed();
  net.asked.length = 0;
  await w.get('./js/version.js?latest'); await later();
  assert.equal(net.asked.length, 1);
  assert.equal(s.all.get(V).size, HELD);
});

test('once a first screen is up, what the cache lost is fetched, asked for or not', async () => {
  const { s, net, w, down } = await installed();
  const lost = ['./js/core.js', './game.html', './css/base.css'];
  for (const f of lost) lose(s, V, f);
  net.asked.length = 0;
  await w.run('message', { data: 'ct-prune' });
  for (const f of lost) assert.equal(await s.textOf(V, f), net.body(f), f);
  assert.equal(net.asked.length, lost.length, 'only what was lost, by the list the install kept');
  net.asked.length = 0;
  await w.run('message', { data: 'ct-prune' });
  assert.equal(net.asked.length, 0);
  lose(s, V, './js/core.js'); down.now = true;
  await w.run('message', { data: 'ct-prune' }); // (offline: nothing, and no error)
  assert.equal(await s.textOf(V, './js/core.js'), undefined);
});

test('the whole cache of the version gone: rebuilt while the server still has this version, not from the next one', async () => {
  const { s, net, down } = await installed();
  s.all.delete(V);
  await worker(s.caches, net.fetch).run('message', { data: 'ct-prune' }); // (a worker the browser started again: nothing in memory)
  assert.equal(s.all.get(V).size, HELD);
  assert.equal(await s.textOf(V, './js/app.js'), net.body('./js/app.js'));

  s.all.delete(V);
  down.over[abs('./shell.json')] = () => new Response(JSON.stringify({ v: `ct-v${N + 1}`, files: {} }));
  net.asked.length = 0;
  const w = worker(s.caches, net.fetch);
  await w.run('message', { data: 'ct-prune' });
  assert.equal(net.asked.length, 1, 'only the list is asked: nothing is downloaded to be thrown away');
  assert.equal((await w.get('./js/app.js')).status, 200);
  await later();
  assert.equal(s.all.get(V).size, 0);
});

test('a waiting version is let in only while no other page is still loading', async () => {
  const w = worker(store().caches, async () => new Response('x'));
  const open = id => w.on.fetch({ request: new Req('./', { mode: 'navigate' }), resultingClientId: id, clientId: '', respondWith: p => { p.catch(() => {}); }, waitUntil: () => {} });
  const ask = async id => { let got; await w.run('message', { data: 'ct-alone', source: { id }, ports: [{ postMessage: v => { got = v; } }] }); return got; };
  open('a');
  assert.equal(await ask('a'), true, 'the asking page itself does not count');
  open('b');
  assert.equal(await ask('a'), false);
  const late = ask('a'); open('c'); // (a page being opened right now counts)
  await w.run('message', { data: 'ct-prune', source: { id: 'b' } });
  assert.equal(await late, false);
  await w.run('message', { data: 'ct-prune', source: { id: 'c' } });
  assert.equal(await ask('a'), true);
  open('d');
  const now = Date.now;
  try { Date.now = () => now() + 16000; assert.equal(await ask('a'), true, 'a page that never says it is up does not count for ever'); } finally { Date.now = now; }
});

test("index.html's question whether the server answers is not the worker's to answer", () => {
  const w = worker(store({ [V]: ['js/version.js'] }).caches, offline);
  let answered = false;
  w.on.fetch({ request: new Req('js/version.js?ct-net=1'), respondWith: () => { answered = true; }, waitUntil: () => {} });
  assert.equal(answered, false);
});

// Modules are asked for as <file>?v=<release> (the pages' import map), through the fetch handler.
const askFetch = async (w, url) => { let got; w.on.fetch({ request: new Req(url), clientId: '', resultingClientId: '', respondWith: p => { got = p; }, waitUntil: () => {} }); return got; };

test('a module asked for under a release comes from that release\'s cache, whatever the query', async () => {
  const s = store({ [V]: ['./js/app.js'], [OLD]: ['./js/app.js'] });
  let asked = 0;
  const w = worker(s.caches, async () => { asked++; return new Response('net'); });
  for (const v of [V, OLD]) assert.equal(await (await askFetch(w, `js/app.js?v=${v}`)).text(), 'kept ./js/app.js');
  assert.equal(asked, 0);
});

test('a module the release\'s cache lost: the server\'s while it is byte for byte that release\'s, and kept', async () => {
  const net = site(V, SHELL), s = store({ [V]: [] }), w = worker(s.caches, net.fetch);
  assert.equal(await (await askFetch(w, `js/core.js?v=${V}`)).text(), net.body('./js/core.js'));
  await later();
  assert.equal(await s.textOf(V, './js/core.js'), net.body('./js/core.js'));
});

test('a module of another release is marked, stops itself and is not kept', async () => {
  const s = store({ [V]: [] });
  const over = { list: { v: `ct-v${N + 1}`, files: {}, data: {} } };
  const w = worker(s.caches, site(V, SHELL, over).fetch);
  const r = await askFetch(w, `js/core.js?v=${V}`), body = await r.text();
  assert.ok(body.startsWith('self.__ctMix&&self.__ctMix();'), body.slice(0, 60));
  assert.equal(r.headers.get('cache-control'), 'no-store');
  await later();
  assert.equal(s.all.get(V).size, 0);
  // the same when the list is this release's and the file is not what it says
  const other = store({ [V]: [] });
  const lying = site(V, SHELL, { answer: u => (u.includes('js/core.js') ? new Response('newer code') : null) });
  const w2 = worker(other.caches, lying.fetch);
  assert.equal(await (await askFetch(w2, `js/core.js?v=${V}`)).text(), 'self.__ctMix&&self.__ctMix();newer code');
});
