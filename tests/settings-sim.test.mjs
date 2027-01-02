// Two, three and four open pages saving the one settings document, over random histories: slow and lost answers, spells offline, pages closed at any
// moment and opened again (also two tabs of one device, offline too). The real js/store.js, js/merge.js and app.js's own start and listener code run;
// the clock, the database, the server and the SDK are stand-ins. In every history: each answer is counted exactly once in the server's totals, and the
// writing stops. Then the same with devices whose database never answers or whose localStorage is full (`rough`, never both: such a page writes
// plainly, as older versions do, and then nothing is promised), over midnights. A failure prints its seed: CT_SEED=<n> CT_PAGES=<n> node --test tests/settings-sim.test.mjs ; CT_RUNS=<n> for more histories.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.env.CT_SIM_TREE ? pathToFileURL(resolve(process.env.CT_SIM_TREE) + '/') : new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');
const MG = await import(new URL('js/merge.js', ROOT));
const PS = await import(new URL('js/pagesize.js', ROOT));
const SH = await import(new URL('js/shape.js', ROOT)).catch(() => null);
const { mergeOwn } = await import(new URL('js/own.js', ROOT));
const { keepDays } = await import(new URL('js/day.js', ROOT));

const makeStore = (() => { // (as in tests/journal-proof.test.mjs)
  const names = [];
  const code = read('js/store.js')
    .replace("import * as fb from './fb.js';", '')
    .replace(/^import \{([^}]*)\} from '[^']+';/gm, 'const {$1} = __deps;')
    .replace(/^export (async function|function|const|let) ([A-Za-z0-9_]+)/gm, (m, kind, name) => { names.push(name); return `${kind} ${name}`; });
  const f = new Function('__deps', 'fb', 'setTimeout', 'clearTimeout', 'Date', 'indexedDB', 'localStorage', 'window', 'document', `${code}\nreturn { ${names.join(', ')} };`);
  return env => f({ ...MG, ...PS, ...SH, mergeOwn }, env.fb, env.setTimeout, env.clearTimeout, env.Date, env.indexedDB, env.localStorage, undefined, undefined);
})();
const appCode = (() => {
  const app = read('js/app.js');
  const cut = (start, end) => { const a = app.indexOf(start); assert.ok(a >= 0, start); return app.slice(a, app.indexOf(end, a) + end.length); };
  const line = app.match(/const rewrite = \(prior [^\n]*?;(?= *\/\/|\n)/)[0];
  const journal = new Function('keepDays', 'store', 'MG', 'S', 'stampDeck', 'saveMeta', `${cut('function applyJournal(', '\n}\n')}\n${cut('function rewriteJournal(', '\n}\n')}\nconst applyKept = (all, prior) => { ${line} return rewrite; };\nreturn { applyKept, rewriteJournal };`);
  const heard = new Function('S', 'MG', 'keepDays', 'store', 'unproven', 'keepInPlace', 'routed', 'applyResets', 'applyConfig', 'busyAtPage', 'routeIdle', `let idleTimer = null; const setTimeout = () => 0, clearTimeout = () => {}, heardCards = () => {}, dropDeleted = () => {};\n${cut('store.onMetaMoved(', '}, keepDays);')}`);
  return { journal, heard };
})();

const clone = x => (x === undefined ? undefined : structuredClone(x));
const APP = 'users/u1/data/app';
const tick = () => new Promise(r => setImmediate(r));
const unavailable = () => Object.assign(new Error('offline'), { code: 'unavailable' });

function world(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const W = { rnd, now: 1e12, timers: [], nTimer: 0, server: null, writes: 0, watchers: new Set(), devices: [], pages: [], log: [], pLose: 0.15, pSlow: 0.05 };
  W.pick = a => a[Math.floor(rnd() * a.length)];
  W.later = (ms, f, page = null) => { const id = ++W.nTimer; W.timers.push({ id, at: W.now + ms, f, page }); return id; };
  W.run = async (ms, until) => {
    const end = W.now + ms;
    for (;;) {
      for (let i = 0; i < 3; i++) await tick();
      if (until && until()) return;
      let best = -1;
      for (let i = 0; i < W.timers.length; i++) if (W.timers[i].at <= end && (best < 0 || W.timers[i].at < W.timers[best].at || (W.timers[i].at === W.timers[best].at && W.timers[i].id < W.timers[best].id))) best = i;
      if (best < 0) break;
      const [t] = W.timers.splice(best, 1);
      W.now = Math.max(W.now, t.at);
      if (!t.page || !t.page.closed) t.f();
    }
    W.now = end;
  };
  // (a delay of the network: mostly short, now and then longer than store.js waits)
  W.delay = () => (rnd() < W.pSlow ? 16000 + rnd() * 20000 : 20 + rnd() * 600);
  W.day = 1; W.onDay = 0; // (the day, and the answers given on the latest day that had one)
  W.plain = 0;
  W.flush = d => { for (const body of d.plain.splice(0)) W.later(W.delay(), () => { W.plain++; W.log.push('  (a plain write arrives)'); W.write(body); }); };
  W.write = body => {
    W.server = clone(body); W.writes++;
    for (const x of W.watchers) W.hear(x);
  };
  W.hear = x => W.later(20 + rnd() * 1500, () => { if (x.page.device.offline || !W.watchers.has(x)) return; x.page.device.cache = clone(W.server); x.next({ exists: true, data: () => clone(W.server), metadata: { fromCache: false, pending: false } }); }, x.page);
  return W;
}
const device = W => {
  const d = { offline: false, disk: new Map(), local: new Map(), cache: null, silent: false, full: false, plain: [] };
  if (W.rough) { const r = W.rnd(); d.silent = r < 0.3; d.full = !d.silent && r < 0.5; }
  W.devices.push(d); return d;
};
function makePage(W, dev) {
  const p = { id: W.pages.length + 1, device: dev, closed: false };
  W.pages.push(p);
  const setTimeout = (f, ms = 0) => W.later(ms, f, p);
  const clearTimeout = id => { const i = W.timers.findIndex(t => t.id === id); if (i >= 0) W.timers.splice(i, 1); };
  const idb = { open: () => {
    const req = {};
    if (dev.silent) return req;
    setTimeout(() => { req.result = { transaction: () => {
      const ops = [], tx = {};
      tx.objectStore = () => ({
        get: k => { const q = {}; ops.push(staged => { q.result = clone(staged.has(k) ? staged.get(k) : dev.disk.get(k)); if (q.onsuccess) q.onsuccess(); }); return q; },
        put: (v, k) => { const val = clone(v); ops.push(staged => staged.set(k, val)); },
      });
      setTimeout(() => { const staged = new Map(); for (let i = 0; i < ops.length; i++) ops[i](staged); for (const [k, v] of staged) dev.disk.set(k, v); if (tx.oncomplete) tx.oncomplete(); });
      return tx;
    } }; req.onsuccess(); });
    return req;
  } };
  const snap = (d, fromCache) => ({ exists: d !== null && d !== undefined, data: () => clone(d), metadata: { fromCache, pending: false } });
  const ref = path => ({
    path,
    get: async () => { if (path !== APP) return snap(null, false); if (!dev.offline) dev.cache = clone(W.server); return snap(dev.cache, dev.offline); },
    getCached: async () => snap(dev.cache, true),
    // (a plain write: the SDK keeps it for the device and sends it when there is a network. Nothing but the settings is written in these histories)
    set: body => new Promise(done => { if (path !== APP) return; dev.plain.push(clone(body)); if (!dev.offline) W.flush(dev); done(); }),
    delete: () => new Promise(() => {}),
    watch: next => { const x = { page: p, next }; W.watchers.add(x); W.hear(x); p.watcher = x; return () => W.watchers.delete(x); },
    // the server's part of a transaction goes on when the page is gone: what left the page may land
    transact: decide => new Promise((done, fail) => {
      if (dev.offline) { if (W.rnd() < 0.7) setTimeout(() => fail(unavailable()), W.delay()); return; }
      let tries = 0;
      const attempt = () => W.later(W.delay(), () => {
        if (p.closed) return;
        if (dev.offline) return setTimeout(() => fail(unavailable()), 100);
        const was = JSON.stringify(W.server), data = clone(W.server), body = decide(data);
        if (!body) return setTimeout(() => done({ data, wrote: false }), 50);
        W.later(W.delay(), () => { // (the commit, on the server)
          if (dev.offline) return setTimeout(() => fail(unavailable()), 100);
          if (JSON.stringify(W.server) !== was) return ++tries < 5 && !p.closed ? attempt() : setTimeout(() => fail(Object.assign(new Error('contention'), { code: 'aborted' })), 50);
          W.write(body);
          if (W.rnd() < W.pLose) { W.log.push(`  (answer to p${p.id} lost)`); setTimeout(() => fail(unavailable()), W.delay()); }
          else setTimeout(() => done({ data, wrote: true }), W.delay());
        });
      });
      attempt();
    }),
    collection: c => { const q = { doc: id => ref(`${path}/${c}/${id}`), where: () => q, orderBy: () => q, limit: () => q, get: async () => ({ docs: [] }) }; return q; },
  });
  const localStorage = { getItem: k => (dev.local.has(k) ? dev.local.get(k) : null), setItem: (k, v) => { if (dev.full && k.startsWith('ctJ:') && !(String(v).length <= dev.local.get(k)?.length)) throw new Error('QuotaExceededError'); dev.local.set(k, String(v)); }, removeItem: k => dev.local.delete(k), get length() { return dev.local.size; }, key: i => [...dev.local.keys()][i] ?? null };
  const fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref }, waitForPendingWrites: async () => {} };
  p.env = { fb, setTimeout, clearTimeout, Date: { now: () => W.now }, indexedDB: idb, localStorage };
  return p;
}
const unproven = m => { const { acks, dels, ...r } = m || {}; return r; };
const keepInPlace = (into, from) => { if (into === from) return; const c = clone(from); for (const k of Object.keys(into)) delete into[k]; Object.assign(into, c); };
// the app's start, as loadSaved does it, then its listener
async function open(W, dev) {
  const p = makePage(W, dev), store = p.store = makeStore(p.env);
  W.log.push(`open p${p.id} on device ${W.devices.indexOf(dev) + 1}${dev.offline ? ' (offline)' : ''}`);
  store.importBackupMemory({}); await store.open();
  let prior, got = false;
  store.journalLoad(2000).then(x => { prior = x; got = true; });
  await W.run(2500, () => got); assert.ok(got);
  if (!dev.offline || !dev.cache) dev.cache = clone(W.server);
  const all = { meta: store.unpackDoc(clone(dev.cache)), deck: [] };
  const S = p.S = {};
  const saveMeta = () => store.saveMeta(S.meta).catch(() => {});
  const J = appCode.journal(keepDays, store, MG, S, () => {}, saveMeta);
  all.meta = store.newestMeta?.(all.meta, prior) || all.meta; // (loadSaved)
  store.setBase(clone(all.meta));
  const rewrite = J.applyKept(all, prior);
  S.meta = all.meta;
  J.rewriteJournal(rewrite);
  store.journalTaken();
  appCode.heard(S, MG, keepDays, store, unproven, keepInPlace, true, () => {}, () => {}, () => true, () => {});
  store.listen();
  p.saveMeta = saveMeta;
  await W.run(10);
  return p;
}
const START = { v: 1, xp: { total: 1000, day: 'd', today: 100 }, daily: { date: 'd', puzzles: 10 }, puz: { games: 100, solved: 50, rating: 1500 } };
const dayName = n => `2026-05-${String(n).padStart(2, '0')}`;
const answer = (W, p) => {
  const m = p.S.meta;
  if (W.rough) { // (the day as js/app.js turns it over: at the first answer of it)
    if (m.xp.day !== dayName(W.day)) Object.assign(m.xp, { day: dayName(W.day), today: 0 });
    if (m.daily.date !== dayName(W.day)) m.daily = { date: dayName(W.day), puzzles: 0 };
    if (W.lastDay !== W.day) { W.lastDay = W.day; W.onDay = 0; }
    W.onDay++;
  }
  m.xp.total += 10; m.xp.today += 10; m.daily.puzzles++; m.puz.games++; m.puz.solved++;
  W.did++; W.log.push(`answer in p${p.id} -> ${W.did}`);
  p.saveMeta();
};
const close = (W, p) => { p.closed = true; if (p.watcher) W.watchers.delete(p.watcher); W.log.push(`close p${p.id}`); };
const setOffline = (W, dev, off) => {
  if (dev.offline === off) return;
  dev.offline = off; W.log.push(`device ${W.devices.indexOf(dev) + 1} ${off ? 'offline' : 'online'}`);
  if (!off) W.flush(dev);
  if (!off) for (const p of W.pages) if (!p.closed && p.device === dev) { p.store.retryAll(); if (p.watcher) W.hear(p.watcher); }
};
const live = W => W.pages.filter(p => !p.closed);
const totals = m => ({ xp: (m.xp.total - 1000) / 10, today: (m.xp.today - 100) / 10, day: m.daily.puzzles - 10, games: m.puz.games - 100, solved: m.puz.solved - 50 });
const all = n => ({ xp: n, today: n, day: n, games: n, solved: n });

