// A game typed in by hand on two devices (js/otb.js): typing it again never replaces the finished copy another device made, a deleted one does not
// come back, and nothing saves it once it is gone. js/store.js runs here, one copy and one device database per page, with a stand-in for js/fb.js;
// app.js's own functions for it run too. The games here are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as OTB from '../js/otb.js';
import * as MG from '../js/merge.js';
const { mergeMeta, DEL_KEPT = 200 } = MG;
import { savePendingGame, newestFirst } from '../js/sync.js';
import { Chess } from '../lib/chess.js';

const ROOT = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');
const dir = mkdtempSync(join(tmpdir(), 'otbsync-'));
writeFileSync(join(dir, 'store.mjs'), read('js/store.js')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb; const indexedDB = globalThis.__idb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('js/' + f, ROOT)}'`));
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const later = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...args) => { const t = later(f, ms, ...args); if (ms >= 1000) t.unref(); return t; };
const clone = x => (x === undefined ? undefined : structuredClone(x));
const tick = () => new Promise(r => setTimeout(r, 30));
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
const server = new Map();
const unavailable = () => Object.assign(new Error('offline'), { code: 'unavailable' });
const snap = d => ({ exists: d !== undefined, data: () => clone(d), metadata: { pending: false, fromCache: false } });
const fbFor = who => {
  const write = (path, body) => { if (body === undefined) server.delete(path); else server.set(path, clone(body)); };
  // (offline, a plain write waits in the SDK and is sent when the device is back, whatever is there by then)
  const plain = (path, body) => new Promise(done => { const send = () => { write(path, body); done(); }; if (who.offline) who.queue.push(send); else setTimeout(send, 5); });
  const ref = path => ({
    path,
    get: async () => { if (who.offline) throw unavailable(); return snap(server.get(path)); },
    set: body => plain(path, clone(body)),
    delete: () => plain(path, undefined),
    transact: async decide => {
      await tick();
      if (who.offline) throw unavailable();
      const data = clone(server.get(path) ?? null), body = decide(data);
      if (!body) return { data, wrote: false };
      write(path, body);
      return { data, wrote: true };
    },
    collection: c => { const q = { doc: id => ref(`${path}/${c}/${id}`), where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) }; return q; },
  });
  return { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref }, waitForPendingWrites: async () => { while (who.queue.length) await tick(); }, bulkSet: async () => {} };
};

// app.js's own functions, cut out of it and run over this page's names
const app = read('js/app.js');
function cut(start) {
  const a = app.indexOf(start);
  if (a < 0) return '';
  const eol = app.indexOf('\n', a), line = app.slice(a, eol);
  return line.endsWith('{') ? app.slice(a, app.indexOf('\n}\n', a) + 3) : app.slice(a, eol + 1);
}
const APP_FNS = ['const typedGone', 'function markTyped(', 'function reviewTyped(', 'function forgetTyped(', 'function deleteTyped(', 'function undoDelete(', 'const keepGame = g => (S.', 'store.refuseWrites(',
  'function finishGame(', 'function takeTheirs(', 'function adoptStored(', 'async function queueWaiting(', 'store.onFinishedElsewhere('];

