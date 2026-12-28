// The settings are one document, written whole. A save is a server transaction that merges onto what is there (js/store.js), and an open page listens,
// to show what another device did; it never writes because of what it heard. store.js itself runs here, one copy and one device database per page,
// with a stand-in for js/fb.js that behaves as the SDK does: a plain read of a listened document is answered from the listener's view, a transaction
// reads the server, commits only over what it read and leaves the local copy alone. app.js's own handler of a heard version runs too.
// CT_LISTEN_TREE=<another tree> runs the same histories over an older version of the app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.env.CT_LISTEN_TREE ? pathToFileURL(resolve(process.env.CT_LISTEN_TREE) + '/') : new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');
const MG = await import(new URL('js/merge.js', ROOT));
const { mergeMeta, apartFrom } = MG;
const { keepDays } = await import(new URL('js/day.js', ROOT));

const dir = mkdtempSync(join(tmpdir(), 'listen-'));
const code = read('js/store.js')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb; const indexedDB = globalThis.__idb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('js/' + f, ROOT)}'`);
writeFileSync(join(dir, 'store.mjs'), code);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

// (store.js's long time limits are not waited for once the tests are over)
const later = globalThis.setTimeout;
globalThis.setTimeout = (f, ms, ...args) => { const t = later(f, ms, ...args); if (ms >= 1000) t.unref(); return t; };
const clone = x => (x === undefined ? undefined : structuredClone(x));
const tick = () => new Promise(r => setTimeout(r, 30));
// a device's database, as far as store.js needs it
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
// the server: documents and the listeners on them
const server = new Map(), watchers = new Set();
let queue = [], writes = 0;
const snap = (d, pending = false, fromCache = false) => ({ exists: d !== undefined, data: () => clone(d), metadata: { pending, fromCache } });
function write(path, body) {
  if (body === undefined) server.delete(path); else server.set(path, clone(body));
  writes++;
  for (const x of watchers) if (x.path === path && !x.who.deaf && !x.who.offline) { x.view = clone(body); x.next(snap(body, queue.some(q => q.who === x.who && q.path === path))); }
}
const unavailable = () => Object.assign(new Error('offline'), { code: 'unavailable' });
const fbFor = who => {
  const ref = path => ({
    path,
    get: async () => {
      if (who.offline) throw unavailable();
      const w = [...watchers].find(x => x.who === who && x.path === path && x.view !== undefined);
      if (w) return snap(w.view);
      who.reads++;
      return snap(server.get(path));
    },
    getCached: async () => { throw new Error('no copy'); },
    set: body => new Promise(done => { const w = { path, body: clone(body), done, who }; if (who.offline) queue.push(w); else setTimeout(() => { write(w.path, w.body); w.done(); }, 5); }), // (a timer: writing without end must not starve the test's clock)
    delete: async () => { write(path, undefined); },
    watch: next => { const x = { path, next, who, view: undefined }; watchers.add(x); if (!who.deaf && server.has(path)) queueMicrotask(() => { x.view = clone(server.get(path)); next(snap(x.view)); }); return () => watchers.delete(x); },
    transact: async decide => {
      if (who.hang > 0) { who.hang--; return new Promise(() => {}); } // (a link that dies without saying so)
      for (let i = 0; i < 9; i++) {
        await tick();
        if (who.offline) throw unavailable();
        const was = JSON.stringify(server.get(path) ?? null);
        who.reads++;
        const data = JSON.parse(was), body = decide(data);
        if (!body) return { data, wrote: false };
        await tick();
        if (JSON.stringify(server.get(path) ?? null) !== was) continue;
        who.landing?.(body);
        write(path, body);
        if (who.lose > 0) { who.lose--; await who.between?.(); throw unavailable(); }
        return { data, wrote: true };
      }
      throw Object.assign(new Error('contention'), { code: 'aborted' });
    },
    collection: c => { const q = { doc: id => ref(`${path}/${c}/${id}`), where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) }; return q; },
  });
  return { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref }, waitForPendingWrites: async () => { while (queue.some(w => w.who === who)) await tick(); }, bulkSet: async () => {} };
};
const START = { v: 1, xp: { total: 100, day: 'd', today: 0 }, puz: { rating: 1200, games: 10, solved: 5 } };
function reset() { server.clear(); watchers.clear(); queue = []; writes = 0; server.set(APP, clone(START)); }

