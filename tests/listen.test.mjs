// The settings are written whole, so an open page listens to them (js/store.js listen): what another device saves is merged in before the next save,
// and a write of a page that has heard nothing lately asks the server first. store.js itself runs here, one copy per device, with a stand-in for
// js/fb.js; what app.js does with a heard version is the few lines of `device` below (heardMeta).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mergeMeta, apartFrom } from '../js/merge.js';
import { keepDays } from '../js/day.js';

const dir = mkdtempSync(join(tmpdir(), 'listen-'));
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('../js/' + f, import.meta.url)}'`);
writeFileSync(join(dir, 'store.mjs'), code);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

// (store.js's long time limits are not waited for once the tests are over)
const later = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...args) => { const t = later(f, ms, ...args); if (ms >= 1000) t.unref(); return t; };
// the device's database, as far as store.js needs it (the look before a write is only made where the journal can keep the write meanwhile)
const disk = new Map();
globalThis.indexedDB = { open: () => {
  const req = {};
  setTimeout(() => {
    req.result = { transaction: () => {
      const tx = {};
      tx.objectStore = () => ({ get: k => { const q = {}; setTimeout(() => { q.result = disk.get(k); q.onsuccess?.(); }); return q; }, put: (v, k) => { disk.set(k, structuredClone(v)); } });
      setTimeout(() => setTimeout(() => tx.oncomplete?.()));
      return tx;
    } };
    req.onsuccess();
  });
  return req;
} };
const APP = 'users/u1/data/app';
const clone = x => structuredClone(x);
const tick = () => new Promise(r => setTimeout(r, 20));
// the server: documents, the listeners on them, and (hold) writes on their way, delivered one by one
const server = new Map(), watchers = new Set();
let queue = [], hold = false, writes = 0, reads = 0, deafReads = false;
const snap = (path, d, pending = false, fromCache = false) => ({ exists: d !== undefined, data: () => clone(d), metadata: { pending, fromCache } });
function deliver(w) {
  server.set(w.path, w.body); writes++;
  for (const x of watchers) if (x.path === w.path && !x.who.deaf) x.next(snap(w.path, server.get(w.path), queue.some(q => q.who === x.who && q.path === w.path)));
  w.done();
}
const flush = async () => { while (queue.length) { deliver(queue.shift()); await tick(); } };
const fbFor = who => {
  const ref = path => ({
    path,
    get: async () => { if (who.noGet) throw Object.assign(new Error('offline'), { code: 'unavailable' }); reads++; return snap(path, server.get(path)); },
    getCached: async () => { throw new Error('no copy'); },
    set: body => new Promise(done => { const w = { path, body: clone(body), done, who }; if (hold) queue.push(w); else queueMicrotask(() => deliver(w)); }),
    delete: async () => { server.delete(path); },
    watch: next => { const x = { path, next, who }; watchers.add(x); if (!who.deaf && server.has(path)) queueMicrotask(() => next(snap(path, server.get(path)))); return () => watchers.delete(x); },
    collection: c => { const q = { doc: id => ref(`${path}/${c}/${id}`), where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) }; return q; },
  });
  return { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref } };
};
function reset() {
  server.clear(); watchers.clear(); disk.clear(); queue = []; hold = false; writes = 0; reads = 0;
  server.set(APP, { v: 1, xp: { total: 100 }, puz: { rating: 1200, games: 10, solved: 5 } });
}
let n = 0;
// one open page: the settings it holds (meta) and what it does with a heard version
async function device({ deaf = false, listen = true } = {}) {
  const who = { deaf, noGet: false, heard: 0 };
  globalThis.__fb = fbFor(who);
  const S = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  await S.open();
  const all = await S.loadAll();
  const d = { S, who, meta: clone(all.meta) };
  await S.journalLoad();
  S.setBase(d.meta);
  if (listen) S.listen((theirs, base, { behind }) => {
    who.heard++;
    d.meta = keepDays(mergeMeta(base, d.meta, theirs, apartFrom(base, d.meta, theirs, S.SESSION)), [d.meta, theirs]);
    if (behind) S.saveMeta(d.meta);
  });
  await tick();
  return d;
}
// one puzzle answered
const answer = (d, rating = 5) => {
  const m = d.meta;
  m.xp.total += 10; m.puz.games++; m.puz.solved++; m.puz.rating += rating;
  return d.S.saveMeta(m);
};
const stored = d => d.S.unpackDoc(clone(server.get(APP)));
const counts = m => ({ xp: m.xp.total, games: m.puz.games, solved: m.puz.solved });

