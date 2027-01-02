// A start whose device copy takes long to read (js/store.js loadAll). When the server's settings are the copy's own and the last full read is recent,
// the copy is waited for (up to COPY_MAX_MS) and nothing more of the server is read; in every other case the server is read after COPY_MS.
// The database is made up and time is the test's own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MG = await import('../js/merge.js'), PS = await import('../js/pagesize.js'), SH = await import('../js/shape.js');
const names = [];
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", '')
  .replace(/^import \{([^}]*)\} from '[^']+';/gm, 'const {$1} = __deps;')
  .replace(/^export (async function|function|const|let) ([A-Za-z0-9_]+)/gm, (m, kind, name) => { names.push(name); return `${kind} ${name}`; });
const make = new Function('__deps', 'fb', 'localStorage', 'performance', 'setTimeout', 'clearTimeout', `${code}\nreturn { ${names.join(', ')}, COPY_MAX_MS };`); // (COPY_MAX_MS shares its line with COPY_MS)

const clone = x => structuredClone(x);
const APP = 'users/u1/data/app', GAMES = `${APP}/games/`, CARDS = `${APP}/deck/cards-t`;
const HOUR = 3600 * 1000;
const cards = map => ({ id: 'cards-t', kind: 'cards', tree: 't', __json: JSON.stringify({ id: 'cards-t', kind: 'cards', tree: 't', cards: map }), v: 1, wt: 1 });
const DOCS = () => new Map(Object.entries({
  [APP]: { v: 1, xp: { total: 5 } },
  [`${GAMES}g1`]: { id: 'g1', v: 1, end: 1, color: 'w', san: [], ev: [] },
  [`${APP}/reviews/g1`]: { id: 'g1', v: 1 },
  [CARDS]: cards({ c1: { step: 2, last: 100 } }),
}));

function clock() {
  let now = 0, n = 0;
  const timers = new Map();
  const turn = () => new Promise(r => setImmediate(r));
  return {
    set: (f, ms = 0) => { timers.set(++n, { at: now + ms, f }); return n; },
    clear: id => timers.delete(id),
    async run(ms) { // every timer due in the next `ms`, in order
      const end = now + ms;
      for (;;) {
        await turn();
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        timers.delete(due[0]); now = due[1].at; due[1].f();
      }
      now = end; await turn();
    },
  };
}

// `server`: what the database holds; `cache`: the device's copy of it. Once `slow` is set, reading a whole collection from the copy takes copyMs
// (Infinity: it never answers).
function world() {
  const server = DOCS(), cache = new Map(), local = new Map(), time = clock();
  const w = { server, cache, time, slow: false, copyMs: 0, cardsMs: 0, deny: false, reads: [], writes: [] };
  const after = (ms, value) => (ms === Infinity ? new Promise(() => {}) : ms ? new Promise(r => time.set(() => r(value()), ms)) : Promise.resolve(value()));
  const snap = (from, path, fromCache) => ({ exists: from.has(path), data: () => (from.has(path) ? clone(from.get(path)) : undefined), metadata: { fromCache, pending: false } });
  const keep = path => { if (server.has(path)) cache.set(path, clone(server.get(path))); else cache.delete(path); };
  const ref = path => ({
    path,
    get: () => {
      if (w.deny) return Promise.reject({ code: 'permission-denied' });
      return after(path === CARDS ? w.cardsMs : 0, () => (keep(path), snap(server, path, false)));
    },
    getCached: async () => { if (!cache.has(path)) throw { code: 'unavailable' }; return snap(cache, path, true); },
    set: async body => { w.writes.push(path); server.set(path, clone(body)); keep(path); },
    delete: async () => {},
    collection: name => coll(`${path}/${name}`),
  });
  const coll = path => {
    const list = from => ({ docs: [...from.keys()].filter(k => k.startsWith(path + '/')).sort().map(k => ({ id: k.slice(path.length + 1), data: () => clone(from.get(k)) })) });
    const q = {
      doc: id => ref(`${path}/${id}`), where: () => q, orderBy: () => q, limit: () => q,
      get: async () => { w.reads.push(path.slice(APP.length + 1)); for (const k of server.keys()) if (k.startsWith(path + '/')) keep(k); return { ...list(server), metadata: { fromCache: false } }; },
      getCached: () => after(w.slow ? w.copyMs : 0, () => ({ ...list(cache), metadata: { fromCache: true } })),
    };
    return q;
  };
  const localStorage = { getItem: k => (local.has(k) ? local.get(k) : null), setItem: (k, v) => local.set(k, String(v)), removeItem: k => local.delete(k) };
  w.record = () => JSON.parse(local.get('ctFull:u1:'));
  w.put = r => local.set('ctFull:u1:', JSON.stringify(r));
  w.age = ms => { const r = w.record(); r.at -= ms; w.put(r); };
  // a page of the app, opened
  w.page = async () => {
    const s = make({ ...MG, ...PS, ...SH }, { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref } }, localStorage, { now: () => 5000 }, time.set, time.clear);
    assert.equal(await s.open(), 'db');
    return s;
  };
  return w;
}
// a device that read the whole profile before, and a second start of it whose copy now takes `copyMs`
async function returning({ copyMs = 0 } = {}) {
  const w = world();
  await (await w.page()).loadAll();
  assert.deepEqual(w.reads, ['games', 'reviews', 'deck']);
  w.reads.length = 0; w.slow = true; w.copyMs = copyMs;
  return w;
}
// loadAll, and what has become of it
function start(s) {
  const got = { done: false, value: null, error: null, meta: 0 };
  s.loadAll(() => got.meta++, null, () => ['t']).then(v => Object.assign(got, { done: true, value: v }), e => Object.assign(got, { done: true, error: e }));
  return got;
}
const FULL = ['games', 'reviews', 'deck'];

