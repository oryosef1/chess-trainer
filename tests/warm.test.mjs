// js/warm.js: what is fetched for offline use after the first visit, and that nothing kept is fetched again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { coreFiles, warm, warmSoon } from '../js/warm.js';

const path = f => new URL('../' + f, import.meta.url);
const read = f => readFileSync(path(f), 'utf8');
const SETS = JSON.parse(read('img/sets/sets.json'));
const local = list => list.filter(f => !f.startsWith('https:'));

test('every file it asks for exists, and none is one the worker precaches', () => {
  const shell = new Set([...read('sw.js').match(/const SHELL = \[(.*?)\];/s)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]));
  for (const s of [...SETS, { id: 'classic' }]) for (const pack of ['classic', 'club', 'arcade', 'study']) {
    const list = coreFiles({ set: s.id, board: !!s.board, pack, rating: 2200, lo: 900 });
    assert.equal(new Set(list).size, list.length, 'no file twice');
    assert.deepEqual(local(list).filter(f => !existsSync(path(f))), []);
    assert.deepEqual(list.filter(f => shell.has(f)), []);
  }
});

test('the set on screen, the puzzle sets for the rating, the engine for the device', () => {
  const club = coreFiles({ set: 'club', board: true, pack: 'club' });
  for (const f of ['data/puzzles.json', 'lib/cm-assets/pieces/club.svg', 'lib/cm-assets/pieces/club-classic.svg', 'lib/cm-assets/pieces/standard.svg', 'img/boards/club.webp', 'sounds/club/move.wav',
    'engine/sf19-lite-mt.wasm', 'engine/stockfish-19-lite-single.wasm']) assert.ok(club.includes(f), f);
  assert.ok(!club.some(f => /puzzles-(high|low)|games-seed|explorer|models\/|sf19-full|neon/.test(f)));
  assert.ok(coreFiles({ rating: 2000, lo: 2000 }).includes('data/puzzles-high.json'));
  assert.ok(coreFiles({ rating: 1000, lo: 1000 }).includes('data/puzzles-low.json'));
  assert.ok(!coreFiles({ threads: false }).some(f => f.includes('sf19-lite-mt')));
  assert.ok(coreFiles({ seed: 'data/games-seed.json' }).includes('data/games-seed.json'), 'a profile with shipped games keeps them for offline');
});

test('the extra download stays about 10 MB at most', () => {
  const size = o => local(coreFiles(o)).reduce((n, f) => n + statSync(path(f)).size, 0) / 1e6;
  const most = Math.max(...SETS.flatMap(s => [[1500, 1500], [2200, 2200], [1000, 1000]].map(([rating, lo]) => size({ set: s.id, board: !!s.board, pack: 'club', rating, lo }))));
  assert.ok(most < 11, `${most.toFixed(1)} MB`);
});

test('the sign-in modules are the ones js/fb.js imports', () => {
  const imported = [...read('js/fb.js').matchAll(/from\s*'(https:\/\/www\.gstatic\.com\/[^']+)'/g)].map(m => m[1]);
  const asked = coreFiles().filter(f => f.startsWith('https:'));
  assert.deepEqual([...new Set(imported)].sort(), [...asked].sort());
});

test('a kept file is not fetched again; a failed one does not stop the rest; one at a time', async () => {
  const got = [], kept = new Set(['b']); let open = 0, most = 0;
  const get = async u => { most = Math.max(most, ++open); await null; open--; if (u === 'c') throw new Error('offline'); return { ok: u !== 'd', arrayBuffer: async () => new ArrayBuffer(0) }; };
  const done = await warm(['a', 'b', 'c', 'd', 'e'], { has: async u => kept.has(u), get: u => { got.push(u); return get(u); }, pause: async () => {} });
  assert.deepEqual(got, ['a', 'c', 'd', 'e']);
  assert.deepEqual(done, ['a', 'e']);
  assert.equal(most, 1);
});

test('it waits for the service worker, runs again when a new one takes over, and never with the data saver on', async () => {
  const fake = (controller) => { const on = []; return { on, sw: { controller, addEventListener: (ev, f) => ev === 'controllerchange' && on.push(f) } }; };
  const tick = () => new Promise(r => setTimeout(r, 30));
  const runs = [];
  const a = fake(null);
  warmSoon(() => ['x'], { nav: { serviceWorker: a.sw }, delay: 0, run: async f => { runs.push(f[0]); } });
  await tick(); assert.equal(runs.length, 0);
  a.on[0](); await tick(); assert.equal(runs.length, 1);
  a.on[0](); await tick(); assert.equal(runs.length, 2);
  const b = fake({});
  warmSoon(() => ['y'], { nav: { serviceWorker: b.sw, connection: { saveData: true } }, delay: 0, run: async () => { runs.push('y'); } });
  await tick(); assert.equal(runs.length, 2); assert.equal(b.on.length, 0);
});