test('this page\'s own save coming back is not heard, and hearing writes nothing', async () => {
  reset();
  const phone = await device(), pc = await device();
  await answer(phone); await tick();
  assert.equal(phone.who.heard, 0);
  assert.equal(pc.who.heard, 1);
  assert.equal(writes, 1, 'the computer only took it in');
  assert.deepEqual(counts(pc.meta), counts(phone.meta));
});

test('a snapshot from the device\'s copy, or with a write still on its way, is not heard', async () => {
  reset();
  const pc = await device();
  const other = { ...clone(server.get(APP)), xp: { total: 500 } };
  for (const x of watchers) { x.next(snap(APP, other, true)); x.next(snap(APP, other, false, true)); }
  assert.equal(pc.who.heard, 0);
  assert.equal(pc.meta.xp.total, 100);
});

for (const [first, second] of [['phone', 'computer'], ['computer', 'phone']]) {
  test(`${first} answers three, then ${second} one: the save carries all four`, async () => {
    reset();
    const a = await device(), b = await device();
    for (let i = 0; i < 3; i++) { await answer(a); await tick(); }
    await answer(b, -7); await tick();
    assert.deepEqual(counts(stored(a)), { xp: 140, games: 14, solved: 9 });
    assert.equal(stored(a).puz.rating, 1208);
    assert.deepEqual(counts(a.meta), counts(b.meta));
    assert.equal(writes, 4, 'no answer to an answer');
  });
}

test('both at once, the writes crossing: both are kept, and the writing stops', async () => {
  reset();
  const a = await device(), b = await device();
  hold = true;
  answer(a); answer(b); await tick();
  hold = false;
  await flush(); await tick(); await tick();
  assert.deepEqual(counts(stored(a)), { xp: 120, games: 12, solved: 7 });
  assert.deepEqual(counts(a.meta), { xp: 120, games: 12, solved: 7 });
  assert.deepEqual(counts(b.meta), { xp: 120, games: 12, solved: 7 });
  assert.equal(writes, 3, 'the two saves, and one putting back what the second wrote over');
});

test('an answer each on top of two writes that crossed: nothing is counted twice', async () => {
  reset();
  const a = await device(), b = await device();
  hold = true;
  answer(a); answer(b); await tick();
  deliver(queue.shift()); await tick(); // (the first save lands)
  deliver(queue.shift()); await tick(); // (the second, made without it, lands on top)
  answer(a); answer(b); await tick();
  hold = false;
  await flush(); await tick(); await tick();
  assert.deepEqual(counts(stored(a)), { xp: 140, games: 14, solved: 9 });
  assert.deepEqual(counts(a.meta), { xp: 140, games: 14, solved: 9 });
  assert.deepEqual(counts(b.meta), { xp: 140, games: 14, solved: 9 });
});

test('the merge after being offline adds two equal counts, and not one that arrived', () => {
  const base = { puz: { games: 10 }, acks: { pc: 1, phone: 1 } };
  const ours = { puz: { games: 11 }, acks: { pc: 2, phone: 1 } }, theirs = { puz: { games: 11 }, acks: { pc: 1, phone: 2 } };
  assert.equal(apartFrom(base, ours, theirs, 'pc'), true);
  assert.equal(mergeMeta(base, ours, theirs, true).puz.games, 12);
  assert.equal(apartFrom(base, ours, { ...theirs, acks: { pc: 2, phone: 2 } }, 'pc'), false);
  assert.equal(apartFrom(base, { ...ours, acks: { pc: 1, phone: 1 } }, theirs, 'pc'), false); // (nothing of this page's since the base)
  assert.equal(apartFrom(base, { ...ours, acks: { pc: 2, phone: 1, old: 3 } }, { ...theirs, acks: { pc: 1, phone: 2, old: 3 } }, 'pc'), false);
});