test('the copy takes 20 s and the settings are its own: no full read, and the mark goes', async () => {
  const w = await returning({ copyMs: 20000 }), got = start(await w.page());
  await w.time.run(19999);
  assert.equal(got.done, false); assert.deepEqual(w.reads, []);
  assert.ok(w.record().part, 'marked until the device is known to have what the server has');
  await w.time.run(1);
  assert.equal(got.done, true); assert.equal(got.value.games.length, 1);
  await w.time.run(120000);
  assert.deepEqual(w.reads, []);
  assert.equal(w.record().part, undefined);
});

test('another device saves while the slow copy is read: the settings are asked for again, and the server is read', async () => {
  const w = await returning({ copyMs: 20000 }), got = start(await w.page());
  await w.time.run(10000);
  w.server.set(APP, { v: 1, xp: { total: 9 } }); w.server.set(`${APP}/deck/new`, { id: 'new', v: 1 });
  await w.time.run(10000);
  assert.equal(got.done, true);
  await w.time.run(1000);
  assert.deepEqual(w.reads, FULL);
  const v = got.value.fromCache ? await got.value.refresh : got.value;
  assert.equal(v.meta.xp.total, 9); assert.ok(v.deck.some(d => d.id === 'new'));
  assert.equal(w.record().part, undefined);
});

test('a mark another tab set while the slow copy was read stays: the next start reads everything', async () => {
  const w = await returning({ copyMs: 20000 }), got = start(await w.page());
  await w.time.run(5000);
  w.put({ ...w.record(), part: 'tab2' });
  await w.time.run(30000);
  assert.equal(got.done, true); assert.deepEqual(w.reads, []);
  assert.equal(w.record().part, 'tab2');
});

test('the slow copy turns out to be none and another device saved meanwhile: the settings read are the later ones', async () => {
  const w = await returning({ copyMs: Infinity }), s = await w.page(), got = start(s);
  await w.time.run(30000);
  w.server.set(APP, { v: 1, xp: { total: 9 } });
  await w.time.run(s.COPY_MAX_MS);
  assert.equal(got.done, true); assert.equal(got.value.meta.xp.total, 9); assert.deepEqual(w.reads, FULL);
});

test('the same with the cards answered late: refresh gives null, and the held writes go out as they are', async () => {
  const w = await returning({ copyMs: 20000 }), s = await w.page(), got = start(s);
  w.cardsMs = 2000;
  await w.time.run(20500);
  assert.equal(got.done, true); assert.equal(got.value.fromCache, true); assert.equal(got.meta, 1);
  let srv = 'not yet';
  got.value.refresh.then(v => (srv = v));
  s.holdWrites(got.value.meta);
  s.put('deck', 'x', { id: 'x', v: 1 }).catch(() => {});
  s.saveMeta({ ...got.value.meta, v: 1 }).catch(() => {});
  await w.time.run(100);
  assert.equal(srv, 'not yet'); assert.deepEqual(w.writes, []);
  await w.time.run(2000);
  assert.equal(srv, null); assert.deepEqual(w.reads, []);
  s.releaseWrites((coll, id, body) => body);
  await w.time.run(100);
  assert.deepEqual(w.writes.sort(), [APP, `${APP}/deck/x`]);
});