let n = 0;
async function device(disk = new Map()) {
  const who = { offline: false, queue: [], on: [] };
  const listen = (e, f) => who.on.push([e, f]);
  globalThis.__fb = fbFor(who);
  globalThis.__idb = idbFor(disk);
  globalThis.window = { addEventListener: listen };
  globalThis.document = { visibilityState: 'visible', addEventListener: listen };
  const store = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  await store.open();
  await store.loadAll(); // (ready to write; the games are put in by the test)
  await store.journalLoad();
  delete globalThis.window; delete globalThis.document;
  const S = { meta: clone(server.get(APP)) ? store.unpackDoc(clone(server.get(APP))) : { v: 1 }, games: [], coachGames: [], queue: [], byId: {}, byRid: {}, cls: {}, labels: {}, labm: {}, skf: {}, reviews: {}, deck: {}, imported: new Set(), sync: { skip: new Map(), ready: null } };
  store.setBase(S.meta);
  const names = { S, store, ...OTB, sameTyped: OTB.findSame, routes: [], go: () => {}, route: () => {}, saveMeta: () => store.saveMeta(S.meta).catch(() => {}),
    enqueue: list => { for (const g of list) { g.pending = true; S.queue.push(g); savePendingGame(g, { putPending: (c, id, d) => store.putPending(c, id, d).catch(() => ({ deferred: true })), byId: S.byId, skip: S.sync.skip }); } },
    QK: { todo: new Set() }, REST: { q: new Set() }, gameDoc: g => ({ ...g }), addGame: g => { g.rid ||= OTB.ridOf(g.id); S.byId[g.id] = g; S.byRid[g.rid] = g; S.games.push(g); },
    CLSV: 1, LABV: 1, nameGames: () => {}, relabelLater: () => {}, setSkill: () => {}, finishXP: () => {}, caroCheckGames: () => {}, surpriseScan: () => {}, showTyped: () => {}, restCheck: () => {},
    savePending: g => savePendingGame(g, { putPending: (c, id, d) => store.putPending(c, id, d).catch(() => ({ deferred: true })), byId: S.byId, skip: S.sync.skip }) };
  const fns = new Function(...Object.keys(names), `${APP_FNS.map(cut).join('\n')}\nreturn {
    reviewTyped, finishGame: typeof finishGame === 'function' ? finishGame : null, queueWaiting: typeof queueWaiting === 'function' ? queueWaiting : null, deleteTyped: typeof deleteTyped === 'function' ? deleteTyped : null, undoDelete, keepGame: typeof keepGame === 'function' ? keepGame : null };`)(...Object.values(names));
  const online = async on => { who.offline = !on; if (!on) return; for (const send of who.queue.splice(0)) send(); for (const [e, f] of who.on) if (e === 'online') f(); for (let i = 0; i < 4; i++) await tick(); };
  // (back online, the page hears of it before the writes the SDK held are sent)
  const onlineEventFirst = async () => { who.offline = false; for (const [e, f] of who.on) if (e === 'online') f(); for (let i = 0; i < 4; i++) await tick(); for (const send of who.queue.splice(0)) send(); await settle(); };
  return { S, store, who, disk, online, onlineEventFirst, ...fns };
}

const ucis = text => { const c = new Chess(); return text.split(' ').map(s => c.move(s).lan); };
const MOVES = ucis('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O h3 a6 Re1 h6 Nbd2 Be6 Bxe6 fxe6 Nf1 Qe8');
const made = OTB.makeGame({ ucis: MOVES, color: 'w', outcome: 'won', opp: 'First Name', now: 1700000000 });
const GAME = `${APP}/games/${made.id}`, REVIEW = `${APP}/reviews/${made.id}`;
const doc = store => (server.has(GAME) ? store.unpackDoc(clone(server.get(GAME))) : null);
const finished = () => ({ ...made, v: 1, ev: made.san.map(() => ({ b: 'e2e4' })).concat({ b: null }) });
const reset = () => { server.clear(); server.set(APP, { v: 1 }); };
const settle = async () => { for (let i = 0; i < 8; i++) await tick(); };
const load = (d, g = finished()) => { const x = { ...g, rid: OTB.ridOf(g.id) }; d.S.games.push(x); d.S.byId[x.id] = x; d.S.byRid[x.rid] = x; return x; };

test('typing a game another device finished keeps its review and names: the finished copy is taken', async () => {
  reset(); server.set(GAME, finished());
  const b = await device();
  b.reviewTyped(MOVES, 'b', 'lost', '');
  await settle();
  const d = doc(b.store);
  assert.deepEqual([d.pending, d.opp, d.color, d.result, d.end, d.ev.length], [undefined, 'First Name', 'w', 'win', 1700000000, made.san.length + 1]);
  assert.equal(b.S.sync.skip.get(made.id).opp, 'First Name', 'the page is told to take the finished copy');
});

test('typed offline and sent later: still never over the finished copy, and a reload meanwhile does not lose it', async () => {
  reset();
  const b = await device();
  await b.online(false);
  b.reviewTyped(MOVES, 'b', 'lost', '');
  await settle();
  const after = await device(b.disk); // (the page was closed and opened again, still with no answer from the server)
  assert.deepEqual((await after.store.waitingGames()).map(g => [g.id, g.color]), [[made.id, 'b']]);
  server.set(GAME, finished()); // (the other device finished it meanwhile)
  await b.online(true);
  await settle();
  assert.equal(doc(b.store).opp, 'First Name');
  assert.equal(doc(b.store).pending, undefined);
});

