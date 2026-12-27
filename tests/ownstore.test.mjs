// js/store.js and a player's own opening changes (js/own.js): written as one JSON text (a field of each entry would get index entries of its own,
// 40,000 at most in one document), read in either form, merged with whatever form the server holds, restored from a backup of either form, and a
// refused write stays said. store.js itself runs here, with a stand-in for js/fb.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'ownstore-'));
const code = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8')
  .replace("import * as fb from './fb.js';", 'const fb = globalThis.__fb;')
  .replace(/from '\.\/([^']+)'/g, (m, f) => `from '${new URL('../js/' + f, import.meta.url)}'`);
writeFileSync(join(dir, 'store.mjs'), code);
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));

const server = new Map(), refused = new Set(); // path -> the document as written
const clone = x => structuredClone(x);
const ref = path => ({
  path,
  get: async () => ({ exists: server.has(path), data: () => clone(server.get(path)), metadata: {} }),
  set: async b => { server.set(path, clone(b)); },
  delete: async () => { server.delete(path); },
  async transact(decide) {
    if (refused.has(path)) throw Object.assign(new Error('refused'), { code: 'resource-exhausted' });
    const data = server.has(path) ? clone(server.get(path)) : null, body = decide(data);
    if (body) server.set(path, clone(body));
    return { data, wrote: !!body };
  },
  collection: c => ({ doc: id => ref(`${path}/${c}/${id}`) }),
});
globalThis.__fb = {
  currentUser: async () => ({ uid: 'u1' }), db: { doc: ref },
  bulkSet: async (path, pairs) => { for (const [id, body] of pairs) server.set(`${path}/${id}`, clone(body)); },
};
const DOC = 'users/u1/data/app/deck/own-white';
const tick = () => new Promise(r => setTimeout(r, 20));
const line = (at, m) => ({ m, src: 'pgn', at, i: at, imp: at, n: 'Main line', g: 'Chapter' });
const own = (...lines) => ({ id: 'own-white', kind: 'own', v: 1, last: lines.length, lines: Object.fromEntries(lines.map(([h, l]) => [h, l])), ans: {} });
let n = 0;
async function start() {
  server.clear(); refused.clear();
  const S = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  S.importBackupMemory({}); await S.open();
  return S;
}
const hashes = S => Object.keys(S.unpackDoc(clone(server.get(DOC))).lines).sort();

test('written as one text, with its id and kind beside it, and read back the same', async () => {
  const S = await start(), doc = own(['a', line(1, 'e4 e5')], ['b', line(2, 'e4 c5')]);
  await S.put('deck', 'own-white', doc); await tick();
  const kept = server.get(DOC);
  assert.deepEqual(Object.keys(kept).sort(), ['__json', 'id', 'kind', 'v']);
  assert.equal(kept.kind, 'own');
  const { wt, ...back } = S.unpackDoc(clone(kept));
  assert.deepEqual(back, doc);
  assert.ok(wt > 0);
});

test('two devices: what the server holds is kept, whichever form it is in', async () => {
  for (const form of ['fields', 'text']) {
    const S = await start(), theirs = own(['other', line(5, 'd4 d5')]);
    server.set(DOC, form === 'text' ? S.packDoc(theirs) : theirs);
    let said = null; S.onOwnMerged((id, doc) => { said = [id, Object.keys(doc.lines).sort()]; });
    await S.put('deck', 'own-white', own(['mine', line(6, 'e4 e5')])); await tick();
    assert.deepEqual(hashes(S), ['mine', 'other'], form);
    assert.ok(server.get(DOC).__json, form);
    assert.deepEqual(said, ['own-white', ['mine', 'other']], form);
  }
});

test('a backup of either form restores onto a server of either form, merged', async () => {
  for (const [there, inFile] of [['fields', 'fields'], ['text', 'fields'], ['fields', 'text'], ['text', 'text']]) {
    const S = await start(), theirs = own(['server', line(5, 'd4 d5')]), file = own(['file', line(4, 'e4 e5')]);
    server.set(DOC, there === 'text' ? S.packDoc(theirs) : theirs);
    await S.importBackup({ meta: { v: 1 }, deck: { 'own-white': inFile === 'text' ? S.packDoc(file) : file } }); await tick();
    assert.deepEqual(hashes(S), ['file', 'server'], `${there} / ${inFile}`);
    assert.deepEqual(Object.keys(server.get(DOC)).sort(), ['__json', 'id', 'kind', 'v'], `${there} / ${inFile}`);
  }
});

test('in memory mode a packed own document in a backup is read, and lines already here stay', async () => {
  const S = await import(pathToFileURL(join(dir, 'store.mjs')).href + '?n=' + ++n);
  S.importBackupMemory({ deck: { 'own-white': own(['here', line(1, 'e4 e5')]) } });
  const got = S.importBackupMemory({ deck: { 'own-white': S.packDoc(own(['file', line(2, 'e4 c5')])) } });
  const d = got.deck.find(x => x.id === 'own-white');
  assert.ok(!d.__json);
  assert.deepEqual(Object.keys(d.lines).sort(), ['file', 'here']);
});

test('a refused write of his lines stays said, also after the stamp that follows it goes through', async () => {
  const S = await start(), seen = [];
  S.onSaveState((count, err) => seen.push([count, err && err.code]));
  S.onDeckSave(() => S.saveMeta({ deckAt: 1 }));
  refused.add(DOC);
  await S.put('deck', 'own-white', own(['a', line(1, 'e4 e5')])); await tick();
  await S.saveMeta({ deckAt: 2 }); await tick(); // (another write goes through afterwards)
  assert.equal(server.get('users/u1/data/app').deckAt, 2);
  assert.deepEqual(seen.at(-1), [1, 'resource-exhausted']);
  assert.ok(!server.has(DOC));
  refused.clear(); S.retryAll(); await tick();
  assert.deepEqual(seen.at(-1), [0, null]);
  assert.deepEqual(hashes(S), ['a']);
});