async function history(seed, pages, rough = false) {
  const W = world(seed);
  W.did = 0; W.rough = rough; W.server = clone(START);
  if (rough) { W.server.xp = { total: 1000, day: dayName(1), today: 0 }; W.server.daily = { date: dayName(1), puzzles: 0 }; }
  // (a page has its own device, or is one more tab of an earlier one)
  for (let i = 0; i < pages; i++) await open(W, i && W.rnd() < 0.25 ? W.pick(W.devices) : device(W));
  const steps = 10 + Math.floor(W.rnd() * 30);
  for (let i = 0; i < steps; i++) {
    if (rough && W.rnd() < 0.05) { W.day++; W.log.push(`midnight (day ${W.day})`); }
    if (rough && W.rnd() < 0.05) { const d = W.pick(W.devices); if (!d.silent) { d.full = !d.full; W.log.push(`device ${W.devices.indexOf(d) + 1} localStorage ${d.full ? 'full' : 'has room'}`); } }
    const r = W.rnd(), open_ = live(W);
    if (r < 0.45) answer(W, W.pick(open_));
    else if (r < 0.52) { const d = W.pick(W.devices); setOffline(W, d, !d.offline); }
    else if (r < 0.59) { const p = W.pick(open_); close(W, p); await open(W, p.device); }
    else if (r < 0.63 && open_.length < 4) await open(W, W.pick(W.devices)); // (one more tab; it takes over what the others have not sent)
    else if (r < 0.66) { const p = W.pick(open_); p.watcher && W.watchers.delete(p.watcher); } // (a listener that has gone quiet)
    await W.run(W.rnd() < 0.5 ? W.rnd() * 100 : W.rnd() * 8000);
  }
  // everything comes back: what is kept goes out
  W.pLose = 0; W.pSlow = 0;
  for (const d of W.devices) setOffline(W, d, false);
  await W.run(300000);
  for (const p of live(W)) close(W, p);
  for (const d of W.devices) { const p = await open(W, d); await W.run(200000); close(W, p); }
  const last = W.writes;
  const p = await open(W, device(W)); await W.run(600000);
  const end = p.store.unpackDoc(clone(W.server));
  return { W, end, got: totals(end), want: all(W.did), moving: W.writes - last };
}
async function check(seed, pages) {
  const { W, got, want, moving } = await history(seed, pages);
  const say = `seed ${seed}: CT_SEED=${seed} CT_PAGES=${pages} node --test tests/settings-sim.test.mjs\n${W.log.join('\n')}`;
  assert.deepEqual(got, want, say);
  assert.equal(moving, 0, `writes go on after everything was sent\n${say}`);
  return W;
}