let n = 0;
// what app.js does with a heard version, its own code: store.onMetaMoved, or in an older version heardMeta
function appHandler(S, d) {
  const app = read('js/app.js');
  const cut = (start, end) => { const a = app.indexOf(start); assert.ok(a >= 0, start); return app.slice(a, app.indexOf(end, a) + end.length); };
  const names = { S: d.app, MG, keepDays, store: S, unproven: m => { const { acks, dels, ...r } = m || {}; return r; },
    keepInPlace: (into, from) => { if (into === from) return; const c = clone(from); for (const k of Object.keys(into)) delete into[k]; Object.assign(into, c); },
    routed: true, heardCards: () => {}, applyResets: () => { d.resets++; }, dropDeleted: () => {}, applyConfig: () => {}, busyAtPage: () => d.busy, routeIdle: () => { d.redraws++; }, saveMeta: () => S.saveMeta(d.app.meta) };
  const body = S.onMetaMoved ? cut('store.onMetaMoved(', '}, keepDays);') : `${cut('function heardMeta(', '\n}\n')}\nstore.listen(heardMeta);`;
  new Function(...Object.keys(names), `let idleTimer = null;\n${body}`)(...Object.values(names));
}
// one open page
async function device() {
  const who = { deaf: false, offline: false, reads: 0, lose: 0, between: null };
  globalThis.__fb = fbFor(who);
  const disk = new Map();
  globalThis.__idb = idbFor(disk);
  const S = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  await S.open();
  const all = await S.loadAll();
  const d = { S, who, disk, resets: 0, redraws: 0, reloads: 0, busy: true, app: { meta: clone(all.meta) } };
  await S.journalLoad();
  S.setBase(d.app.meta);
  S.onNewEpoch?.(() => { d.reloads++; });
  appHandler(S, d);
  S.listen?.();
  await tick();
  return d;
}
// one puzzle answered
const answer = (d, rating = 5) => {
  const m = d.app.meta;
  m.xp.total += 10; m.puz.games++; m.puz.solved++; m.puz.rating += rating;
  return d.S.saveMeta(m);
};
const stored = d => d.S.unpackDoc(clone(server.get(APP)));
const counts = m => ({ xp: m.xp.total, games: m.puz.games, solved: m.puz.solved });
const after = k => ({ xp: 100 + 10 * k, games: 10 + k, solved: 5 + k });
const quiet = async () => { for (let i = 0; i < 40; i++) { const w = writes; for (let k = 0; k < 6; k++) await tick(); if (writes === w) return; } assert.fail('the writing does not stop'); };

test('this page\'s own save is not merged twice, and hearing writes nothing', async () => {
  reset();
  const phone = await device(), pc = await device();
  await answer(phone); await quiet();
  assert.equal(writes, 1, 'the computer only took it in');
  assert.deepEqual(counts(pc.app.meta), after(1));
  assert.deepEqual(counts(phone.app.meta), after(1));
});

test('a snapshot from the device\'s copy, or with a write still on its way, is not heard', async () => {
  reset();
  const pc = await device();
  const other = { ...clone(server.get(APP)), xp: { total: 500 } };
  for (const x of watchers) { x.next(snap(other, true)); x.next(snap(other, false, true)); }
  assert.equal(pc.app.meta.xp.total, 100);
});

for (const [first, second] of [['phone', 'computer'], ['computer', 'phone']]) {
  test(`${first} answers three, then ${second} one: the save carries all four`, async () => {
    reset();
    const a = await device(), b = await device();
    for (let i = 0; i < 3; i++) { await answer(a); await quiet(); }
    await answer(b, -7); await quiet();
    assert.deepEqual(counts(stored(a)), after(4));
    assert.equal(stored(a).puz.rating, 1208);
    assert.deepEqual(counts(a.app.meta), counts(b.app.meta));
    assert.equal(writes, 4, 'no answer to an answer');
  });
}

