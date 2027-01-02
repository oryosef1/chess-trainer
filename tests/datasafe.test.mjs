// What may never be lost (js/store.js): another device's deeper analysis under this device's older copy of a game; a kept change that cannot be
// merged; the settings when their documents are damaged; what was set aside before. js/store.js and app.js's own applyJournal run here over a made-up
// Firestore (the start as the app makes it: e2e/lightstart.mjs, e2e/deeper.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as MG from '../js/merge.js';
import { keepDays } from '../js/day.js';

// (the store's long time limits on reads are not waited for when the tests are done)
const timeout = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...a) => { const t = timeout(f, ms, ...a); if (ms > 5000) t.unref(); return t; };
const dir = mkdtempSync(join(tmpdir(), 'datasafe-'));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('../js/' + f, import.meta.url)}'`);
const file = join(dir, 'store.mjs');
writeFileSync(file, code);

const copy = x => (x === undefined || x === null ? x : JSON.parse(JSON.stringify(x)));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, ms = 3000) => { for (const t = Date.now(); Date.now() - t < ms;) { if (f()) return true; await sleep(20); } return f(); };
const ROOT = 'users/u1/data/app', GAME = id => `${ROOT}/games/${id}`, DECK = id => `${ROOT}/deck/${id}`;

// one database; each device has its own localStorage, its own copy of what it read, and may be offline
function world(docs = {}) {
  const server = new Map(Object.entries(copy(docs)));
  const within = (m, path) => [...m].filter(([p]) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/'));
  const device = () => {
    const ls = new Map(), cache = new Map(), dev = { ls, cache, offline: false, log: [], writes: [], queued: [], tx: 0 };
    dev.localStorage = { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: k => ls.delete(k), key: i => [...ls.keys()][i], get length() { return ls.size; } };
    const away = () => { if (dev.offline) throw { code: 'unavailable', message: 'offline' }; };
    const snap = (m, path, fromCache) => ({ exists: m.has(path), data: () => copy(m.get(path)), metadata: { fromCache, pending: false } });
    const keep = path => { if (server.has(path)) cache.set(path, copy(server.get(path))); else cache.delete(path); };
    const Doc = path => ({
      path, collection: n => Coll(`${path}/${n}`),
      async get() { away(); dev.log.push('get ' + path.slice(ROOT.length)); keep(path); return snap(server, path, false); },
      async getCached() { if (!cache.has(path)) throw { code: 'unavailable' }; return snap(cache, path, true); },
      async set(b) { if (dev.offline) { dev.queued.push(path); return new Promise(() => {}); } dev.writes.push(path); server.set(path, copy(b)); keep(path); },
      async delete() { server.delete(path); cache.delete(path); },
      async transact(decide) {
        away(); if (++dev.tx > 60) throw { code: 'resource-exhausted', message: 'the test stops a loop here' };
        const was = copy(server.get(path)) ?? null, body = decide(copy(was)); if (body) { dev.writes.push(path); server.set(path, copy(body)); } return { data: was, wrote: !!body };
      },
    });
    const Coll = (path, cons = []) => {
      const pick = m => {
        let r = within(m, path);
        for (const [f, op, v] of cons.filter(c => c.length === 3)) r = r.filter(([p, d]) => {
          const x = f === '__name__' ? p.split('/').pop() : f.split('.').reduce((o, k) => o?.[k], d);
          return op === '==' ? x === v : op === '>=' ? x >= v : op === 'in' ? v.includes(x) : x > v;
        });
        if (cons.some(c => c[0] === 'order')) r.sort(([, a], [, b]) => (a.id < b.id ? -1 : 1));
        const lim = cons.find(c => c[0] === 'limit'); if (lim) r = r.slice(0, lim[1]);
        return r.map(([p, d]) => ({ id: p.split('/').pop(), data: () => copy(d) }));
      };
      return {
        doc: id => Doc(`${path}/${id}`), where: (f, op, v) => Coll(path, [...cons, [f, op, v]]), orderBy: () => Coll(path, [...cons, ['order']]), limit: n => Coll(path, [...cons, ['limit', n]]),
        async get() {
          const w = cons.filter(c => c.length === 3);
          if (dev.offline) return { docs: pick(cache), metadata: { fromCache: true } }; // (as the real SDK's fallback answers)
          const docs = pick(server); for (const d of docs) cache.set(`${path}/${d.id}`, d.data());
          dev.log.push(`query ${path.split('/').pop()} ${w.map(([f, op]) => f + op).join()} ${docs.length}`);
          return { docs, metadata: { fromCache: false } };
        },
        async count() { away(); return within(server, path).length; },
        async getCached() { return { docs: pick(cache), metadata: { fromCache: true } }; },
      };
    };
    dev.fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: Doc } };
    return dev;
  };
  return { server, device };
}
const use = dev => { Object.defineProperty(globalThis, 'localStorage', { value: dev.localStorage, configurable: true, writable: true }); globalThis.__fb = dev.fb; };
let pages = 0;
// one start of the app on a device
async function start(dev) {
  use(dev);
  const S = await import(`${pathToFileURL(file).href}?${++pages}`);
  await S.open();
  const heard = []; S.onDeeper?.(g => heard.push(g.id));
  const all = await S.loadAll(null, null, () => []);
  S.setBase(all.meta);
  return { S, all, heard };
}
// the next morning: the records of the last full read are a day old
const nextDay = (dev, days = 1) => { for (const [k, v] of dev.ls) if (k.startsWith('ctFull:')) { const r = JSON.parse(v); r.at -= days * 864e5; if (r.seen) r.seen -= days * 864e5; dev.ls.set(k, JSON.stringify(r)); } };
const now = () => Math.floor(Date.now() / 1000);
const game = (id, ageDays, extra = {}) => ({ id, v: 1, color: 'w', end: now() - ageDays * 86400, san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], ev: [null, null, null], ...extra });
const deeper = (ageDays = 0, engine = 'full') => ({ deep: { engine, at: Date.now() - ageDays * 864e5, r: 3 }, ev: [{ l: [{ t: 'c', v: 30, pv: ['e2e4'] }], d: 1 }, null, null] });
const DB = () => ({ [ROOT]: { v: 1, acks: {} }, [GAME('old')]: game('old', 10), [GAME('new')]: game('new', 1) });
const old = all => all.games.find(g => g.id === 'old');
const gets = dev => dev.log.filter(l => /^get \/games\/|^query games __name__in/.test(l));