test('a waiting game with no finished copy anywhere is saved, and leaves this device\'s list once it is dropped', async () => {
  reset();
  const b = await device();
  b.reviewTyped(MOVES, 'b', 'lost', 'Second Name');
  await settle();
  assert.equal(doc(b.store).pending, true);
  await b.store.dropWaiting(made.id);
  assert.deepEqual(await b.store.waitingGames(), []);
});

// the analysis of the waiting game ends on this device
const analyse = d => { const g = d.S.queue.shift(); delete g.pending; g.ev = finished().ev; d.finishGame(g, { scan: false }); return g; };

test('typed and analysed offline: the finished copy another device made stays, and this page takes it', async () => {
  reset();
  const b = await device();
  await b.online(false);
  b.reviewTyped(MOVES, 'b', 'lost', '');
  await settle();
  const g = analyse(b);
  await settle();
  g.deep = 1;
  await b.keepGame(g); // (a deeper check, saved while still offline)
  server.set(GAME, finished());
  await b.online(true);
  await settle();
  assert.deepEqual([doc(b.store).opp, doc(b.store).color, doc(b.store).result], ['First Name', 'w', 'win']);
  assert.equal(b.S.byId[made.id].opp, 'First Name');
  assert.deepEqual(b.S.games.map(x => x.id), [made.id]);
  assert.deepEqual(await b.store.waitingGames(), []);
});

test('analysed offline and the page closed: the next start has it, with what was saved of it since, and sends it', async () => {
  reset();
  const b = await device();
  await b.online(false);
  b.reviewTyped(MOVES, 'b', 'lost', 'Second Name');
  await settle();
  const g = analyse(b);
  await settle();
  g.deep = 1;
  await b.keepGame(g);
  await settle();
  const after = await device(b.disk);
  await after.queueWaiting();
  await settle();
  assert.equal(after.S.byId[made.id].opp, 'Second Name');
  assert.equal(after.S.queue.length, 0, 'not analysed again');
  assert.deepEqual([doc(after.store).opp, doc(after.store).pending, doc(after.store).deep], ['Second Name', undefined, 1]);
  assert.deepEqual(await after.store.waitingGames(), []);
});

test('a typed game analysed online is saved, finished, and what is saved of it later too', async () => {
  reset();
  const b = await device();
  b.reviewTyped(MOVES, 'b', 'lost', 'Second Name');
  await settle();
  const g = analyse(b);
  await settle();
  assert.deepEqual([doc(b.store).opp, doc(b.store).pending], ['Second Name', undefined]);
  g.deep = 1;
  await b.keepGame(g);
  await settle();
  assert.equal(doc(b.store).deep, 1);
  assert.deepEqual(await b.store.waitingGames(), []);
});

test('deleted and typed again offline: the held write waits for the delete, which would else remove it', async () => {
  reset(); server.set(GAME, finished());
  const a = await device();
  const g = load(a);
  await a.online(false);
  a.deleteTyped(g);
  await settle();
  a.reviewTyped(MOVES, 'b', 'lost', 'New Name');
  await settle();
  await a.onlineEventFirst();
  assert.deepEqual(doc(a.store) && [doc(a.store).pending, doc(a.store).opp, doc(a.store).color], [true, 'New Name', 'b']);
});

test('the game he just typed is analysed next, however old its date; the one under way goes on', () => {
  const q = () => [{ id: 'a', end: 200 }, { id: 'otb-x', end: 100 }, { id: 'c', end: 150 }];
  assert.deepEqual(newestFirst(q(), null, 'otb-x').map(g => g.id), ['otb-x', 'a', 'c']);
  const l = q();
  assert.deepEqual(newestFirst(l, l[2], 'otb-x').map(g => g.id), ['c', 'otb-x', 'a']);
  assert.deepEqual(newestFirst(q()).map(g => g.id), ['a', 'c', 'otb-x']);
});

