// Every account shares one day's allowance of writes, so settings written with nobody there are limited (js/store.js, FREE_WRITES and IDLE_WAITS).
// store.js runs here, one copy and one device database per page, on a clock the test moves: hours of waiting take no time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');

// the clock
let now = Date.UTC(2026, 0, 10, 12), seq = 0;
const timers = new Map();
globalThis.setTimeout = (f, ms = 0, ...args) => { timers.set(++seq, { at: now + ms, f, args }); return seq; };
globalThis.clearTimeout = id => timers.delete(id);
Date.now = () => now;
const flush = () => new Promise(r => setImmediate(r));
async function advance(ms) {
  const end = now + ms;
  for (;;) {
    await flush();
    let next = null;
    for (const [id, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [id, t];
    if (!next) break;
    timers.delete(next[0]);
    now = Math.max(now, next[1].at);
    next[1].f(...next[1].args);
  }
  now = end; await flush();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
// (what a page start does needs the clock moved while it is waited for)
async function run(p) { let done = false, out, err; p.then(v => { done = true; out = v; }, e => { done = true; err = e; }); while (!done) await advance(50); if (err) throw err; return out; }

// the page's own listeners (a tap, a key)
const heard = [];
globalThis.window = { addEventListener: (e, f) => heard.push([e, f]) };
globalThis.document = { addEventListener: () => {}, visibilityState: 'visible' };

const dir = mkdtempSync(join(tmpdir(), 'idle-'));
writeFileSync(join(dir, 'store.mjs'), read('js/store.js')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb; const indexedDB = globalThis.__idb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('js/' + f, ROOT)}'`));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const clone = x => (x === undefined ? undefined : structuredClone(x));
const idbFor = disk => ({ open: () => {
  const req = {};
  setTimeout(() => {
    req.result = { transaction: () => {
      const tx = {};
      tx.objectStore = () => ({ get: k => { const q = {}; setTimeout(() => { q.result = clone(disk.get(k)); q.onsuccess?.(); }); return q; }, put: (v, k) => { disk.set(k, clone(v)); } });
      setTimeout(() => setTimeout(() => tx.oncomplete?.()));
      return tx;
    } };
    req.onsuccess();
  });
  return req;
} });

const APP = 'users/u1/data/app';
const server = new Map(), watchers = new Set();
let writes = 0; // settings documents written
function write(path, body) {
  server.set(path, clone(body));
  if (path === APP) writes++;
  for (const x of watchers) if (x.path === path) setTimeout(() => x.next(snap(server.get(path))), 20);
}
const snap = d => ({ exists: d !== undefined, data: () => clone(d), metadata: { pending: false, fromCache: false } });
const ref = path => ({
  path,
  get: async () => snap(server.get(path)),
  getCached: async () => { throw new Error('no copy'); },
  set: async body => { await wait(5); write(path, body); },
  delete: async () => { server.delete(path); },
  watch: next => { const x = { path, next }; watchers.add(x); if (server.has(path)) setTimeout(() => next(snap(server.get(path))), 5); return () => watchers.delete(x); },
  transact: async decide => {
    await wait(30);
    const data = clone(server.get(path) ?? null), body = decide(data);
    if (!body) return { data, wrote: false };
    write(path, body);
    return { data, wrote: true };
  },
  collection: c => { const q = { doc: id => ref(`${path}/${c}/${id}`), where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) }; return q; },
});
const fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref }, waitForPendingWrites: async () => {}, bulkSet: async () => {} };

