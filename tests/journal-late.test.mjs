// js/store.js: a device database (IndexedDB 'ct-cache') that answers late, or never, holds no start up, and no unsent change is lost or
// overwritten: each page keeps its own layer and changes the record only in one transaction, and a layer goes only when the app has merged and written
// it. store.js itself runs here, with a stand-in for js/fb.js and for IndexedDB. (tests/journal-proof.test.mjs: whole histories, merged by app.js.)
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

const ref = () => ({ get: async () => ({ exists: false }), set: async () => {}, delete: async () => {}, collection: () => ({ doc: ref }) });
globalThis.__fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref } };
const KEY = 'app:journal:u1', KEY2 = 'app:journal2:u1'; // (KEY: the one record older versions of the app kept)
const KEY3 = 'app:journal2s:u1'; // (the settings' part, beside the layers)
const mine = disk => Object.values((disk.get(KEY2) || { layers: {} }).layers);
const unsent = disk => Object.values(disk.get(KEY3) || {}).filter(e => e.body);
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
  await sleep(400);
  assert.ok(disk.get(KEY), 'not merged yet: it stays');
  S.journalTaken();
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
  assert.equal(disk.get(KEY2), undefined);
  answer();
  await sleep(50);
  assert.deepEqual(disk.get(KEY), before, 'the older record is as it was');
  assert.deepEqual(unsent(disk).map(e => setting(e.body).goal), [3]);

  // the next start reads both, the older first
  const next = await start(disk);
  next.answer();
  const got = await next.S.journalLoad(500);
  assert.deepEqual(got.map(keys), [['deck/a'], ['meta']]);
  assert.deepEqual(got[0].base, { goal: 1 });
  assert.equal(setting(got[1].docs[0].body).goal, 3);
  next.S.journalTaken();
  await sleep(400);
  assert.equal(disk.get(KEY), null);
  assert.deepEqual(mine(disk), []);
  assert.deepEqual(unsent(disk), []);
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

test('two pages keep their changes side by side; one merged while still open keeps only what it wrote since', async () => {
  const disk = new Map();
  const open = async () => { const x = await start(disk); x.answer(); await x.S.journalLoad(500); return x; };
  const a = await open(), b = await open();
  const held = S => { S.holdWrites({ goal: 1 }); return S; };
  held(a.S).put('deck', 'a', { id: 'a', due: 1 });
  held(b.S).put('deck', 'b', { id: 'b', due: 2 });
  await sleep(450);
  assert.deepEqual(mine(disk).map(keys).sort(), [['deck/a'], ['deck/b']]);
  const c = await open(); // (merges both)
  await sleep(10);
  a.S.put('deck', 'a2', { id: 'a2', due: 3 }); // a is still open and writes again before c has written
  await sleep(450);
  c.S.journalTaken();
  await sleep(450);
  assert.deepEqual(mine(disk).map(keys), [['deck/a2']]);
  a.S.put('deck', 'a3', { id: 'a3', due: 4 });
  await sleep(450);
  assert.deepEqual(mine(disk).map(keys), [['deck/a2', 'deck/a3']], 'what was merged does not come back with its next write');
});

test('the proofs of delivery stay small, and a device left alone keeps its latest', async () => {
  const { S } = await start(new Map());
  const acks = { 'phone.x': 1 };
  for (let i = 0; i < 40; i++) acks['desk.' + i] = 100 + i;
  const kept = S.pruneAcks(acks);
  assert.equal(Object.keys(kept).length, S.ACK_SESSIONS + 1);
  assert.ok(kept['phone.x'] === 1 && kept['desk.39'] === 139 && !kept['desk.0']);
  // the clock went back: this page's number is the lowest of all, and it is still the one its unheard write is known by
  assert.equal(S.pruneAcks({ ...acks, [S.SESSION.split('.')[0] + '.newer']: 500, [S.SESSION]: 0.5 })[S.SESSION], 0.5);
});