test('a start asks for the games checked deeper since the last full read', async () => {
  const W = world(DB()), A = W.device(), B = W.device();
  await start(B);
  const a = await start(A);
  await a.S.put('games', 'old', { ...old(a.all), ...deeper() });
  await a.S.saveMeta({ v: 1, acks: {}, xp: { total: 15 } }); await sleep(100);
  use(B); nextDay(B); B.log.length = 0;
  const b = await start(B);
  assert.ok(old(b.all).deep, 'the copy has the deeper check');
  assert.ok(B.log.some(l => l.startsWith('query games deep.at>= ')), B.log.join(' | '));
});

test('a deeper check synced late is not written over by an older copy', async () => {
  const W = world(DB()), B = W.device();
  await start(B);
  W.server.set(GAME('old'), game('old', 10, { ...deeper(3), thr: { v: 1, p: { 0: { k: 'none' } } } })); // (made offline three days ago, on the server only now)
  nextDay(B);
  const b = await start(B);
  assert.ok(!old(b.all).deep, 'the start does not see it');
  B.log.length = 0;
  await b.S.put('games', 'old', { ...old(b.all), half: 1 }); await sleep(100);
  const kept = W.server.get(GAME('old'));
  assert.ok(kept.deep && kept.ev[0], 'the deeper check is still there'); assert.ok(!kept.half); assert.deepEqual(kept.thr.p, { 0: { k: 'none' } });
  assert.deepEqual(b.heard, ['old'], 'and the page is told');
  assert.equal(gets(B).length, 1, B.log.join(' | '));
  await b.S.put('games', 'old', { ...old(b.all), half: 1 }); await sleep(100);
  assert.ok(W.server.get(GAME('old')).deep); assert.equal(gets(B).length, 1, 'one read for a game, not one for each write');
});

test('the writes of one turn are looked up together, and a game new to this device not at all', async () => {
  const docs = DB(); for (let i = 0; i < 40; i++) docs[GAME('g' + i)] = game('g' + i, 20 + i);
  const W = world(docs), B = W.device();
  await start(B); const b = await start(B); B.log.length = 0;
  for (const g of b.all.games) b.S.put('games', g.id, { ...g, half: 1 });
  b.S.put('games', 'fresh', game('fresh', 0));
  assert.ok(await until(() => B.writes.length === b.all.games.length + 1), String(B.writes.length));
  assert.deepEqual(gets(B).map(l => l.replace(/ \d+$/, '')), ['query games __name__in', 'query games __name__in']); // (30 at a time)
});