for (const [name, visible] of [['all three save at once', 3], ['two save at once, the third only listens', 2]]) {
  test(`three pages, ${name}: exact totals, and one write each`, async () => {
    for (let round = 0; round < 3; round++) {
      reset();
      const ds = [await device(), await device(), await device()];
      for (let k = 0; k < 3; k++) { await Promise.all(ds.slice(0, visible).map(d => answer(d))); await quiet(); }
      assert.deepEqual(counts(stored(ds[0])), after(3 * visible));
      for (const d of ds) assert.deepEqual(counts(d.app.meta), after(3 * visible), `page ${ds.indexOf(d)}`);
      assert.equal(writes, 3 * visible);
    }
  });
}

test('a listener that hears nothing any more: the save still reads the server and carries the other device\'s', async () => {
  reset();
  const pc = await device(), phone = await device();
  pc.who.deaf = true; // (its view stays the one it loaded)
  for (let i = 0; i < 3; i++) { await answer(phone); await quiet(); }
  await answer(pc); await quiet();
  assert.deepEqual(counts(stored(pc)), after(4));
  assert.deepEqual(counts(pc.app.meta), after(4));
  assert.equal(writes, 4);
});

for (const between of [false, true]) {
  test(`a save whose answer was lost is counted once${between ? ', also with the other device\'s in between' : ''}`, async () => {
    reset();
    const pc = await device(), phone = await device();
    pc.who.deaf = true;
    let gone; const lost = new Promise(r => { gone = r; });
    pc.who.between = async () => { if (between) { await answer(phone); await quiet(); } setTimeout(gone, 100); };
    pc.who.lose = 1;
    await answer(pc); await lost; // (the save has failed: now it is tried again)
    pc.S.retryAll?.(); await quiet();
    assert.deepEqual(counts(stored(pc)), after(between ? 2 : 1));
    assert.deepEqual(counts(pc.app.meta), after(between ? 2 : 1));
    assert.equal(writes, between ? 2 : 1, 'the try finds its number in `acks` and writes nothing');
    await answer(pc); await quiet(); // (and the next answer builds on it)
    assert.deepEqual(counts(stored(pc)), after(between ? 3 : 2));
  });
}

test('offline: the answers wait, the other device\'s are kept, and nothing is counted twice', async () => {
  reset();
  const pc = await device(), phone = await device();
  pc.who.offline = true;
  await answer(pc); await answer(pc); await quiet();
  await answer(phone); await quiet();
  assert.deepEqual(counts(stored(pc)), after(1));
  pc.who.offline = false;
  pc.S.retryAll(); await quiet();
  assert.deepEqual(counts(stored(pc)), after(3));
  assert.deepEqual(counts(pc.app.meta), after(3));
});

for (const how of ['erase', 'restore']) {
  for (const hearing of [true, false]) {
    test(`${how} on one device while another is open${hearing ? '' : ' and hears nothing'}: it does not write its old state back`, async () => {
      reset();
      const a = await device(), b = await device();
      await answer(b); await quiet();
      b.who.deaf = !hearing;
      if (how === 'erase') await a.S.eraseProfile();
      else await a.S.importBackup({ app: 'chess-trainer', meta: { ...START, xp: { total: 7 } }, games: [], reviews: [], deck: [] });
      await quiet();
      const left = clone(server.get(APP));
      await answer(b); await quiet(); // (an answer in the drill that was open)
      assert.deepEqual(clone(server.get(APP)), left, 'what the erase or restore left stays');
      assert.equal(b.reloads, 1, 'and the other page loads again');
    });
  }
}

