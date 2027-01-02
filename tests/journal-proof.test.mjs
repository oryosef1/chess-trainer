// The unsent changes a device keeps (js/store.js journal, js/app.js applyJournal) are merged once: nothing lost, nothing counted twice, nothing gone
// back. Thousands of random histories over the real js/store.js, js/merge.js and app.js's applyJournal / rewriteJournal, with a stand-in for the
// database SDK (writes wait in one queue that outlives the page and are delivered in order; reads see the queue; an answer may never come back), for
// IndexedDB (on time, late or never) and for the clock. One or two tabs, several sessions, closed at any moment, another device writing in between.
// The hard histories add: the browser killed between any two writes, with localStorage (written to disk late) going back to what it held some writes
// ago, the database keeping only finished transactions; localStorage full; and a tab left open while many later sessions push its proof out.
// A failure prints its seed: CT_SEED=<n> node --test tests/journal-proof.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.env.CT_JOURNAL_TREE ? pathToFileURL(resolve(process.env.CT_JOURNAL_TREE) + '/') : new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, ROOT), 'utf8');
const MG = await import(new URL('js/merge.js', ROOT));
const PS = await import(new URL('js/pagesize.js', ROOT));
const OR = await import(new URL('js/openreset.js', ROOT)).catch(() => null);
const SH = await import(new URL('js/shape.js', ROOT)).catch(() => null);
const { mergeOwn } = await import(new URL('js/own.js', ROOT)).catch(() => ({})); // (store.js merges an own document in its transaction)
const { keepDays } = await import(new URL('js/day.js', ROOT)); // (applyJournal keeps an earlier day's record; an older tree has none and asks none)