test('offline, a game from the copy waits instead of going over the server\'s; a coach game is kept at once', async () => {
  const docs = DB(); docs[GAME('coach-1')] = game('coach-1', 30, { coach: true });
  const W = world(docs), B = W.device();
  await start(B);
  W.server.set(GAME('old'), game('old', 10, deeper(3)));
  nextDay(B);
  const b = await start(B);
  B.offline = true;
  await b.S.put('games', 'old', { ...old(b.all), half: 1 });
  const coach = b.all.games.find(g => g.id === 'coach-1'); // (ended again offline, longer: these moves are nowhere else)
  await b.S.put('games', 'coach-1', { ...coach, san: ['e4', 'e5', 'Nf3'], uci: ['e2e4', 'e7e5', 'g1f3'] });
  await sleep(100);
  assert.deepEqual(B.queued, [GAME('coach-1')], 'handed to the SDK: only the coach game');
  B.offline = false; b.S.retryAll();
  assert.ok(await until(() => B.writes.includes(GAME('old'))), 'written once the server answers');
  assert.ok(W.server.get(GAME('old')).deep && !W.server.get(GAME('old')).half);
});

test('what the start brought late is in every later write (keepDeeper)', async () => {
  const W = world(DB()), B = W.device();
  const b = await start(B); // (a full read: nothing of it is looked up again)
  const theirs = game('old', 10, deeper());
  b.S.keepDeeper(theirs);
  await b.S.put('games', 'old', { ...old(b.all), half: 1 }); await sleep(100);
  assert.ok(W.server.get(GAME('old')).deep && W.server.get(GAME('old')).ev[0]);
});

test('a typed game finished here does not go over its deeper copy', async () => {
  const W = world(DB()), B = W.device();
  const typed = { otb: true, result: 'win', opp: 'X' };
  W.server.set(GAME('t1'), game('t1', 2, { ...typed, ...deeper() }));
  const b = await start(B);
  await b.S.put('games', 't1', game('t1', 2, typed));
  assert.ok(await until(() => B.writes.includes(GAME('t1'))));
  assert.ok(W.server.get(GAME('t1')).deep);
});

test('which of two analyses is the deeper one', () => {
  const g = (deep, extra) => ({ ...game('x', 1), ...(deep ? { deep } : {}), ...extra });
  const full = g({ engine: 'full', at: 1, r: 3 }), lite = g({ engine: 'lite', at: 9, r: 3 }), none = g(null);
  assert.ok(MG.deeperThan(full, none)); assert.ok(!MG.deeperThan(none, full));
  assert.ok(MG.deeperThan(full, lite), 'the full engine over a later lite one');
  assert.ok(MG.deeperThan(g({ engine: 'full', at: 2, r: 3 }), full)); assert.ok(!MG.deeperThan(full, full));
  assert.ok(MG.deeperThan(full, g({ engine: 'full', at: 5 })), 'the later rule over an earlier one');
  assert.ok(!MG.deeperThan(full, { ...none, uci: ['d2d4'] }), 'a game that went on differently keeps its own');
  assert.equal(MG.withDeeper(full, lite), full);
});

// app.js's own applyJournal, and loadSaved's loop over the layers
const appJournal = (() => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const cut = name => { const a = app.indexOf(`function ${name}(`); return app.slice(a, app.indexOf('\n}\n', a) + 3); };
  const line = app.match(/const rewrite = \(prior [^\n]*?;(?= *\/\/|\n)/)[0];
  return new Function('keepDays', 'store', 'MG', `${cut('applyJournal')}\nreturn (all, prior) => { ${line} return rewrite; };`);
})();
function database(disk) {
  const later = f => setTimeout(f, 0);
  const db = { transaction: () => {
    const tx = { objectStore: () => ({
      get: k => { const q = {}; later(() => { q.result = structuredClone(disk.get(k)); q.onsuccess(); }); return q; },
      put: (v, k) => { disk.set(k, structuredClone(v)); later(() => tx.oncomplete()); },
      delete: k => { disk.delete(k); later(() => tx.oncomplete()); },
    }) };
    return tx;
  } };
  globalThis.indexedDB = { open: () => { const r = {}; later(() => { r.result = db; r.onsuccess(); }); return r; } };
}

