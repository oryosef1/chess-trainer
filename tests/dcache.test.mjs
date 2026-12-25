// The derived-data cache's key (js/dcache.js): a release that changes none of the code in CODE keeps what was worked out, a change of any of
// it starts empty, and a page whose code is not the version it says never takes or writes it. Each "page" is a fresh import of dcache.js from
// a copy of its modules with that release's V; fetch and IndexedDB are stand-ins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CODE, SETTLE } from '../js/dcache.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const versionText = v => read('js/version.js').replace(/export const V = '[^']*'/, `export const V = '${v}'`);
// what a server holds for one release: the text of every file of the key, `changed` among them edited
const release = (v, changed = []) => Object.fromEntries([...CODE, 'js/version.js'].map(f => [f, f === 'js/version.js' ? versionText(v) : read(f) + (changed.includes(f) ? '\n// edited\n' : '')]));

// one IndexedDB store, as much of it as dcache.js uses
function fakeIDB() {
  const data = new Map(); let made = false;
  const open = () => {
    const req = {};
    req.result = {
      objectStoreNames: { contains: () => made }, createObjectStore: () => { made = true; }, close() {},
      transaction() {
        const t = { objectStore: () => ({ get: k => ({ result: structuredClone(data.get(k)) }), put: (v, k) => { data.set(k, structuredClone(v)); return {}; } }) };
        setTimeout(() => t.oncomplete(), 0); return t;
      },
    };
    setTimeout(() => { if (!made) req.onupgradeneeded(); req.onsuccess(); }, 0);
    return req;
  };
  return { open, data };
}

const MIN = 60 * 1000, T0 = Date.parse('2030-01-01T12:00:00Z');
// the clock and the page's load time (performance.timeOrigin), in ms
let now = T0, loaded = T0;
const at = t => { now = loaded = t; };
// localStorage, as much of it as dcache.js uses
const fakeStorage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, m }; };
const ranBefore = (v, t = T0 - 60 * MIN) => localStorage.setItem('ct-dc-run', JSON.stringify({ v, at: t }));

const dirs = []; let pages = 0;
// a page running release `v`: cached = what the browser's HTTP cache answers, network = what the server answers now (null: offline)
async function page(v, { cached = release(v), network = cached } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ct-dc-')); dirs.push(dir); mkdirSync(join(dir, 'js'));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  for (const f of ['js/dcache.js', 'js/memo.js']) writeFileSync(join(dir, f), read(f));
  writeFileSync(join(dir, 'js/version.js'), versionText(v));
  const dc = await import(pathToFileURL(join(dir, 'js/dcache.js')).href + '?page=' + ++pages);
  const net = { files: network }, asked = [];
  globalThis.fetch = async (url, { cache }) => {
    asked.push([url, cache]);
    const from = cache === 'no-cache' ? net.files : cached, file = url.split('?')[0]; // (a query is the same file on the server)
    if (!from) throw new TypeError('offline');
    return { ok: file in from, status: file in from ? 200 : 404, text: async () => from[file] };
  };
  return { ...dc, net, asked };
}
const games = [{ id: 'g1', san: ['e4'], uci: ['e2e4'], _fens: ['start', 'after'] }];
const taken = async p => { const d = await p.dcLoad(); return d ? d.fens.get('g1').fens : null; };

// stand-ins for the globals dcache.js reads; a test's clock starts at T0
async function withStore(run) {
  const names = ['indexedDB', 'fetch', 'localStorage', 'navigator', 'caches'], keep = names.map(n => [n, Object.getOwnPropertyDescriptor(globalThis, n)]);
  const set = (n, value) => Object.defineProperty(globalThis, n, { value, configurable: true, writable: true });
  const idb = fakeIDB(), realNow = Date.now;
  set('indexedDB', idb); set('localStorage', fakeStorage()); set('navigator', {}); set('caches', undefined);
  Date.now = () => now; Object.defineProperty(performance, 'timeOrigin', { get: () => loaded, configurable: true }); at(T0);
  try { await run(idb.data); }
  finally {
    for (const [n, d] of keep) if (d) Object.defineProperty(globalThis, n, d); else delete globalThis[n];
    Date.now = realNow; delete performance.timeOrigin;
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  }
}
// a page of release `v` on a device that first ran it an hour ago saves
const saved = async (v, opts) => { ranBefore(v); return (await page(v, opts)).dcSave(games); };

test('a version bump alone keeps what was kept', () => withStore(async () => {
  assert.equal(await saved('ct-v62'), true);
  assert.deepEqual(await taken(await page('ct-v62')), ['start', 'after']);
  assert.deepEqual(await taken(await page('ct-v63')), ['start', 'after']);
}));

test('a change of any module of CODE starts it empty', () => withStore(async () => {
  assert.equal(await saved('ct-v62'), true);
  for (const f of CODE) assert.equal(await taken(await page('ct-v63', { cached: release('ct-v63', [f]) })), null, f);
}));

test('a page running another version than the cache\'s js/version.js takes nothing and writes nothing', () => withStore(async data => {
  assert.equal(await saved('ct-v62'), true);
  const before = data.get('snap');
  const old = await page('ct-v62', { cached: release('ct-v63') }); // (the same code but for V: still refused, the texts may not be this page's)
  assert.equal(await taken(old), null);
  assert.equal(await old.dcSave([]), false);
  assert.deepEqual(data.get('snap'), before);
}));

test('nothing is saved once a newer release is out, though the cache\'s js/version.js is still this page\'s', () => withStore(async data => {
  ranBefore('ct-v62');
  const old = await page('ct-v62', { network: release('ct-v63') });
  assert.equal(await old.dcSave(games), false);
  assert.equal(data.size, 0);
}));

