// js/store.js: a device database (IndexedDB 'ct-cache') that answers late, or never, holds no start up, and no unsent change is lost or
// overwritten: the record from before the start is not written over before it is read, and what a start did not take in time stays as a layer.
// store.js itself runs here, with a stand-in for js/fb.js and for IndexedDB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'journal-'));
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('../js/' + f, import.meta.url)}'`);
assert.ok(!/from '\.|import \* as fb/.test(code));
const file = join(dir, 'store.mjs');
writeFileSync(file, code);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const ref = () => ({ set: async () => {}, delete: async () => {}, collection: () => ({ doc: ref }) });
globalThis.__fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref } };
const KEY = 'app:journal:u1';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// disk: what is kept. The database opens when answer() is called.
function database(disk) {
  let answer;
  const opened = new Promise(r => { answer = r; });
  const later = f => setTimeout(f, 0);
  const db = { transaction: () => {
    const tx = { objectStore: () => ({
      get: k => { const q = {}; later(() => { q.result = structuredClone(disk.get(k)); q.onsuccess(); }); return q; },
      put: (v, k) => { disk.set(k, structuredClone(v)); later(() => tx.oncomplete()); },
    }) };
    return tx;
  } };
  globalThis.indexedDB = { open: () => { const r = {}; opened.then(() => { r.result = db; r.onsuccess(); }); return r; } };
  return { answer };
}
// one start of the app, signed in, its writes held (as while a start still merges)
let n = 0;
async function start(disk) {
  const idb = database(disk), S = await import(pathToFileURL(file).href + '?start=' + ++n);
  S.importBackupMemory({}); await S.open(); // (ready, then the database mode)
  return { S, ...idb };
}
const setting = body => JSON.parse(body.p ?? 'null') ?? body;
const yesterday = () => new Map([[KEY, { base: { goal: 1 }, docs: [{ key: 'deck/a', coll: 'deck', id: 'a', body: { due: 1 } }] }]]);
const keys = layer => layer.docs.map(d => d.key);

test('answers in time: the record is taken, and goes once its writes are done', async () => {
  const disk = yesterday(), { S, answer } = await start(disk);
  answer();
  const got = await S.journalLoad(500);
  assert.deepEqual(got.map(keys), [['deck/a']]);
  assert.deepEqual(got[0].base, { goal: 1 });
  S.journalDrop('deck/a');
  await sleep(400);
  assert.equal(disk.get(KEY), null);
});

test('answers late: the start goes on, nothing is written over the record, and its changes are kept beside this start\'s own', async () => {
  const disk = yesterday(), before = structuredClone(disk.get(KEY)), { S, answer } = await start(disk);
  const t = Date.now();
  assert.equal(await S.journalLoad(60), null);
  assert.ok(Date.now() - t < 1000);
  S.holdWrites({ goal: 2 });
  S.saveMeta({ goal: 3 });
  await sleep(450); // (past the journal's own 300 ms)
  assert.deepEqual(disk.get(KEY), before, 'not read yet: not written');
  answer();
  await sleep(50);
  const rec = disk.get(KEY);
  assert.deepEqual(keys(rec), ['meta']);
  assert.deepEqual(rec.older.map(keys), [['deck/a']]);
  assert.deepEqual(rec.older[0].base, { goal: 1 });

  // the next start reads both, the older first
  const next = await start(disk);
  next.answer();
  const got = await next.S.journalLoad(500);
  assert.deepEqual(got.map(keys), [['deck/a'], ['meta']]);
  assert.equal(setting(got[1].docs[0].body).goal, 3);
  assert.ok(next.S.journalHas('deck/a') && next.S.journalHas('meta'));
});

test('answers late in a start that changed nothing but the base: the older record is still there', async () => {
  const disk = yesterday(), { S, answer } = await start(disk);
  assert.equal(await S.journalLoad(30), null);
  S.setBase({ goal: 9 });
  await sleep(400);
  answer(); await sleep(50);
  const next = await start(disk); next.answer();
  assert.deepEqual((await next.S.journalLoad(500)).map(keys), [['deck/a']]);
});

test('never answers: the start goes on and the record stays as it was', async () => {
  const disk = yesterday(), before = structuredClone(disk.get(KEY)), { S } = await start(disk);
  assert.equal(await S.journalLoad(30), null);
  S.holdWrites({ goal: 2 }); S.saveMeta({ goal: 3 });
  assert.equal(await S.journalFlush(50), false);
  assert.equal(await S.cacheGet('scout', 30), null);
  assert.equal(await S.cachePut('scout', 1, 30), false);
  await sleep(350);
  assert.deepEqual(disk.get(KEY), before);
});