test('a listener that lags: the save asks the server first, one read, and carries both', async () => {
  reset();
  const phone = await device(), pc = await device({ deaf: true });
  for (let i = 0; i < 3; i++) { await answer(phone); await tick(); }
  reads = 0;
  await answer(pc); await tick();
  assert.equal(reads, 1);
  assert.deepEqual(counts(stored(pc)), { xp: 140, games: 14, solved: 9 });
  assert.equal(writes, 4);
});

test('a page that has just heard from the server does not ask before it writes', async () => {
  reset();
  const pc = await device();
  reads = 0;
  for (let i = 0; i < 5; i++) { await answer(pc); await tick(); }
  assert.equal(reads, 0);
});

test('a catch-up has just read the settings: the writes it lets go do not read them again', async () => {
  reset();
  const pc = await device({ deaf: true });
  pc.S.holdWrites(pc.S.serverBase());
  answer(pc);
  reads = 0;
  await pc.S.nothingNew(pc.S.serverBase(), {});
  pc.S.releaseWrites((coll, id, body) => body); await tick();
  assert.equal(reads, 1);
  assert.equal(stored(pc).puz.games, 11);
});

test('offline, the write goes as before: the look that fails does not hold it', async () => {
  reset();
  const pc = await device({ deaf: true });
  pc.who.noGet = true;
  await answer(pc); await tick();
  assert.equal(stored(pc).puz.games, 11);
});

test('a save written over by a page that never had it (an older app) is put back, once', async () => {
  reset();
  const loaded = clone(server.get(APP));
  const pc = await device();
  await answer(pc); await tick();
  // the older app: loaded before that save, writes its own answer over the whole document, with proofs of its own
  deliver({ path: APP, who: {}, done: () => {}, body: { ...loaded, xp: { total: 125 }, acks: { 'old.page': Date.now() } } });
  await tick(); await tick();
  assert.equal(stored(pc).xp.total, 135);
  assert.equal(stored(pc).puz.games, 11);
  assert.equal(writes, 3);
});

test('a drill\'s record with no answer in it (made by opening the drill) does not stand against the other device\'s', () => {
  const base = { xp: { total: 1 } };
  const real = { xp: { total: 1 }, puz: { rating: 1694, games: 3, solved: 3, seen: ['a'] } };
  const made = { xp: { total: 1 }, puz: { rating: 1650, games: 0, solved: 0, seen: [] } };
  assert.deepEqual(mergeMeta(base, made, real).puz, real.puz);
  assert.deepEqual(mergeMeta(null, made, real).puz, real.puz);
  // and the other way round it is still this device's answers that count
  assert.deepEqual(mergeMeta(base, real, made).puz, real.puz);
});

test('what a drill holds of the settings stays the same objects through a merge (app.js keepInPlace)', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const a = app.indexOf('function keepInPlace('), src = app.slice(a, app.indexOf('\n}\n', a) + 3);
  const keep = new Function('jcopy', `${src}return keepInPlace;`)(x => JSON.parse(JSON.stringify(x)));
  const meta = { puz: { rating: 1, seen: ['a'] }, mine: [{ id: 'x', n: 1 }], gone: 1 };
  const puz = meta.puz, seen = puz.seen, x = meta.mine[0];
  keep(meta, { puz: { rating: 2, seen: ['a', 'b'] }, mine: [{ id: 'y' }, { id: 'x', n: 2 }] });
  assert.equal(meta.puz, puz); assert.equal(puz.seen, seen); assert.equal(meta.mine[1], x);
  assert.deepEqual(meta, { puz: { rating: 2, seen: ['a', 'b'] }, mine: [{ id: 'y' }, { id: 'x', n: 2 }] });
});