test('a backup brings no proofs of delivery with it: they speak of writes to the database it came from', async () => {
  const data = () => ({ meta: { goal: 2, acks: { 'd.a': 5 }, dels: { gone: 6 } }, deck: { a: { id: 'a', due: '2027-01-01', wt: 7 } } });
  const proofs = d => ['acks', 'dels', 'wt'].filter(k => k in d);
  const S = await import(pathToFileURL(file).href + '?backup=memory');
  const got = S.importBackupMemory(data());
  assert.deepEqual([got.meta.goal, proofs(got.meta), proofs(got.deck[0])], [2, [], []]);
  const wrote = [];
  globalThis.__fb.bulkSet = async (path, docs) => { wrote.push(...docs.map(d => d[1])); };
  globalThis.__fb.db.doc = () => ({ ...ref(), set: async b => { wrote.push(b); } });
  const again = await import(pathToFileURL(file).href + '?backup=db');
  again.importBackupMemory({}); await again.open(); await again.importBackup(data());
  globalThis.__fb.db.doc = ref;
  assert.equal(wrote.length, 2);
  assert.deepEqual(wrote.flatMap(proofs), []);
});

// (a start that rewrites a card document while it releases its writes: e2e/gaps.mjs reads it as packed)
test('a card document rewritten when the held writes are released stays packed, and keeps its write number', async () => {
  const wrote = [], real = globalThis.__fb.db.doc;
  const doc = path => ({ set: async b => { wrote.push([path, structuredClone(b)]); }, delete: async () => {}, collection: c => ({ doc: id => doc(`${path}/${c}/${id}`) }) });
  globalThis.__fb.db.doc = doc;
  try {
    const { S, answer } = await start(new Map());
    answer();
    await S.journalLoad(500);
    S.holdWrites({});
    S.putCards('white', { a: { S: 1 } });
    S.releaseWrites((coll, id) => (coll === 'deck' ? { ...S.packCards('white', { a: { S: 1 }, b: { S: 2 } }), v: S.SCHEMA } : null));
    await sleep(50);
    const [, body] = wrote.find(([p]) => p.endsWith('deck/cards-white'));
    assert.deepEqual(JSON.parse(body.__json).cards, { a: { S: 1 }, b: { S: 2 } });
    assert.ok(body.wt > 0 && !body.cards);
    assert.equal(S.unpackDoc(body).wt, body.wt, 'read back, it still says which write made it');
  } finally { globalThis.__fb.db.doc = real; }
});

// (a full localStorage takes no new entry, but a shorter one over an old one: that is how the word "taken" gets there)
test('full localStorage: work taken over into the database is not left there to be applied again', async () => {
  const kept = new Map();
  let full = false;
  globalThis.localStorage = {
    getItem: k => kept.get(k) ?? null,
    setItem: (k, v) => { if (full && v.length > (kept.get(k) || '').length) throw new Error('QuotaExceededError'); kept.set(k, v); },
    removeItem: k => { kept.delete(k); }, key: i => [...kept.keys()][i] ?? null, get length() { return kept.size; },
  };
  try {
    const disk = new Map(), a = await start(disk);
    a.answer(); await a.S.journalLoad(500);
    a.S.holdWrites({ goal: 1 }); a.S.saveMeta({ goal: 3 });
    await sleep(400);
    full = true;
    const b = await start(disk);
    b.answer();
    assert.deepEqual((await b.S.journalLoad(500)).map(keys), [['meta']]);
    b.S.holdWrites({ goal: 1 }); b.S.saveMeta({ goal: 3 }); b.S.journalTaken(); // (merged by the app)
    await sleep(400);
    assert.deepEqual(unsent(disk).map(e => setting(e.body).goal), [3], 'once, in the taker\'s');
    const c = await start(disk); // (its database does not answer)
    assert.deepEqual([...(await c.S.journalLoad(30)) || []].flatMap(keys), []);
  } finally { delete globalThis.localStorage; }
});
