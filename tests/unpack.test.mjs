// What js/store.js hands out is the caller's own: the SDK makes a new object at every data(), so it is taken as it is (no second copy), and nothing the
// caller does to it reaches a later read. Objects the app keeps itself are copied (unpackDoc). A long list is unpacked in slices.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MG = await import('../js/merge.js'), PS = await import('../js/pagesize.js'), SH = await import('../js/shape.js');
const names = [];
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", '')
  .replace(/^import \{([^}]*)\} from '[^']+';/gm, 'const {$1} = __deps;')
  .replace(/^export (async function|function|const|let) ([A-Za-z0-9_]+)/gm, (m, kind, name) => { names.push(name); return `${kind} ${name}`; });
// (the long give-up timers of a read do not keep the test running after it)
const later = (f, ms) => { const t = setTimeout(f, ms); if (ms >= 8000) t.unref(); return t; };
const make = new Function('__deps', 'fb', 'localStorage', 'performance', 'MessageChannel', 'setTimeout', `${code}\nreturn { ${names.join(', ')} };`);

const clone = x => structuredClone(x);
const APP = 'users/u1/data/app';
const card = { id: 'cards-t', kind: 'cards', tree: 't', __json: JSON.stringify({ id: 'cards-t', kind: 'cards', tree: 't', cards: { c1: { step: 2, line: [['e2e4', 'e7e5']] } } }), wt: 7, v: 1 };
const game = { end: 1, color: 'w', san: [], ev: [] }; // (what a stored game cannot be without, js/shape.js)
const DOCS = () => new Map(Object.entries({
  [APP]: { v: 1, hist: { day: { n: 3 } } },
  [`${APP}/games/g1`]: { ...game, id: 'g1', san: ['e4', 'e5'], cls: { events: [], w: [{ best: 'd4' }] } }, // (no v: written before there was one)
  [`${APP}/games/g2`]: { id: 'g2', v: 1, __json: JSON.stringify({ ...game, id: 'g2', evs: [[1, 2], [3]] }) },
  [`${APP}/reviews/g1`]: { id: 'g1', v: 1, seen: [1, 5] },
  [`${APP}/deck/cards-t`]: card,
  [`${APP}/deck/x`]: { id: 'x', v: 1, wt: 3, line: ['e2e4'] },
}));
// a database whose data() converts what it holds into new objects at every call, as the SDK does
function world({ data = clone, perf = performance, channel = MessageChannel } = {}) {
  const docs = DOCS(), local = new Map(), reads = { server: 0, device: 0 };
  const snap = path => ({ exists: docs.has(path), data: () => (docs.has(path) ? data(docs.get(path)) : undefined), metadata: { fromCache: false, pending: false } });
  const ref = path => ({ path, get: async () => snap(path), getCached: async () => snap(path), set: async () => {}, delete: async () => {}, collection: n => coll(`${path}/${n}`),
    transact: async decide => { const was = docs.has(path) ? data(docs.get(path)) : null, body = decide(was); return { data: was, wrote: !!body }; } });
  const coll = (path, after = null, size = Infinity) => {
    const get = fromCache => async () => (reads[fromCache ? 'device' : 'server']++, { metadata: { fromCache }, docs: [...docs.keys()].filter(k => k.startsWith(path + '/')).sort().map(k => ({ id: k.slice(path.length + 1), data: () => data(docs.get(k)) })).filter(d => after === null || d.id > after).slice(0, size) });
    return { doc: id => ref(`${path}/${id}`), where: (f, op, v) => coll(path, op === '>' ? v : after, size), orderBy: () => coll(path, after, size), limit: n => coll(path, after, n), get: get(false), getCached: get(true) };
  };
  const localStorage = { getItem: k => (local.has(k) ? local.get(k) : null), setItem: (k, v) => local.set(k, String(v)), removeItem: k => local.delete(k) };
  const page = async () => { const s = make({ ...MG, ...PS, ...SH }, { currentUser: async () => ({ uid: 'u1' }), db: { doc: ref } }, localStorage, perf, channel, later); assert.equal(await s.open(), 'db'); return s; };
  return { docs, page, reads };
}
const byId = list => Object.fromEntries(list.map(d => [d.id, d]));
// changes every object and list inside x
const spoil = x => { if (x && typeof x === 'object') { for (const k of Object.keys(x)) { spoil(x[k]); if (typeof x[k] === 'string') x[k] = 'spoilt'; else if (typeof x[k] === 'number') x[k] = -1; } if (Array.isArray(x)) x.push('spoilt'); else x.spoilt = true; } };