test('a kept change that cannot be merged stays on the device; the good ones are taken and the start goes on', async t => {
  t.after(() => { delete globalThis.indexedDB; });
  const disk = new Map([['app:journal2:u1', { layers: { 'dev.one': { n: 5, base: { v: 1 }, docs: [
    { key: 'deck/a', coll: 'deck', id: 'a', body: { id: 'a', due: '2027-01-01', v: 1 }, n: 3 },
    { key: 'deck/cards-b', coll: 'deck', id: 'cards-b', body: { id: 'cards-b', kind: 'cards', __json: '{"cards":{}}' }, n: 4 }, // (reads well; merging it throws, below)
    { key: 'deck/c', coll: 'deck', id: 'c', body: { __json: '{cut off' }, n: 5 }, // (it cannot even be read)
    { key: 'deck/d', coll: 'deck', id: 'd', n: 5 },
  ] } }, took: {} }]]);
  database(disk);
  const W = world(DB()), A = W.device();
  const a = await start(A);
  const layers = await a.S.journalLoad(500);
  assert.ok(layers, 'read');
  assert.ok(layers.every(l => a.S.layerEpoch(l) === 0));
  const all = { meta: { v: 1 }, deck: [{ id: 'cards-b', kind: 'cards', __json: '{cut' }] }, error = console.error;
  console.error = () => {};
  try { appJournal(keepDays, a.S, MG)(all, layers); } finally { console.error = error; }
  assert.deepEqual(all.deck.map(d => d.id), ['cards-b', 'a']);
  a.S.journalTaken(); await sleep(200);
  const left = [...A.ls].filter(([k]) => k.startsWith('ctJbad:')).flatMap(([, v]) => JSON.parse(v));
  assert.deepEqual(left.map(j => j.id).sort(), ['c', 'cards-b', 'd']);
  assert.deepEqual(Object.keys((disk.get('app:journal2:u1') || { layers: {} }).layers), [], 'the layer itself is done with');
  const again = await start(A);
  assert.equal(await again.S.journalLoad(500), null, 'and it is not tried at every start');
});

test('unreadable settings in the journal do not stop the start', async t => {
  t.after(() => { delete globalThis.indexedDB; });
  database(new Map([['app:journal2s:u1', { 'dev.two': { n: 7, base: { v: 1 }, body: { __json: '{cut' } } }]]));
  const W = world(DB()), A = W.device();
  const a = await start(A);
  const layers = await a.S.journalLoad(500);
  assert.ok((layers || []).every(l => a.S.layerEpoch(l) === 0));
  a.S.journalTaken(); await sleep(200);
  assert.ok([...A.ls].some(([k]) => k.startsWith('ctJbad:')));
});

test('both the settings and their first spare unreadable: the next spare number, no endless transactions', async t => {
  t.after(() => { delete globalThis.indexedDB; });
  database(new Map());
  const W = world(DB()), A = W.device();
  const a = await start(A);
  await a.S.saveMeta({ v: 1, acks: {}, xp: { total: 1 } }); assert.ok(await until(() => W.server.get(ROOT).xp?.total === 1));
  for (const p of [ROOT, ROOT + '~2']) W.server.set(p, { __json: '{cut' });
  A.tx = 0;
  await a.S.saveMeta({ v: 1, acks: {}, xp: { total: 2 } }); await sleep(300);
  assert.ok(A.tx < 10, A.tx + ' transactions');
  assert.match(JSON.stringify(W.server.get(ROOT + '~3') || {}), /"total":2/);
  assert.equal(W.server.get(ROOT).__json, '{cut');
  for (let n = 3; n <= 9; n++) W.server.set(`${ROOT}~${n}`, { __json: '{cut' });
  A.tx = 0;
  let said = null; a.S.onSaveState((n, e) => { said = e; });
  await a.S.saveMeta({ v: 1, acks: {}, xp: { total: 3 } }); await sleep(300);
  assert.ok(A.tx > 0 && A.tx < 10, A.tx + ' transactions'); assert.ok(said, 'said as not saved');
  for (let n = 2; n <= 9; n++) assert.equal(W.server.get(`${ROOT}~${n}`).__json, '{cut');
});

test('his own openings damaged a second time: what was set aside the first time stays', async () => {
  const W = world({ ...DB(), [DECK('own-white')]: { id: 'own-white', kind: 'own', v: 1, last: 1, lines: { x: 5 }, ans: {}, setAside: { lines: { first: 1, x: 'earlier' } } } });
  const A = W.device(), a = await start(A);
  const put = last => a.S.put('deck', 'own-white', { id: 'own-white', kind: 'own', last, lines: { y: { m: 'e4', at: last } }, ans: {} });
  const aside = () => { const d = W.server.get(DECK('own-white')); return (d.__json ? JSON.parse(d.__json) : d).setAside; };
  await put(2); await sleep(100);
  assert.deepEqual(aside().lines, { first: 1, x: 'earlier', 'x~2': 5 });
  await put(3); await sleep(100); // (the page's copy holds no setAside at all)
  assert.deepEqual(aside().lines, { first: 1, x: 'earlier', 'x~2': 5 });
});