test('the copy never answers: the server is read after COPY_MAX_MS, not before', async () => {
  const w = await returning({ copyMs: Infinity }), s = await w.page(), got = start(s);
  await w.time.run(s.COPY_MAX_MS - 1);
  assert.equal(got.done, false); assert.deepEqual(w.reads, []);
  await w.time.run(1);
  assert.equal(got.done, true); assert.equal(got.value.fromCache, undefined); assert.equal(got.value.games.length, 1);
  assert.deepEqual(w.reads, FULL);
  assert.equal(w.record().part, undefined);
});

test('Open offline while the copy is read: it goes on with the copy that comes within COPY_MS, and says there is none otherwise', async () => {
  const near = await returning({ copyMs: 20000 }), a = await near.page(), ga = start(a);
  await near.time.run(15000);
  a.giveUp();
  await near.time.run(5000);
  assert.equal(ga.done, true); assert.equal(ga.value.games.length, 1); assert.deepEqual(near.reads, []);

  const far = await returning({ copyMs: Infinity }), b = await far.page(), gb = start(b);
  await far.time.run(10000);
  b.giveUp();
  await far.time.run(b.COPY_MS - 1);
  assert.equal(gb.done, false);
  await far.time.run(1);
  assert.equal(gb.done, true); assert.equal(gb.error.code, 'unavailable'); assert.deepEqual(far.reads, []);
});

test('no copy to wait for (none of the settings, or fewer games than were read): the server is read at once', async () => {
  for (const lose of [APP, `${GAMES}g1`]) {
    const w = await returning({ copyMs: 0 });
    w.cache.delete(lose);
    const got = start(await w.page());
    await w.time.run(0);
    assert.equal(got.done, true, lose); assert.equal(got.value.fromCache, undefined);
    assert.deepEqual(w.reads, FULL);
  }
});

test('a slow copy that turns out not to be whole: the server is read when that is known', async () => {
  const w = await returning({ copyMs: 20000 });
  w.cache.delete(`${GAMES}g1`);
  const got = start(await w.page());
  await w.time.run(19999);
  assert.deepEqual(w.reads, []);
  await w.time.run(1);
  assert.equal(got.done, true); assert.deepEqual(w.reads, FULL); assert.equal(got.value.games.length, 1);
});

test('a slow copy whose cards are behind the server\'s: the server is read and its cards come', async () => {
  const w = await returning({ copyMs: 20000 }), got = start(await w.page());
  w.server.set(CARDS, cards({ c1: { step: 2, last: 100 }, c2: { step: 1, last: 200 } }));
  await w.time.run(19999);
  assert.deepEqual(w.reads, []);
  await w.time.run(1);
  assert.deepEqual(w.reads, FULL);
  await w.time.run(1000);
  const all = got.value.fromCache ? await got.value.refresh : got.value;
  assert.ok(JSON.parse(w.server.get(CARDS).__json).cards.c2);
  assert.ok(all.deck.find(d => d.id === 'cards-t').cards.c2);
});

test('permission denied is not waited for', async () => {
  const w = await returning({ copyMs: 20000 });
  w.deny = true;
  const got = start(await w.page());
  await w.time.run(0);
  assert.equal(got.done, true); assert.equal(got.error.code, 'permission-denied'); assert.deepEqual(w.reads, []);
});

// ---- as before: the server is read beside a slow copy ----
test('other settings on the server, or a full read that is not recent: the server is read after COPY_MS', async () => {
  const cases = {
    'other settings': w => w.server.set(APP, { v: 1, xp: { total: 9 } }),
    'an old full read': w => w.age(7 * HOUR),
    'a marked copy': w => w.put({ ...w.record(), part: 'left' }),
  };
  for (const [name, change] of Object.entries(cases)) {
    const w = await returning({ copyMs: 20000 });
    change(w);
    const s = await w.page(), got = start(s);
    await w.time.run(s.COPY_MS - 1);
    assert.deepEqual(w.reads, [], name);
    await w.time.run(1);
    assert.deepEqual(w.reads, FULL, name);
    assert.equal(got.done, true, name); // (the whole server read is there first)
    assert.equal(got.value.fromCache, undefined, name);
  }
});