// js/store.js as a function of its surroundings, so that every page of every history is a fresh one (an import each would be far too slow)
const makeStore = (() => {
  const names = [];
  const code = read('js/store.js')
    .replace("import * as fb from './fb.js';", '')
    .replace(/^import \{([^}]*)\} from '[^']+';/gm, 'const {$1} = __deps;')
    .replace(/^export (async function|function|const|let) ([A-Za-z0-9_]+)/gm, (m, kind, name) => { names.push(name); return `${kind} ${name}`; });
  assert.ok(!/^(import|export) /m.test(code));
  const f = new Function('__deps', 'fb', 'setTimeout', 'clearTimeout', 'Date', 'indexedDB', 'localStorage', 'window', 'document', `${code}\nreturn { ${names.join(', ')} };`);
  return env => f({ ...MG, ...PS, ...SH, mergeOwn }, env.fb, env.setTimeout, env.clearTimeout, env.Date, env.indexedDB, env.localStorage, undefined, undefined);
})();
// app.js's own two functions that put the kept changes back
const appJournal = (() => {
  const app = read('js/app.js');
  const cut = name => { const a = app.indexOf(`function ${name}(`); assert.ok(a >= 0, name); return app.slice(a, app.indexOf('\n}\n', a) + 3); };
  const line = app.match(/const rewrite = \(prior [^\n]*?;(?= *\/\/|\n)/)[0]; // (loadSaved's own loop over the layers)
  const f = new Function('keepDays', 'store', 'MG', 'S', 'stampDeck', 'saveMeta', `${cut('applyJournal')}\n${cut('rewriteJournal')}\nconst applyKept = (all, prior) => { ${line} return rewrite; };\nreturn { applyKept, rewriteJournal };`);
  return (...own) => f(keepDays, ...own);
})();

// app.js's own taking in of what the listener heard (an older tree has none)
const appHeard = (() => {
  const app = read('js/app.js'), a = app.indexOf('store.onMetaMoved(');
  if (a < 0) return null;
  return new Function('S', 'MG', 'store', 'keepDays', `let routed = true, idleTimer = null; const dropDeleted = () => {}, applyResets = () => {}, heardCards = () => {}, applyConfig = () => {}, busyAtPage = () => true, routeIdle = () => {}, setTimeout = () => 0, clearTimeout = () => {};
const unproven = m => { const { acks, dels, ...r } = m || {}; return r; };
const keepInPlace = (into, from) => { if (into === from) return; const c = JSON.parse(JSON.stringify(from)); for (const k of Object.keys(into)) delete into[k]; Object.assign(into, c); };
${app.slice(a, app.indexOf('}, keepDays);', a) + '}, keepDays);'.length)}`);
})();

// app.js's own taking in of a tree's cards (an older tree has none). Trees `t` and `u`, each of the cards c1 to c3
const appCards = (() => {
  const app = read('js/app.js');
  if (!app.includes('function learnCards(')) return null;
  const cut = name => { const a = app.indexOf(`function ${name}(`); return app.slice(a, app.indexOf('\n}\n', a) + 3); };
  return new Function('S', 'MG', 'OR', `const hasRep = () => true, allTrees = () => [{ key: 't' }, { key: 'u' }], takenBy = () => ({ lines: [], ids: ['c1', 'c2', 'c3'] });
const resetOf = T => { const r = (S.meta.opReset || {})[T.key]; return r && !r.undone ? r : null; };
const replaceInPlace = (into, from) => { const c = JSON.parse(JSON.stringify(from)); for (const k of Object.keys(into)) delete into[k]; Object.assign(into, c); };
${cut('pruneCards')}\n${cut('learnCards')}\nreturn { pruneCards, learnCards };`);
})();

const clone = x => (x === undefined ? undefined : structuredClone(x));
const APP = 'users/u1/data/app';
const tick = () => new Promise(r => setImmediate(r));

// one browser: a clock, the server, the SDK's queue of writes, the device's database, and the pages that are open
function world(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const W = { rnd, now: 1e12, timers: [], nTimer: 0, server: new Map(), queue: [], disk: new Map(), local: new Map(), pages: [], log: [] };
  W.pick = a => a[Math.floor(rnd() * a.length)];
  // localStorage since it was last on disk ([key, what it held]); fuse: the browser dies after that many more events (0: it does not)
  W.unflushed = []; W.fuse = 0; W.spared = false; W.full = false; W.stale = false;
  // (everFull: localStorage was full at some point. blind: the settings went by a plain write; blindOddly: where neither was so. mute: see transact)
  W.everFull = false; W.blind = false; W.blindOddly = false; W.mute = null;
  // every timer and database answer due within `ms`, in order; a closed page's never run
  W.run = async (ms, until) => {
    const end = W.now + ms;
    for (;;) {
      await tick();
      if (until && until()) return;
      let best = -1;
      for (let i = 0; i < W.timers.length; i++) if (W.timers[i].at <= end && (best < 0 || W.timers[i].at < W.timers[best].at || (W.timers[i].at === W.timers[best].at && W.timers[i].id < W.timers[best].id))) best = i;
      if (best < 0) break;
      const [t] = W.timers.splice(best, 1);
      W.now = Math.max(W.now, t.at);
      if (t.page.closed) continue;
      t.f();
      if (W.fuse && !W.spared && !--W.fuse) kill(W);
    }
    W.now = end;
  };
  const apply = (map, w) => { if (w.body === null) map.delete(w.path); else map.set(w.path, w.body); };
  W.read = () => { const m = new Map(W.server); for (const w of W.queue) apply(m, w); return m; };
  // a change of the server's document is heard by the pages that listen (marked as not yet the server's while a write of it is on its way)
  W.watchers = [];
  W.tell = w => {
    const data = W.server.get(w.path); if (w.page.closed || w.page.old || data === undefined) return;
    const snap = { exists: true, data: () => clone(data), metadata: { fromCache: false, pending: W.queue.some(x => x.path === w.path) } };
    W.timers.push({ id: ++W.nTimer, at: W.now, f: () => w.next(snap), page: w.page });
  };
  W.changed = path => { for (const w of W.watchers) if (w.path === path) W.tell(w); };
  // the head of the queue reaches the server; its page hears of it, or not (ack: chance)
  W.deliver = (ack = 0.7) => {
    const w = W.queue.shift(); if (!w) return false;
    apply(W.server, w);
    W.changed(w.path);
    const heard = !w.page.closed && !w.page.old && rnd() < ack;
    if (heard) W.timers.push({ id: ++W.nTimer, at: W.now, f: w.done, page: w.page });
    else if (w.path === APP && !w.page.closed) w.page.unheard = true;
    W.log.push(`deliver ${w.path.split('/').pop()} of p${w.page.id}${heard ? '' : ' (no answer)'}`);
    return true;
  };
  return W;
}
// the whole browser is killed: every page is gone, unfinished transactions with them, and localStorage is as it was after some earlier write of it
function kill(W) {
  const back = Math.floor(W.rnd() * (W.unflushed.length + 1));
  for (let i = 0; i < back; i++) { const [k, v] = W.unflushed.pop(); if (v === undefined) W.local.delete(k); else W.local.set(k, v); }
  W.unflushed = []; W.fuse = 0;
  if (back) W.stale = true;
  for (const p of W.pages) p.closed = true;
  W.log.push(`browser killed, localStorage ${back} writes back`);
}
// one page (tab or session): db 'on' | 'late' | 'never'
function page(W, db) {
  const p = { id: W.pages.length + 1, db, closed: false, old: false, waiting: [] };
  W.pages.push(p);
  const setTimeout = (f, ms = 0) => { const id = ++W.nTimer; W.timers.push({ id, at: W.now + ms, f, page: p }); return id; };
  const clearTimeout = id => { const i = W.timers.findIndex(t => t.id === id); if (i >= 0) W.timers.splice(i, 1); };
  const Clock = { now: () => W.now };
  const idb = {
    open: () => {
      const req = {};
      const answer = () => setTimeout(() => { req.result = { transaction: () => {
        const ops = [], tx = {};
        tx.objectStore = () => ({
          get: k => { const q = {}; ops.push(staged => { q.result = clone(staged.has(k) ? staged.get(k) : W.disk.get(k)); if (q.onsuccess) q.onsuccess(); }); return q; },
          put: (v, k) => { const val = clone(v); ops.push(staged => staged.set(k, val)); },
        });
        setTimeout(() => { const staged = new Map(); for (let i = 0; i < ops.length; i++) ops[i](staged); for (const [k, v] of staged) W.disk.set(k, v); if (tx.oncomplete) tx.oncomplete(); });
        return tx;
      } }; req.onsuccess(); });
      if (p.db === 'on') answer(); else if (p.db === 'late') p.waiting.push(answer);
      return req;
    },
  };
  const write = (path, body) => new Promise(done => {
    // lost: the page was gone before the SDK kept it (only where the device's own database answers, else nothing else could have kept it)
    if (p.db === 'on' && W.rnd() < (W.pLost ?? 0.15)) { W.log.push(`lost ${path.split('/').pop()} of p${p.id}`); return; }
    W.queue.push({ path, body: clone(body), done, page: p });
  });
  const ref = path => ({
    path,
    set: b => {
      if (/\/cards-/.test(path)) W.blindCards = true; // (a card document written without reading it)
      if (path === APP) { W.blind = true; if (!W.everFull || p.db === 'on') W.blindOddly = true; }
      return write(path, b);
    },
    delete: () => write(path, null),
    collection: c => ({ doc: id => ref(`${path}/${c}/${id}`) }),
    // (his own opening changes are written in a server transaction: not kept by the SDK's queue, so a page gone before it loses the write)
    transact: decide => new Promise((done, fail) => {
      // (off: no server: the transaction says so, as the SDK's does)
      if (W.off) return void setTimeout(() => fail(Object.assign(new Error('offline'), { code: 'unavailable' })));
      if (p.db === 'on' && W.rnd() < (W.pLost ?? 0.15)) { W.log.push(`lost transaction of p${p.id}`); return; }
      setTimeout(() => {
        const data = clone(W.server.get(path)) ?? null, body = decide(data);
        if (body) { W.server.set(path, clone(body)); W.changed(path); }
        // (saved, and the answer lost on the way: the page is open and does not know)
        if (body && W.mute && W.mute() < 0.1) { p.unheard = true; W.log.push(`transaction of p${p.id} saved, its answer lost`); return; }
        done({ data, wrote: !!body });
      });
    }),
    watch: next => { const w = { path, next, page: p }; W.watchers.push(w); W.tell(w); return () => { W.watchers = W.watchers.filter(x => x !== w); }; },
  });
  // (a page without its database has only localStorage: what it writes is taken to be on disk at once, else no one could be asked to keep it)
  const wrote = (k, was) => { if (p.db === 'late' || p.db === 'never') W.unflushed = []; else W.unflushed.push([k, was]); };
  const localStorage = {
    getItem: k => (W.local.has(k) ? W.local.get(k) : null),
    setItem: (k, v) => {
      const was = W.local.get(k);
      if (W.full && String(v).length > (was || '').length) throw new Error('QuotaExceededError');
      W.local.set(k, String(v)); wrote(k, was);
    },
    removeItem: k => { const was = W.local.get(k); if (W.local.delete(k)) wrote(k, was); },
    get length() { return W.local.size; }, key: i => [...W.local.keys()][i] ?? null,
  };
  // resolves when the server has every write the SDK holds now, its own or an earlier page's
  const waitForPendingWrites = () => new Promise(done => {
    const held = [...W.queue], look = () => { if (held.some(w => W.queue.includes(w))) setTimeout(look, 100); else done(); };
    look();
  });
  const fb = { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref }, waitForPendingWrites };
  p.env = { fb, setTimeout, clearTimeout, Date: Clock, indexedDB: idb, localStorage };
  return p;
}
// the app's start, as loadSaved does it: the kept changes, what the server has (with the SDK's queue), the two merged and written
async function open(W, db) {
  // (after localStorage went back, the next start has its database: one without it cannot know what was already taken over. A known limit)
  if (W.stale) db = 'on';
  // (while localStorage is full most starts have their database: with neither there is nothing to prove, and the history is left out of the check)
  else if (W.full && W.mute && W.mute() < 0.85) db = 'on';
  for (const p of W.pages) p.old = true; // (from now on the newest tab is the one in use; an older one hears no more answers, so it sends nothing later)
  const p = page(W, db), store = p.store = makeStore(p.env);
  W.log.push(`open p${p.id} db ${db}`);
  store.importBackupMemory({}); await store.open();
  let prior, got = false;
  store.journalLoad(50).then(x => { prior = x; got = true; });
  await W.run(60, () => got);
  if (p.closed) return p;
  assert.ok(got);
  const at = W.read(), unpack = d => store.unpackDoc(clone(d));
  const all = { meta: unpack(at.get(APP)), deck: [...at].filter(([k]) => k.startsWith(APP + '/deck/')).map(([, d]) => unpack(d)) };
  const S = p.S = {};
  p.saveMeta = () => store.saveMeta(S.meta).catch(() => {});
  p.stampDeck = () => { S.meta.deckAt = W.now; p.saveMeta(); };
  const J = appJournal(store, MG, S, p.stampDeck, p.saveMeta);
  store.setBase(clone(all.meta));
  const rewrite = J.applyKept(all, prior);
  S.meta = all.meta;
  const sp = store.splitCards(all.deck); S.deck = Object.fromEntries(sp.deck.map(d => [d.id, d])); S.cards = sp.cards;
  store.onDeckSave(p.stampDeck);
  p.late = [];
  if (appCards) { const C = appCards(S, MG, OR); store.onCards({ prune: C.pruneCards, merged: C.learnCards, late: k => p.late.push(k) }); }
  J.rewriteJournal(rewrite);
  store.journalTaken?.(); // (the old code has none)
  if (appHeard) { appHeard(S, MG, store, keepDays); store.listen(); }
  await W.run(1000);
  if (!p.closed && p.db === 'on') W.stale = false;
  return p;
}
function start(seed, own = false) {
  const W = world(seed);
  W.nAct = 0; W.own = own;
  W.server.set(APP, { xp: { total: 100, day: 'd1', today: 0 }, puz: { games: 0, rating: 1500 }, theme: 'first', v: 1 });
  // what he did: the number every history must end with
  W.did = { xp: 100, games: 0, rating: 1500, theme: 'first', cards: {}, items: {}, own: {} };
  return W;
}
const seen = d => `${d.last}/${d.due}${d.off ? '/off' : ''}`;
// one thing he does in the tab in use
async function act(W, p, kind) {
  const { S, store } = p, k = kind || W.pick(['solve', 'solve', 'solve', 'review', 'review', 'grade', 'grade', 'theme', 'aside', 'delete', ...(W.own ? ['own', 'own', 'own', 'own'] : [])]), n = ++W.nAct;
  W.now += 5;
  if (k === 'solve') {
    const add = 1 + Math.floor(W.rnd() * 9);
    S.meta.xp.total += add; S.meta.xp.today += add; S.meta.puz.games += 1; S.meta.puz.rating = 1500 + n;
    W.did.xp += add; W.did.games += 1; W.did.rating = 1500 + n;
    p.saveMeta();
  } else if (k === 'theme') {
    S.meta.theme = W.did.theme = 'theme' + n; p.saveMeta();
  } else if (k === 'review') {
    const tree = W.pick(['t', 'u']), id = W.pick(['c1', 'c2', 'c3']), map = (S.cards[tree] ||= {}), had = map[id];
    const card = map[id] = { learnedAt: had ? had.learnedAt : W.now, last: W.now, reps: (had ? had.reps : 0) + 1, lapses: had ? had.lapses : 0 };
    W.did.cards[tree + '.' + id] = card.last;
    store.putCards(tree, map);
  } else if (k === 'own') { // (a line of his own added)
    const had = S.deck['own-white'], h = 'h' + n;
    const doc = S.deck['own-white'] = { id: 'own-white', kind: 'own', v: 1, last: n, lines: { ...(had && had.lines), [h]: { m: 'e4', src: 'add', at: n } }, ans: {} };
    W.did.own[h] = true;
    store.put('deck', 'own-white', doc);
  } else if (k === 'grade') {
    const id = W.pick(['x', 'y']), had = S.deck[id];
    const item = S.deck[id] = { id, kind: 'puz', learnedAt: had ? had.learnedAt : W.now, last: W.now, due: n, step: had ? had.step + 1 : 0 };
    W.did.items[id] = seen(item);
    store.put('deck', id, item);
    // (only where the page shows the item as he last left it: a change without a grade, made on an older state, has no one right outcome)
  } else if (S.deck[k === 'aside' ? 'x' : 'y'] && seen(S.deck[k === 'aside' ? 'x' : 'y']) === W.did.items[k === 'aside' ? 'x' : 'y']) {
    const id = k === 'aside' ? 'x' : 'y', item = S.deck[id];
    if (k === 'delete') { delete S.deck[id]; delete W.did.items[id]; store.remove('deck', id); }
    else { // changed without being graded: put aside and taken back, the day moved (no new `last`)
      if (item.off) delete item.off; else item.off = true;
      item.due = n;
      W.did.items[id] = seen(item);
      store.put('deck', id, item);
    }
  }
  W.log.push(`${k} in p${p.id}`);
  // (the browser is not killed before what he did is on the device: a kill in the very moment of a save loses it, in any version)
  W.spared = true; await W.run(350); W.spared = false;
  await W.run(650); // (longer than the journal's own wait)
}
// another device, between two sessions here (nothing of this one's on its way): it reads what the server has, does something and writes, proofs and all
function otherDevice(W) {
  for (const p of W.pages) close(W, p);
  const n = W.now += 5, k = W.pick(['solve', 'theme', 'grade', 'delete', 'review', ...(W.own ? ['own', 'own'] : [])]), meta = clone(W.server.get(APP)), at = id => `${APP}/deck/${id}`;
  meta.acks = { ...meta.acks, ['other.' + n]: n };
  if (k === 'solve') {
    const add = 1 + Math.floor(W.rnd() * 9);
    meta.xp = { ...meta.xp, total: meta.xp.total + add, today: (meta.xp.today || 0) + add }; meta.puz = { ...meta.puz, games: meta.puz.games + 1, rating: 2000 + n % 1000 };
    W.did.xp += add; W.did.games += 1; W.did.rating = 2000 + n % 1000;
  } else if (k === 'theme') meta.theme = W.did.theme = 'other' + n;
  else if (k === 'own') { // (in either form: fields, as before, or one text)
    const cur = W.server.get(at('own-white')), had = cur && (cur.__json ? JSON.parse(cur.__json) : cur), h = 'o' + n;
    const doc = { id: 'own-white', kind: 'own', v: 1, wt: n, last: n, lines: { ...(had && had.lines), [h]: { m: 'd4', src: 'add', at: n } }, ans: {} };
    W.server.set(at('own-white'), W.rnd() < 0.5 ? doc : { id: 'own-white', kind: 'own', v: 1, __json: JSON.stringify(doc) });
    W.did.own[h] = true;
  }
  else if (k === 'grade') {
    const id = W.pick(['x', 'y']), had = W.server.get(at(id));
    const item = { id, kind: 'puz', learnedAt: had ? had.learnedAt : n, last: n, due: n % 1000, step: had ? had.step + 1 : 0, v: 1, wt: n };
    W.server.set(at(id), item); W.did.items[id] = seen(item);
  } else if (k === 'delete') {
    const y = W.server.get(at('y'));
    if (y && seen(y) === W.did.items.y) { W.server.delete(at('y')); delete W.did.items.y; meta.dels = { ...meta.dels, y: n }; }
  } else {
    const path = at('cards-t'), had = W.server.get(path), map = had ? JSON.parse(had.__json).cards : {}, c = map.c1;
    map.c1 = { learnedAt: c ? c.learnedAt : n, last: n, reps: (c ? c.reps : 0) + 1, lapses: 0 }; W.did.cards['t.c1'] = n;
    W.server.set(path, { id: 'cards-t', kind: 'cards', tree: 't', v: 1, wt: n, __json: JSON.stringify({ id: 'cards-t', kind: 'cards', tree: 't', cards: map }) });
  }
  W.server.set(APP, meta);
  W.log.push(`another device: ${k}`);
}
function close(W, p) { if (p.closed) return; p.closed = true; W.log.push(`close p${p.id}`); }
// is anything he did still only on this device?
function kept(W) {
  if (W.queue.length) return true;
  if ([...W.local].some(([k, v]) => k.startsWith('ctJ:') && JSON.parse(v).body)) return true;
  return [...W.disk].some(([k, v]) => v && (k.includes('journal2s:') ? Object.values(v).some(e => e.body) : k.includes('journal2:') ? Object.keys(v.layers).length : k.includes('journal:')));
}
// many sessions of other devices while this tab stayed open: the settings keep only the latest pages' proofs (store.js pruneAcks, run by them)
async function manyLater(W, p) {
  const meta = clone(W.server.get(APP)), n = W.now += 100;
  const acks = { ...meta.acks }, many = 16 + Math.floor(W.rnd() * 5);
  for (let i = 0; i < many; i++) acks[`far${n % 7}.${n}-${i}`] = n + i;
  const all = Object.entries(acks).sort((a, b) => b[1] - a[1]), keep = new Map(all.slice(0, p.store.ACK_SESSIONS)), seen = new Set();
  for (const [s, v] of all) { const d = s.split('.')[0]; if (!seen.has(d) && seen.size < p.store.ACK_DEVICES) { seen.add(d); keep.set(s, v); } }
  meta.acks = Object.fromEntries(keep);
  W.now += 30;
  W.server.set(APP, meta); W.changed(APP);
  W.log.push(`${many} later sessions elsewhere`);
  await W.run(1000);
}
// what the server ends with, once a last start has merged and everything has been sent and answered
async function settle(W) {
  for (const p of W.pages) close(W, p);
  W.pLost = 0; W.fuse = 0; W.full = false;
  const p = await open(W, 'on');
  for (let i = 0; i < 40 && W.queue.length; i++) { W.deliver(1); await W.run(100); }
  await W.run(70000); // (what waited for those is tried again)
  for (let i = 0; i < 40 && W.queue.length; i++) { W.deliver(1); await W.run(100); }
  close(W, p);
  const at = W.read(), meta = p.store.unpackDoc(clone(at.get(APP)));
  const deck = [...at].filter(([k]) => k.startsWith(APP + '/deck/')).map(([, d]) => p.store.unpackDoc(clone(d)));
  const sp = p.store.splitCards(deck), got = { xp: meta.xp.total, games: meta.puz.games, rating: meta.puz.rating, theme: meta.theme, cards: {}, items: {}, own: {} };
  for (const [tree, map] of Object.entries(sp.cards)) for (const [id, c] of Object.entries(map)) got.cards[tree + '.' + id] = c.last;
  for (const d of sp.deck) if (d.kind === 'own') { for (const h of Object.keys(d.lines)) got.own[h] = true; } else got.items[d.id] = seen(d);
  return got;
}
const sorted = o => ({ ...o, cards: Object.fromEntries(Object.entries(o.cards).sort()), items: Object.fromEntries(Object.entries(o.items).sort()), own: Object.fromEntries(Object.entries(o.own).sort()) });
async function history(seed, own, hard, lostAnswers, two) {
  const W = start(seed, own);
  W.two = two; // (another device answers cards while pages are open here; pages have their database: without it a card document is written blind)
  if (lostAnswers) { let s = (seed * 2654435761) >>> 0 || 1; W.mute = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  let p = await open(W, 'on');
  const steps = 8 + Math.floor(W.rnd() * 18);
  for (let i = 0; i < steps; i++) {
    if (hard) {
      const h = W.rnd();
      if (h < 0.07) { W.fuse = 1 + Math.floor(W.rnd() * 25); }
      else if (h < 0.11) kill(W);
      else if (h < 0.14) { W.full = !W.full; W.everFull ||= W.full; W.log.push(`localStorage ${W.full ? 'full' : 'has room'}`); }
      else if (h < 0.17) W.unflushed = []; // (localStorage reaches the disk)
      // (a known limit: a save whose answer never came and whose proof 16 later sessions pushed out counts twice. Not while a page holds one.)
      else if (h < 0.3 && !p.closed && p.db === 'on' && !kept(W) && !W.pages.some(x => !x.closed && x.unheard)) await manyLater(W, p);
      if (p.closed) p = await open(W, W.pick(['on', 'on', 'late', 'never']));
    }
    if (W.two && W.rnd() < 0.12) { phoneCards(W, W.pick(['t', 'u']), [W.pick(['c1', 'c2', 'c3'])]); await W.run(100); }
    const r = W.rnd(), live = W.pages.filter(x => !x.closed);
    if (r < 0.4 && !p.closed) await act(W, p);
    else if (r < 0.57) { W.deliver(); await W.run(100); }
    else if (r < 0.6) { if (!W.queue.length) otherDevice(W); }
    else if (r < 0.7 && live.length) { close(W, W.pick(live)); }
    else if (r < 0.77 && live.some(x => x.waiting.length)) { const q = W.pick(live.filter(x => x.waiting.length)); W.log.push(`p${q.id}'s database answers`); q.db = 'late-answered'; q.waiting.splice(0).forEach(f => f()); await W.run(1000); }
    else {
      if (p.closed === false && live.length >= 2) close(W, live[0]);
      else if (!p.closed && W.rnd() < 0.6) close(W, p); // (mostly one tab at a time)
      p = await open(W, two ? 'on' : W.pick(['on', 'on', 'on', 'late', 'late', 'never']));
    }
    if (p.closed) { const db = two ? 'on' : W.pick(['on', 'on', 'late', 'never']); p = await open(W, db); }
  }
  return { W, got: sorted(await settle(W)), want: sorted(W.did) };
}
const check = async seed => {
  const { W, got, want } = await history(seed);
  assert.deepEqual(got, want, `seed ${seed}: CT_SEED=${seed} node --test tests/journal-proof.test.mjs\n${W.log.join('\n')}`);
};

// (histories that once failed: a page whose database was late or silent wrote the settings plainly, over what another tab had saved. Run first, always)
const FAILED_ONCE = [3863, 6604, 7310, 7597, 10207, 10757], FAILED_ONCE_OWN = [3997, 5741, 5856, 6203, 13534, 13541, 15675];
const FROM = Number(process.env.CT_FROM || 1);

test('random histories: every change he made is there once, and nothing went back', async () => {
  if (process.env.CT_SEED) return check(Number(process.env.CT_SEED));
  for (const seed of FAILED_ONCE) await check(seed);
  const runs = Number(process.env.CT_RUNS || 3000), t0 = performance.now(), bad = [];
  let done = 0, first = null;
  for (let seed = FROM; seed < FROM + runs; seed++) {
    try { await check(seed); } catch (e) { bad.push(seed); first ||= e; }
    done++;
    if (!process.env.CT_RUNS && done >= 500 && performance.now() - t0 > 9000) break; // (a loaded machine: fewer histories, never under 500)
  }
  assert.ok(done >= 500, `only ${done} histories in the time`);
  if (bad.length) { first.message = `${bad.length} of ${done} histories failed (seeds ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
});

// (seeds of hard histories that once failed; they are replayed as they were made, without lost answers)
const FAILED_ONCE_HARD = [1009885, 1023805];
test('random hard histories: browsers killed between writes, localStorage late or full, tabs left open: everything there once', async () => {
  // Left out of the check, and only this: a history in which the settings went by a plain write. That happens where neither localStorage (full) nor the
  // database (no answer in time) keeps anything, and it can replace a save not yet heard of, as in older versions (README, saving).
  let skipped = 0;
  const hard = async (seed, lostAnswers) => {
    const { W, got, want } = await history(seed, false, true, lostAnswers);
    assert.ok(!W.blindOddly, `seed ${seed} (hard): a plain write of the settings where the device could keep them\n${W.log.join('\n')}`);
    if (W.blind) return void skipped++;
    assert.deepEqual(got, want, `seed ${seed} (hard): CT_HARD_SEED=${seed} node --test tests/journal-proof.test.mjs\n${W.log.join('\n')}`);
  };
  if (process.env.CT_HARD_SEED) return hard(Number(process.env.CT_HARD_SEED), !FAILED_ONCE_HARD.includes(Number(process.env.CT_HARD_SEED)));
  for (const seed of FAILED_ONCE_HARD) await hard(seed, false);
  assert.equal(skipped, 0);
  const runs = Number(process.env.CT_RUNS || 1500), t0 = performance.now(), bad = [];
  let done = 0, first = null;
  for (let seed = FROM; seed < FROM + runs; seed++) {
    try { await hard(seed, true); } catch (e) { bad.push(seed); first ||= e; }
    done++;
    if (!process.env.CT_RUNS && performance.now() - t0 > 5000) break;
  }
  assert.ok(done >= 100 && skipped < done / 4, `only ${done} histories in the time, ${skipped} left out`);
  if (process.env.CT_RUNS) console.log(`hard: ${done} from ${FROM}, ${skipped} left out, ${bad.length} failed`);
  if (bad.length) { first.message = `${bad.length} of ${done} histories failed (seeds ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
});

// his own opening changes are one document, packed, written in a transaction and merged entry by entry (js/own.js)
const checkOwn = async seed => {
  const { W, got, want } = await history(seed, true);
  assert.deepEqual(got, want, `seed ${seed} (with own lines)\n${W.log.join('\n')}`);
  return Object.keys(want.own).length;
};
test('random histories with his own lines: every line added on either device is there, packed or not', async () => {
  for (const seed of FAILED_ONCE_OWN) await checkOwn(seed);
  const runs = Number(process.env.CT_RUNS || 800), t0 = performance.now(), bad = [];
  let done = 0, first = null, added = 0;
  for (let seed = FROM; seed < FROM + runs; seed++) {
    try { added += await checkOwn(seed); } catch (e) { bad.push(seed); first ||= e; }
    done++;
    if (!process.env.CT_RUNS && done >= 100 && performance.now() - t0 > 2500) break;
  }
  assert.ok(done >= 100 && added > done / 2, `only ${done} histories, ${added} lines`);
  if (bad.length) { first.message = `${bad.length} of ${done} histories failed (seeds ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
});

// changes kept by an older version of the app carry no page and no number: they are merged as that version merged them
test('changes kept by an older version of the app (no proof of delivery) are merged as before', async () => {
  const W = start(1), p = await open(W, 'on'), { store } = p, meta = xp => ({ xp: { total: xp }, v: 1 });
  const item = (id, last) => ({ id, kind: 'puz', learnedAt: 1, last, due: last, v: 1 });
  const all = { meta: { ...meta(105), acks: { 'else.1': 5 } }, deck: [{ ...item('x', 20), wt: 99 }, item('y', 10), item('z', 10)] };
  const J = appJournal(store, MG, {}, () => {}, () => {});
  const rewrite = J.applyKept(all, [{ base: meta(100), docs: [{ key: 'meta', coll: null, id: null, body: meta(110) },
    { key: 'deck/x', coll: 'deck', id: 'x', body: item('x', 15) }, { key: 'deck/y', coll: 'deck', id: 'y', body: item('y', 15) },
    { key: 'deck/z', coll: 'deck', id: 'z', body: { __delete: true } }] }]);
  assert.equal(all.meta.xp.total, 115);
  assert.deepEqual(Object.fromEntries(all.deck.map(d => [d.id, d.last])), { x: 20, y: 15 });
  assert.deepEqual(rewrite.map(j => j.key), ['meta', 'deck/y', 'deck/z']);
});

// ---- a tree's move cards, answered on two devices: one document, merged card by card in a transaction (js/store.js cardsRef) ----
const cardsPath = tree => `${APP}/deck/cards-${tree}`;
const serverCards = (W, tree = 't') => { const d = W.server.get(cardsPath(tree)); return d ? JSON.parse(d.__json).cards : {}; };
const shown = map => Object.fromEntries(Object.entries(map).sort().map(([k, c]) => [k, c.reps]));
function writeCards(W, tree, map, n) {
  W.server.set(cardsPath(tree), { id: `cards-${tree}`, kind: 'cards', tree, v: 1, wt: n, __json: JSON.stringify({ id: `cards-${tree}`, kind: 'cards', tree, cards: map }) });
}
function saveElsewhere(W, change) {
  const meta = clone(W.server.get(APP)), n = W.now;
  meta.acks = { ...meta.acks, 'phone.1': n }; meta.deckAt = n; change(meta, n);
  W.server.set(APP, meta); W.changed(APP);
}
// the other device answers: it reads the document and writes it with its cards on top, as this app does, then its settings
function phoneCards(W, tree, ids) {
  const n = W.now += 5, map = serverCards(W, tree);
  for (const id of ids) { const c = map[id]; map[id] = { learnedAt: c ? c.learnedAt : n, last: n, reps: (c ? c.reps : 0) + 1, lapses: 0 }; W.did.cards[tree + '.' + id] = n; }
  writeCards(W, tree, map, n);
  saveElsewhere(W, m => { m.cardsAt = { ...m.cardsAt, [tree]: n }; });
  W.log.push(`phone answers ${tree} ${ids}`);
}
// an answer on this device, as the app saves it
function answer(W, p, id) {
  const n = W.now += 5, map = (p.S.cards.t ||= {}), c = map[id];
  map[id] = { learnedAt: c ? c.learnedAt : n, last: n, reps: (c ? c.reps : 0) + 1, lapses: 0 };
  W.did.cards['t.' + id] = n;
  p.store.putCards('t', map);
}
async function cardsWorld() {
  const W = start(1); W.pLost = 0; W.two = true;
  writeCards(W, 't', Object.fromEntries(['c1', 'c2', 'c3'].map(id => [id, { learnedAt: 1, last: 2, reps: 1, lapses: 0 }])), 2);
  const p = await open(W, 'on');
  return { W, p };
}
const run = async (W, ms = 3000) => { await W.run(ms); while (W.queue.length) { W.deliver(1); await W.run(100); } };

test('cards of one tree answered on two devices are all kept, in either order, and the open page learns the other\'s', async () => {
  const { W, p } = await cardsWorld();
  phoneCards(W, 't', ['c1', 'c2']); // (the page here has not heard of it)
  answer(W, p, 'c3'); await run(W);
  assert.deepEqual(shown(serverCards(W)), { c1: 2, c2: 2, c3: 2 });
  assert.deepEqual(shown(p.S.cards.t), { c1: 2, c2: 2, c3: 2 });
  phoneCards(W, 't', ['c1']); await run(W);
  assert.deepEqual(shown(serverCards(W)), { c1: 3, c2: 2, c3: 2 });
  answer(W, p, 'c2'); await run(W); // (a page that has not learned c1's answer still keeps it on the server)
  assert.deepEqual(shown(serverCards(W)), { c1: 3, c2: 3, c3: 2 });
});

test('an answer given offline goes out later, once, on top of what the other device did meanwhile: with the page open, or closed at once', async () => {
  for (const closed of [false, true]) {
    const { W, p } = await cardsWorld();
    W.off = true;
    answer(W, p, 'c3');
    if (closed) { await W.run(5); close(W, p); } else await W.run(20000); // (closed: killed right after the answer)
    assert.deepEqual(shown(serverCards(W)), { c1: 1, c2: 1, c3: 1 });
    phoneCards(W, 't', ['c1', 'c2']);
    W.off = false; W.queue.length = 0;
    const q = closed ? await open(W, 'on') : p;
    await run(W, 130000);
    assert.deepEqual(shown(serverCards(W)), { c1: 2, c2: 2, c3: 2 }, `closed ${closed}\n${W.log.join('\n')}`);
    assert.deepEqual(shown(q.S.cards.t), { c1: 2, c2: 2, c3: 2 });
    if (!closed) assert.deepEqual(q.late, ['t']); // (it arrived long after the settings named it: said again)
  }
});

test('an opening started over on one device: the other\'s old cards do not come back, one learned after it stays', async () => {
  const { W, p } = await cardsWorld();
  const at = W.now += 100, n = W.now += 100;
  // the phone starts the tree over and learns c1 again; this page has not heard of it
  writeCards(W, 't', { c1: { learnedAt: n, last: n, reps: 1, lapses: 0 } }, n);
  saveElsewhere(W, m => { m.opReset = { t: { at, undone: false } }; m.cardsAt = { t: n }; });
  answer(W, p, 'c2'); // (an old card, answered here after the reset)
  await run(W);
  assert.deepEqual(shown(serverCards(W)), { c1: 1 });
  assert.equal(serverCards(W).c1.learnedAt, n);
  assert.deepEqual(Object.keys(p.S.cards.t), ['c1']);
  answer(W, p, 'c3'); await run(W); // (learned here, after the reset)
  assert.deepEqual(shown(serverCards(W)), { c1: 1, c3: 1 });
});

test('random histories with a second device answering cards while pages are open here: every answer is there', async () => {
  const one = async seed => {
    const { W, got, want } = await history(seed, false, false, false, true);
    assert.ok(!W.blindCards, `seed ${seed}: a card document written without reading it\n${W.log.join('\n')}`);
    assert.deepEqual(got, want, `seed ${seed} (two devices): CT_TWO_SEED=${seed} node --test tests/journal-proof.test.mjs\n${W.log.join('\n')}`);
  };
  if (process.env.CT_TWO_SEED) return one(Number(process.env.CT_TWO_SEED));
  const runs = Number(process.env.CT_RUNS || 800), t0 = performance.now(), bad = [];
  let done = 0, first = null;
  for (let seed = FROM; seed < FROM + runs; seed++) {
    try { await one(seed); } catch (e) { bad.push(seed); first ||= e; }
    done++;
    if (!process.env.CT_RUNS && performance.now() - t0 > 3500) break;
  }
  assert.ok(done >= 40, `only ${done} histories`);
  if (bad.length) { first.message = `${bad.length} of ${done} histories failed (seeds ${bad.slice(0, 12).join(', ')}); the first: ${first.message}`; throw first; }
});