// (the day's counts are the merge's business (js/merge.js takes the larger of two that began from an older day): here only never more than was done)
async function checkRough(seed, pages) {
  const { W, end, got, want, moving } = await history(seed, pages, true);
  const say = `seed ${seed} (rough, ${pages} pages)\n${W.log.join('\n')}`;
  assert.deepEqual({ xp: got.xp, games: got.games, solved: got.solved }, { xp: want.xp, games: want.games, solved: want.solved }, say);
  if (W.lastDay) {
    assert.equal(end.xp.day, dayName(W.lastDay), say);
    assert.ok(end.daily.puzzles >= 1 && end.daily.puzzles <= W.onDay && end.xp.today >= 10 && end.xp.today <= 10 * W.onDay, `the day's counts ${end.daily.puzzles}, ${end.xp.today} of ${W.onDay}\n${say}`);
  }
  assert.equal(W.plain, 0, `a plain write\n${say}`);
  assert.equal(moving, 0, `writes go on after everything was sent\n${say}`);
  return W;
}

const FAILED_ONCE = { 2: [161, 275, 863, 983], 3: [120, 246, 802], 4: [137, 244, 300] };
for (const pages of [2, 3, 4]) {
  test(`${pages} pages, random histories: every answer counted once, and the writing stops`, async () => {
    if (process.env.CT_SEED) { if (Number(process.env.CT_PAGES) === pages) await check(Number(process.env.CT_SEED), pages); return; }
    // (a fixed set for the suite, among them histories that once failed; CT_RUNS for more)
    const runs = Number(process.env.CT_RUNS || 25), bad = [], seeds = Array.from({ length: runs }, (_, i) => i + 1);
    if (!process.env.CT_RUNS) seeds.push(...FAILED_ONCE[pages]);
    let done = 0, first = null, writes = 0, answers = 0;
    for (const seed of seeds) {
      try { const W = await check(seed, pages); writes += W.writes; answers += W.did; } catch (e) { bad.push(seed); first ||= e; }
      done++;
    }
    if (bad.length) { first.message = `${bad.length} of ${done} histories failed (seeds ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
    if (process.env.CT_RUNS) console.log(`# ${pages} pages: ${done} histories, ${answers} answers, ${writes} writes`);
  });
}
test('no database or localStorage full, over midnights: every answer counted once, never by a plain write', async () => {
  const runs = Number(process.env.CT_RUNS || 25), bad = [];
  let first = null;
  const cases = Array.from({ length: runs }, (_, i) => [2, 3, 4].map(pages => [i + 1, pages])).flat();
  // (once failed: a page taken over that did not hear of it; a taken list short of what it stands on; a common version short of or past what both hold)
  if (!process.env.CT_RUNS) cases.push([392, 3], [405, 3], [888, 2], [964, 2], [1203, 3], [1306, 3], [1367, 2], [3937, 3], [4015, 3], [4534, 2], [6262, 2]);
  for (const [seed, pages] of cases) {
    try { await checkRough(seed, pages); } catch (e) { bad.push(`${seed}/${pages}`); first ||= e; }
  }
  if (bad.length) { first.message = `${bad.length} of ${cases.length} histories failed (seed/pages ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
});