test('the network is asked for the version once, at the first save; not by a load; a failed request is asked again', () => withStore(async () => {
  ranBefore('ct-v62');
  const p = await page('ct-v62');
  await p.dcLoad();
  assert.equal(p.asked.filter(a => a[1] === 'no-cache').length, 0);
  p.net.files = null;
  assert.equal(await p.dcSave(games), false);
  p.net.files = release('ct-v62');
  assert.equal(await p.dcSave(games), true);
  assert.equal(await p.dcSave(games), true);
  // (with a query: the service worker answers the bare name from the version's own cache, sw.js appFile)
  assert.deepEqual(p.asked.filter(a => a[1] === 'no-cache'), [['js/version.js?latest', 'no-cache'], ['js/version.js?latest', 'no-cache']]);
}));

test('an older page never takes what a newer version saved', () => withStore(async () => {
  assert.equal(await saved('ct-v100'), true);
  assert.equal(await taken(await page('ct-v99')), null);
  assert.deepEqual(await taken(await page('ct-v101')), ['start', 'after']);
}));

test('the first run of a version saves nothing; a page loaded 15 minutes later does', () => withStore(async data => {
  const first = await page('ct-v62');
  await first.dcLoad();
  assert.equal(await first.dcSave(games), false);
  now = T0 + 60 * MIN; // the same page, still open an hour later: its modules are as old as before
  assert.equal(await first.dcSave(games), false);
  at(T0 + SETTLE - MIN);
  assert.equal(await (await page('ct-v62')).dcSave(games), false);
  assert.equal(data.size, 0);
  at(T0 + SETTLE);
  assert.equal(await (await page('ct-v62')).dcSave(games), true);
}));

test('a new version waits again, and still takes what was kept at once', () => withStore(async () => {
  assert.equal(await saved('ct-v62'), true);
  const next = await page('ct-v63');
  assert.deepEqual(await taken(next), ['start', 'after']);
  assert.equal(await next.dcSave(games), false);
  at(T0 + SETTLE);
  assert.equal(await (await page('ct-v63')).dcSave(games), true);
}));

test('a clock set back starts the wait again, and does not hold it for longer', () => withStore(async () => {
  ranBefore('ct-v62', T0);
  at(T0 - 24 * 60 * MIN);
  assert.equal(await (await page('ct-v62')).dcSave(games), false);
  at(T0 - 24 * 60 * MIN + SETTLE);
  assert.equal(await (await page('ct-v62')).dcSave(games), true);
}));

test('without localStorage nothing is saved, and what was kept is still taken', () => withStore(async () => {
  assert.equal(await saved('ct-v62'), true);
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const p = await page('ct-v62');
  assert.deepEqual(await taken(p), ['start', 'after']);
  assert.equal(await p.dcSave(games), false);
}));

test('a page served by another release\'s service worker saves nothing', () => withStore(async () => {
  globalThis.navigator = { serviceWorker: { controller: {} } };
  const under = async keys => { globalThis.caches = { keys: async () => keys }; return saved('ct-v62'); };
  assert.equal(await under(['ct-v61', 'fonts-ct']), false); // the older worker, the new one not yet there
  assert.equal(await under(['ct-v61', 'ct-v62']), false); // the older worker, the new one installing
  assert.equal(await under(['ct-v62', 'fonts-ct', 'firebase-ct', 'ct-derived']), true);
}));

// CODE is complete: a module that keeps answers across starts is in it, and so is all it imports, but for what no kept function calls.
const importsOf = f => [...read(f).matchAll(/^\s*(?:import|export)\b[^'";]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)].map(m => posix.join(posix.dirname(f), m[1] || m[2]));
const APART = { 'js/dcache.js': ['js/version.js'], 'js/bc.js': ['js/explain.js', 'js/bctext.js'], 'js/conv.js': ['js/punwin.js'] };

test('CODE names every module of a kept function and what those import', () => {
  // (a kept memo: `memo(..., { id: '...' ... })` on one line, or closed by `}, { id: '...' });`)
  const keeping = readdirSync(new URL('../js/', import.meta.url)).filter(f => f.endsWith('.js')).map(f => 'js/' + f).filter(f => /(\bmemo\(.*|^\}, )\{ id: '\w+'/m.test(read(f)));
  assert.ok(keeping.length >= 4, keeping.join(' ')); // (bc, conv, core, see; js/swap.js keeps nothing since its attack test reads the board itself)
  for (const f of [...keeping, 'js/core.js', 'lib/chess.js', 'js/memo.js']) assert.ok(CODE.includes(f), f);
  for (const f of CODE) for (const i of importsOf(f)) assert.ok(CODE.includes(i) || (APART[f] || []).includes(i), `${f} imports ${i}: add it to CODE of js/dcache.js (or to APART here when no kept function calls it)`);
  // bc.js imports the coach's words for its other functions: its two kept answers use none of those names
  const bc = read('js/bc.js');
  const kept = [...bc.matchAll(/^(?:export )?const \w+ = memo\([\s\S]*?\{ id: '\w+' \}\);/gm)].map(m => m[0]);
  assert.equal(kept.length, 2);
  const names = [...bc.matchAll(/^import \{([^}]*)\} from '\.\/(?:explain|bctext)\.js';/gm)].flatMap(m => m[1].split(',').map(s => s.trim()));
  assert.ok(names.length >= 4);
  for (const k of kept) for (const n of names) assert.doesNotMatch(k, new RegExp(`\\b${n}\\b`), n);
});