const check = all => {
  const games = byId(all.games), deck = byId(all.deck);
  assert.deepEqual(games.g1, { ...game, id: 'g1', san: ['e4', 'e5'], cls: { events: [], w: [{ best: 'd4' }] }, v: 1 }); // a plain document, v filled in
  assert.deepEqual(games.g2, { ...game, id: 'g2', evs: [[1, 2], [3]], v: 1 }); // kept as text (a list in a list), no v inside
  assert.deepEqual(deck['cards-t'], { id: 'cards-t', kind: 'cards', tree: 't', cards: { c1: { step: 2, line: [['e2e4', 'e7e5']] } }, v: 1, wt: 7 }); // wt stands beside the text
  assert.equal(deck.x.wt, 3);
  assert.deepEqual(all.meta, { v: 1, hist: { day: { n: 3 } } });
};

test('a start from the server and one from the device copy give the same documents, and changing them changes no later read', async () => {
  const w = world(), s = await w.page();
  const first = await s.loadAll(); check(first); assert.deepEqual(w.reads, { server: 3, device: 0 });
  spoil(first);
  for (let i = 1; i <= 2; i++) { // nothing changed on the server: the three collections come from the device copy alone
    const again = await (await w.page()).loadAll(); check(again); assert.deepEqual(w.reads, { server: 3, device: 3 * i });
    spoil(again);
  }
  assert.deepEqual(w.docs, DOCS());
});

test('one document and many: the caller owns what it gets', async () => {
  const w = world(), s = await w.page();
  for (let i = 0; i < 2; i++) {
    const one = await s.getDoc('games', 'g1'); assert.equal(one.v, 1); assert.deepEqual(one.san, ['e4', 'e5']); spoil(one);
    const t = await s.getDoc('deck', 'cards-t'); assert.equal(t.wt, 7); assert.deepEqual(t.cards.c1.line, [['e2e4', 'e7e5']]); spoil(t);
  }
  assert.equal(await s.getDoc('games', 'none'), null);
  assert.deepEqual(w.docs, DOCS());
});

test('a snapshot that came frozen is copied: what the app gets can be changed', async () => {
  const freeze = x => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  const w = world({ data: d => freeze(clone(d)) });
  const all = await (await w.page()).loadAll(); check(all);
  for (const d of [all.meta, ...all.games, ...all.reviews, ...all.deck]) spoil(d);
});

test('unpackDoc copies what the app holds itself, with and without the text', async () => {
  const s = await world().page();
  for (const doc of [{ id: 'a', deep: { list: [{ n: 1 }] } }, { id: 'b', v: 1, wt: 4, __json: JSON.stringify({ id: 'b', deep: { list: [[{ n: 1 }]] } }) }]) {
    const was = clone(doc), d = s.unpackDoc(doc);
    assert.equal(d.v, 1); assert.equal(d.wt, doc.wt); assert.notEqual(d, doc);
    spoil(d);
    assert.deepEqual(doc, was);
    assert.equal(s.unpackDoc(doc).v, 1);
  }
  assert.equal(s.unpackDoc(null), null); assert.equal(s.unpackDoc(undefined), undefined);
});

test('a long collection is unpacked in slices, and every document arrives once, in order', async () => {
  let t = 0, turns = 0;
  class Channel extends MessageChannel { constructor() { super(); turns++; } }
  const w = world({ perf: { now: () => (t += 10) }, channel: Channel });
  for (let i = 0; i < 100; i++) w.docs.set(`${APP}/games/h${String(i).padStart(3, '0')}`, { ...game, id: 'h' + String(i).padStart(3, '0'), v: 1 });
  const all = await (await w.page()).loadAll();
  assert.deepEqual(all.games.map(g => g.id), ['g1', 'g2', ...Array.from({ length: 100 }, (_, i) => 'h' + String(i).padStart(3, '0'))]);
  assert.ok(turns >= 20, `the page got ${turns} turns`);
});