test('a deleted typed game is not saved again by a device that still holds it', async () => {
  reset(); server.set(GAME, finished()); server.set(REVIEW, { id: made.id, v: 1, done: true });
  const a = await device(), b = await device();
  load(a); a.S.reviews[made.id] = { id: made.id, done: true };
  const held = load(b);
  a.deleteTyped(held);
  await settle();
  assert.ok(!server.has(GAME) && !server.has(REVIEW), 'deleted');
  b.S.meta = mergeMeta({ v: 1 }, b.S.meta, a.store.unpackDoc(clone(server.get(APP)))); // (heard)
  await b.keepGame(held);
  await b.store.put('games', made.id, finished());
  await b.store.put('reviews', made.id, { id: made.id, done: true });
  await b.store.putPending('games', made.id, finished());
  await settle();
  assert.ok(!server.has(GAME) && !server.has(REVIEW), 'still deleted');
});

test('Undo, and typing the game again, switch the mark off', async () => {
  reset(); server.set(GAME, finished());
  const a = await device();
  a.deleteTyped(load(a));
  await settle();
  assert.equal(OTB.isDeleted(a.S.meta, made.id), true);
  a.undoDelete();
  await settle();
  assert.equal(OTB.isDeleted(a.S.meta, made.id), false);
  assert.ok(server.has(GAME), 'saved again');
  a.deleteTyped(a.S.byId[made.id]);
  await settle();
  a.reviewTyped(MOVES, 'w', 'won', 'Third Name');
  await settle();
  assert.equal(OTB.isDeleted(a.S.meta, made.id), false);
  assert.equal(OTB.isDeleted(a.store.unpackDoc(clone(server.get(APP))), made.id), false, 'and the settings say so');
  assert.equal(doc(a.store).opp, 'Third Name');
});

test('a game is checked further only while it is in the games: keepGame writes nothing for one taken out', async () => {
  reset();
  const a = await device();
  const g = load(a);
  delete a.S.byId[g.id];
  await a.keepGame(g);
  await settle();
  assert.ok(!server.has(GAME));
});

test('the marks merge one by one, the newest wins, whatever the other side or the base say; there are at most DEL_KEPT', () => {
  const on = at => ({ at, off: false }), off = at => ({ at, off: true });
  const base = { otbDel: { 'otb-a': on(5), 'otb-b': on(5) } };
  const ours = { otbDel: { 'otb-a': on(5), 'otb-b': on(20), 'otb-c': on(1) } };
  const theirs = { otbDel: { 'otb-a': off(9), 'otb-b': off(9), 'otb-d': on(2) } };
  const want = { 'otb-a': off(9), 'otb-b': on(20), 'otb-c': on(1), 'otb-d': on(2) };
  for (const [x, y] of [[ours, theirs], [theirs, ours]]) for (const b of [base, null]) assert.deepEqual(mergeMeta(b, x, y).otbDel, want);
  assert.deepEqual(mergeMeta({}, {}, theirs).otbDel, theirs.otbDel);
  const many = from => ({ otbDel: Object.fromEntries(Array.from({ length: DEL_KEPT }, (_, i) => [`otb-${from + i}`, on(from + i)])) });
  const merged = mergeMeta({}, many(0), many(1000)).otbDel;
  assert.equal(Object.keys(merged).length, DEL_KEPT);
  assert.ok(merged['otb-1000'] && !merged['otb-0'], 'the newest are kept');
});

test('only a typed game can be marked: no mark hides a game from a site', () => {
  const meta = {};
  OTB.markDeleted(meta, '12345', false, 10);
  OTB.markDeleted(meta, 'li-abc', false, 10);
  assert.equal(meta.otbDel, undefined);
  assert.equal(OTB.isDeleted({ otbDel: { 12345: { at: 1, off: false } } }, '12345'), false);
  OTB.markDeleted(meta, made.id, true, 5); // (typed, and never deleted: nothing to say)
  assert.equal(meta.otbDel, undefined);
  OTB.markDeleted(meta, made.id, false, 10);
  assert.equal(OTB.isDeleted(meta, made.id), true);
  OTB.markDeleted(meta, made.id, true, 3); // (this device's clock is behind the one that marked it)
  assert.equal(OTB.isDeleted(meta, made.id), false);
  assert.equal(meta.otbDel[made.id].at, 11);
});