const START = { v: 1, xp: { total: 0, day: 'd', today: 0 } };
function reset() { server.clear(); watchers.clear(); timers.clear(); heard.length = 0; writes = 0; server.set(APP, clone(START)); }
let n = 0;
async function page() {
  globalThis.__fb = fb;
  const disk = new Map();
  globalThis.__idb = idbFor(disk);
  const S = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  await run(S.open());
  const all = await run(S.loadAll());
  const p = { S, disk, meta: clone(all.meta) };
  await run(S.journalLoad());
  S.setBase(p.meta);
  p.tap = () => { for (const [e, f] of heard) if (e === 'pointerdown') f(); };
  return p;
}
const save = p => { p.meta.xp.total++; return p.S.saveMeta(p.meta); };
const stored = p => p.S.unpackDoc(clone(server.get(APP))).xp.total;
const MIN = 60e3, HOUR = 3600e3;

test('one page that writes again and again with nobody there: under 15 writes in an hour, and the last state still gets there', async () => {
  reset();
  const a = await page();
  for (let i = 0; i < 360; i++) { save(a); await advance(10e3); }
  assert.ok(writes < 15 && writes >= 5, `${writes} writes in an hour`);
  const before = writes;
  for (let i = 0; i < 360; i++) { save(a); await advance(10e3); }
  assert.ok(writes - before <= 5, `${writes - before} in the second hour`);
  await advance(15 * MIN);
  assert.equal(stored(a), 720, 'kept and sent, however long it waited');
  assert.equal(a.S.unsaved(), 0);
});

test('two pages that answer each other for ever: a handful of writes an hour', async () => {
  reset();
  const a = await page(), b = await page();
  for (const p of [a, b]) { p.S.onMetaMoved(rebase => { p.meta = rebase(p.meta); save(p); }); p.S.listen(); }
  await advance(1000);
  writes = 0;
  save(a);
  await advance(HOUR);
  assert.ok(writes >= 10 && writes <= 24, `${writes} writes in an hour`);
  const before = writes;
  await advance(HOUR);
  assert.ok(writes - before <= 9, `${writes - before} in the second hour`);
});

test('a tap or a key ends the wait at once, and what waits is kept on the device meanwhile', async () => {
  reset();
  const a = await page();
  assert.ok(heard.some(([e]) => e === 'pointerdown') && heard.some(([e]) => e === 'keydown'));
  for (let i = 0; i < 7; i++) { save(a); await advance(1000); }
  assert.equal(stored(a), 5, 'five go at once, then they wait');
  assert.equal(a.S.unsaved(), 1);
  const kept = [], find = x => { if (x?.body) kept.push(a.S.unpackDoc(x.body).xp?.total); else if (x && typeof x === 'object') Object.values(x).forEach(find); };
  [...a.disk.values()].forEach(find);
  assert.ok(kept.includes(7), `on the device: ${kept}`);
  a.tap();
  await advance(1000);
  assert.equal(stored(a), 7);
  assert.equal(a.S.unsaved(), 0);
});

test('a player who taps and answers is never made to wait', async () => {
  reset();
  const a = await page();
  for (let i = 1; i <= 60; i++) { a.S.touched(); save(a); await advance(1000); assert.equal(stored(a), i); }
  assert.equal(writes, 60);
});

test('a restore is not held back, and tree cards saved without input go with the settings, none lost', async () => {
  reset();
  const a = await page();
  a.S.onDeckSave(() => save(a));
  for (let i = 0; i < 7; i++) { save(a); await advance(1000); }
  const cards = `${APP}/deck/cards-t`;
  a.S.putCards('t', { one: { due: '2026-01-11', reps: 1, last: now, learnedAt: now } });
  await advance(10e3);
  assert.ok(!server.has(cards), 'it waits for its settings');
  await advance(20 * MIN);
  assert.ok(server.has(cards), 'and both go when the wait is over, with nobody there');
  assert.equal(a.S.unsaved(), 0);
  for (let i = 0; i < 3; i++) { save(a); await advance(1000); }
  await run(a.S.importBackup({ app: 'chess-trainer', meta: { v: 1, xp: { total: 500, day: 'd', today: 0 } }, games: [], reviews: [], deck: [] }));
  assert.equal(stored(a), 500);
});