// (an epoch is a time: one stamped by a device whose clock is ahead must not hide the next erase or restore)
for (const how of ['erase', 'restore']) {
  test(`${how} after an epoch from a clock that was ahead is still newer`, async () => {
    reset();
    const ahead = Date.now() + 86400000;
    server.set(APP, { ...clone(START), epoch: ahead });
    const a = await device(), b = await device();
    if (how === 'erase') await a.S.eraseProfile();
    else await a.S.importBackup({ app: 'chess-trainer', meta: { ...START, xp: { total: 7 } }, games: [], reviews: [], deck: [] });
    await quiet();
    assert.ok(stored(b).epoch > ahead);
    const left = clone(server.get(APP));
    await answer(b); await quiet();
    assert.deepEqual(clone(server.get(APP)), left);
    assert.equal(b.reloads, 1);
  });
}

test('an opening reset on another device is applied by the page that hears it', async () => {
  reset();
  const a = await device(), b = await device();
  a.app.meta.opReset = { london: 5 };
  await a.S.saveMeta(a.app.meta); await quiet();
  assert.deepEqual(b.app.meta.opReset, { london: 5 });
  assert.ok(b.resets >= 1);
});

test('a save written over by a page that never had it (an older app) is not answered with a write; the next save carries both', async () => {
  reset();
  const loaded = clone(server.get(APP));
  const pc = await device();
  await answer(pc); await quiet();
  write(APP, { ...loaded, xp: { total: 125 }, acks: { 'old.page': Date.now() } });
  await quiet();
  assert.equal(writes, 2);
  assert.equal(pc.app.meta.xp.total, 135);
  await answer(pc); await quiet();
  assert.equal(stored(pc).xp.total, 145);
  assert.equal(stored(pc).puz.games, 12);
});

// (17 later app starts push the open tab's own number out of `acks`; a phone left alone keeps an old one there, far below it)
for (const idle of [false, true]) {
  test(`a tab left open while the app was started many times${idle ? ', with a phone left alone' : ''}: nothing is counted twice`, async () => {
    reset();
    if (idle) server.set(APP, { ...clone(START), acks: { 'phone.x': 1 } });
    const tab = await device(), laptop = await device();
    await answer(tab); await quiet();
    laptop.who.deaf = true;
    const own = tab.S.SESSION, later = [own.split('.')[0] + '.second', ...Array.from({ length: 17 }, (_, i) => 'laptop.s' + i)];
    let doc = clone(server.get(APP));
    for (const [i, sid] of later.entries()) {
      const m = tab.S.unpackDoc(doc);
      m.xp.total += 10; m.puz.games++; m.puz.solved++;
      m.acks = laptop.S.pruneAcks({ ...m.acks, [sid]: m.acks[own] !== undefined ? m.acks[own] + 1 + i : Date.now() + i });
      doc = m;
    }
    assert.equal(doc.acks[own], undefined, 'the tab\'s own number is gone');
    write(APP, doc);
    await quiet();
    assert.deepEqual(counts(tab.app.meta), after(1 + later.length));
    await answer(tab); await quiet();
    assert.deepEqual(counts(stored(tab)), after(2 + later.length));
  });
}

test('the settings of a full read leave no "read everything again" mark; the listener\'s do', async () => {
  const marks = new Map();
  globalThis.localStorage = { getItem: k => marks.get(k) ?? null, setItem: (k, v) => marks.set(k, String(v)), removeItem: k => marks.delete(k), key: i => [...marks.keys()][i] ?? null, get length() { return marks.size; } };
  try {
    for (const heard of [false, true]) {
      reset(); marks.clear();
      const pc = await device();
      marks.set('ctFull:u1:', JSON.stringify({ r: 2, at: Date.now(), n: {}, del: {} }));
      const other = { ...clone(server.get(APP)), xp: { total: 500, day: 'd', today: 0 }, acks: { 'phone.a': Date.now() } };
      if (heard) write(APP, other); else { pc.who.deaf = true; pc.S.meetServer(other); }
      await quiet();
      assert.equal(pc.app.meta.xp.total, 500);
      assert.equal(!!JSON.parse(marks.get('ctFull:u1:')).part, heard);
    }
  } finally { delete globalThis.localStorage; }
});

const sleep = ms => new Promise(r => later(r, ms)); // (not one of the unrefed)

test('a write the SDK still holds (an older version\'s) lands before ours, never on top of it', async () => {
  reset();
  const pc = await device();
  queue.push({ path: APP, body: { ...clone(START), xp: { total: 110, day: 'd', today: 0 }, puz: { rating: 1205, games: 11, solved: 6 } }, done: () => {}, who: pc.who });
  setTimeout(() => { const w = queue.shift(); write(w.path, w.body); }, 300);
  await answer(pc); await sleep(600); await quiet();
  assert.deepEqual(counts(stored(pc)), after(2));
});

test('a transaction that never answers is given up, and the save is tried again', async () => {
  reset();
  const pc = await device();
  const was = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...args) => was(f, ms === 15000 ? 100 : ms, ...args); // (store.js TX_MS)
  try {
    pc.who.hang = 1;
    await answer(pc); await sleep(400);
    pc.S.retryAll(); await quiet();
    assert.deepEqual(counts(stored(pc)), after(1));
  } finally { globalThis.setTimeout = was; }
});

test('what a page that knows nothing of an erase writes back is neither taken in nor merged', async () => {
  reset();
  server.set(APP, { ...clone(START), epoch: 5 });
  const pc = await device();
  await answer(pc); await quiet();
  write(APP, { ...clone(START), xp: { total: 900, day: 'd', today: 0 }, acks: { 'old.page': Date.now() } }); // (no epoch: from before)
  await quiet();
  assert.equal(pc.app.meta.xp.total, 110, 'heard, and not taken in');
  await answer(pc); await quiet();
  assert.equal(stored(pc).epoch, 5);
  assert.deepEqual(counts(stored(pc)), after(2), 'replaced, not merged');
});

test('a heard version draws the list screen again once, and not while he types or has a sheet open', async () => {
  for (const busy of [false, true]) {
    reset();
    const pc = await device();
    pc.busy = busy;
    write(APP, { ...clone(START), xp: { total: 110, day: 'd', today: 0 }, acks: { 'phone.a': Date.now() } });
    await sleep(1900);
    assert.equal(pc.redraws, busy ? 0 : 1);
  }
});

test('what is about to land on the server is already kept on the device, marked as sent', async () => {
  reset();
  const pc = await device();
  let landed = null;
  pc.who.landing = body => {
    const n = pc.S.unpackDoc(clone(body)).acks[pc.S.SESSION], kept = pc.disk.get('app:journal2s:u1')?.[pc.S.SESSION];
    landed = (kept?.sent || []).some(x => x.n === n);
  };
  await answer(pc); await quiet();
  assert.equal(landed, true);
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

test('the day\'s counts of two devices add up: each what it did since they were one', () => {
  const day = (puzzles, ref, extra = {}) => ({ daily: { date: '2026-01-02', puzzles, ref, ...extra } });
  const got = mergeMeta(day(2, 1), day(5, 1, { blockSecs: { a: 30 } }), day(4, 3, { newBy: { x: 2 } }), true).daily;
  assert.deepEqual(got, { date: '2026-01-02', puzzles: 7, ref: 3, blockSecs: { a: 30 }, newBy: { x: 2 } });
  assert.equal(mergeMeta(day(0, 0), day(1, 0), day(1, 0), true).daily.puzzles, 2); // (both equal and apart: two, not one)
  assert.equal(mergeMeta({ daily: { date: '2026-01-01', puzzles: 9 } }, day(1, 0), day(2, 0), true).daily.puzzles, 3); // (a day that began since the base)
  assert.equal(mergeMeta(null, day(5, 0), day(4, 0)).daily.puzzles, 5); // (no base known: the shared part must not be counted twice)
  assert.equal(mergeMeta({ xp: { total: 1 } }, day(5, 0), day(4, 0), true).daily.puzzles, 5);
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
