// The perf pass (docs/notes/2026-12-18-perf.md): every shortcut gives the same answers as the long way.
// js/memo.js, js/idle.js, the walk of the trees with shared first moves (js/cards.js walkPiece), the lib/chess.js patch (legal moves once per
// moves() call, playUci), fensOf by UCI, the captures of the attacking pieces only (js/see.js capturesOn), and the move-at-a-time forms of
// classifyGame, labelGame and threatPlies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { memo } from '../js/memo.js';
import { slicer } from '../js/idle.js';
import { walkPiece } from '../js/cards.js';
import { fensOf, classifyGame, classifyGameAsync } from '../js/core.js';
import { labelGame, labelGameAsync } from '../js/review.js';
import { threatPlies, threatPliesAsync } from '../js/threat.js';
import { capturesOn, swapOf } from '../js/see.js';
import { looseOf } from '../js/conv.js';
import { WPIECES } from '../js/white.js';
import { DPIECES } from '../js/dtree.js';
import { DRPIECES, BINI_DRPIECES } from '../js/dragon.js';
import { GPIECES } from '../js/grunfeld.js';
import { PIECES } from '../js/caro.js';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const some = seed.filter((g, i) => i % 9 === 0); // 25 of his games
const pause = () => null; // never waits: the steps run straight through

test('memo: the same answer, a copy per caller, bounded, a throw is not kept', () => {
  let calls = 0; const f = memo((a, b) => { calls++; if (a === 'x') throw new Error('bad'); return { a, b, list: [1, 2] }; }, { max: 2 });
  const r1 = f('p', 'q'); r1.list.push(3);
  assert.deepEqual(f('p', 'q'), { a: 'p', b: 'q', list: [1, 2] });
  assert.equal(calls, 1);
  assert.throws(() => f('x', 'y')); assert.throws(() => f('x', 'y')); assert.equal(calls, 3);
  f('r', 's'); f('t', 'u'); assert.equal(f.cache.size, 2); assert.ok(!f.cache.has('p\u0001q'));
  assert.equal(memo(x => x * 2)(4), 8);
});

test('slicer: free while the slice has time, then one wait, then a new slice', async () => {
  let t = 0, waits = 0; const p = slicer(25, { now: () => t, wait: () => { waits++; return Promise.resolve(); } });
  assert.equal(p(), null); t = 24; assert.equal(p(), null);
  t = 30; const w = p(); assert.ok(w && typeof w.then === 'function'); await w; assert.equal(waits, 1);
  t = 40; assert.equal(p(), null);
});

test('walkPiece: the shared-prefix walk gives the FENs of a replay from move 1, for every piece of every tree', () => {
  let n = 0;
  for (const P of [...WPIECES, ...DPIECES, ...DRPIECES, ...BINI_DRPIECES, ...GPIECES, ...PIECES]) {
    const w = walkPiece(P), c = new Chess(), m = P.moves.split(' ');
    for (let i = 0; i <= m.length; i++) { assert.equal(w.fen[i], c.fen(), `${P.id} ${i}`); assert.equal(w.pos[i], c.fen().split(' ').slice(0, 3).join(' ')); if (i < m.length) c.move(m[i]); n++; }
  }
  assert.ok(n > 7000);
});

// the Move object of the unpatched chess.js, made by hand: SAN from every legal move, the FENs around the move
function moveRef(c, internal) {
  const san = c._moveToSan(internal, c._moves({ legal: true })), before = c.fen(); c._makeMove(internal); const after = c.fen(); c._undoMove();
  return { san, before, after };
}
test('lib/chess.js patch: verbose moves, move() and playUci give what the library gave', () => {
  let n = 0;
  for (const g of some) for (const fen of fensOf(g).filter((f, i) => i % 3 === 0)) {
    const c = new Chess(fen), all = c.moves({ verbose: true }), sans = c.moves(), internal = c._moves({ legal: true });
    assert.deepEqual(all.map(m => m.san), sans);
    all.forEach((m, i) => { const r = moveRef(c, internal[i]); assert.equal(m.san, r.san); assert.equal(m.before, r.before); assert.equal(m.after, r.after); n++; });
    for (const sq of new Set(all.map(m => m.from))) assert.deepEqual(JSON.stringify(c.moves({ square: sq, verbose: true })), JSON.stringify(all.filter(m => m.from === sq)));
    for (const m of all.slice(0, 6)) {
      const a = new Chess(fen), b = new Chess(fen), d = new Chess(fen);
      assert.deepEqual(JSON.stringify(a.move({ from: m.from, to: m.to, promotion: m.promotion || 'q' })), JSON.stringify(m));
      assert.deepEqual(JSON.stringify(d.move(m.san)), JSON.stringify(m));
      assert.equal(b.playUci(m.from + m.to + (m.promotion || '')), true);
      assert.equal(b.fen(), a.fen()); assert.equal(b.hash(), a.hash()); assert.equal(b.isThreefoldRepetition(), a.isThreefoldRepetition());
      const p = new Chess(fen); p.playSan(m.san); assert.equal(p.fen(), a.fen()); assert.equal(p.hash(), a.hash()); assert.equal(p.history().length, 1);
    }
  }
  assert.ok(n > 1000);
  for (const bad of ['e5', 'Nd4', 'O-O', 'x', '']) assert.throws(() => new Chess().playSan(bad), Error, bad);
  for (const loose of ['Ng1f3', 'Pe2e4', 'e2e4', 'Nf3!?']) { const a = new Chess(), b = new Chess(); a.move(loose); b.playSan(loose); assert.equal(b.fen(), a.fen(), loose); }
  assert.equal(new Chess().playUci('e2e5'), false); assert.equal(new Chess().playUci('e7e8'), false);
});

test('lib/chess.js patch: the yes/no attack test answers as the list of attackers does, on every square', () => {
  const files = 'abcdefgh';
  let yes = 0;
  for (const g of some) for (const fen of fensOf(g).filter((f, i) => i % 2 === 0)) {
    const c = new Chess(fen);
    for (const by of ['w', 'b']) for (let i = 0; i < 64; i++) {
      const sq = files[i % 8] + (1 + ((i / 8) | 0)), a = c.isAttacked(sq, by);
      assert.equal(a, c.attackers(sq, by).length > 0, `${fen} ${sq} ${by}`); if (a) yes++;
    }
  }
  assert.ok(yes > 10000);
});

test('fensOf by UCI gives the FENs of a SAN replay (his seed games and the backup-like ones)', () => {
  for (const g0 of seed) {
    const g = { ...g0 }, c = new Chess(g.startFen || undefined), ref = [c.fen()];
    for (const s of g.san) { c.move(s); ref.push(c.fen()); }
    assert.deepEqual(fensOf(g), ref, g.id);
  }
});

test('capturesOn: the captures of the attacking pieces are every legal capture on the square, in the same order', () => {
  for (const g of some) for (const fen of fensOf(g)) {
    const c = new Chess(fen), all = c.moves({ verbose: true });
    for (const sq of new Set(all.filter(m => m.captured).map(m => m.to))) assert.deepEqual(JSON.stringify(capturesOn(c, sq)), JSON.stringify(all.filter(m => m.to === sq && m.captured)));
  }
});

test('swapOf and looseOf: kept answers are the computed ones, and a caller cannot change them', () => {
  const cases = [];
  for (const g of some) fensOf(g).forEach((fen, i) => { if (g.uci[i] && g.san[i].includes('x')) cases.push([fen, g.uci[i], g.uci[i - 1]]); });
  assert.ok(cases.length > 100);
  const first = cases.map(([f, u, o]) => [JSON.stringify(swapOf(f, u)), JSON.stringify(looseOf(f, o || u))]);
  const s = swapOf(cases[0][0], cases[0][1]); if (s) s.net = 99;
  swapOf.clear(); looseOf.clear();
  cases.forEach(([f, u, o], i) => { assert.equal(JSON.stringify(swapOf(f, u)), first[i][0]); assert.equal(JSON.stringify(looseOf(f, o || u)), first[i][1]); });
});

test('classifyGameAsync, labelGameAsync, threatPliesAsync: the answers of the plain forms', async () => {
  let waits = 0; const p = () => (++waits % 7 ? null : Promise.resolve());
  for (const g of some) {
    assert.deepEqual(await classifyGameAsync(g, p), classifyGame(g), g.id);
    assert.deepEqual(await labelGameAsync(g, {}, p), labelGame(g), g.id);
    const ev = classifyGame(g).events;
    assert.deepEqual(await threatPliesAsync(g, ev, pause), threatPlies(g, ev), g.id);
  }
  assert.ok(waits > 100);
});

test('puzzles: the background load (a row per line, in slices) gives the set of a plain parse', async () => {
  const text = readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8');
  const keep = globalThis.fetch; globalThis.fetch = async () => ({ body: null, text: async () => text });
  try {
    const PZ = await import('../js/puzzles.js?bg');
    const got = await PZ.load(null, { background: true });
    const ref = JSON.parse(text).map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
    assert.equal(got.length, ref.length); assert.deepEqual(got, ref);
    const byT = {}; for (const p of ref) for (const t of p.themes) (byT[t] ||= []).push(p.id);
    for (const [t, ids] of Object.entries(byT)) assert.deepEqual(PZ.themeList(t).map(p => p.id), ids, t);
  } finally { globalThis.fetch = keep; }
});

test('index.html preloads every module of js/app.js\'s import graph, and nothing else (the Hebrew dictionary loads only in Hebrew)', () => {
  const root = new URL('../', import.meta.url), seen = new Set(), ext = new Set();
  const visit = rel => {
    if (seen.has(rel)) return; seen.add(rel);
    const src = readFileSync(new URL(rel, root), 'utf8');
    for (const m of src.matchAll(/^\s*import\s[^'"]*?['"]([^'"]+)['"]/gm)) {
      if (/^https?:/.test(m[1])) { ext.add(m[1]); continue; }
      visit(new URL(m[1], new URL(rel, root)).href.slice(root.href.length));
    }
  };
  visit('js/app.js');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  // (the app's own modules are preloaded under this release's address, ?v=, as the import map says it: tests/shell.test.mjs)
  const V = /const V = '([^']+)'/.exec(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'))[1];
  const pre = [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map(m => (/^https?:/.test(m[1]) ? m[1] : (assert.ok(m[1].endsWith('?v=' + V), m[1]), m[1].slice(0, -('?v=' + V).length))));
  assert.deepEqual(new Set(pre), new Set([...seen, ...ext]));
  assert.equal(pre.length, seen.size + ext.size);
  assert.ok(![...seen].some(f => /i18n-he/.test(f)));
});

test('derived cache (js/dcache.js): positions are taken only for the same moves; kept memo answers come back as they were', async () => {
  const { memoDump, memoFill } = await import('../js/memo.js');
  const { movesSig, hash } = await import('../js/dcache.js');
  const { setFensFrom } = await import('../js/core.js');
  const g0 = some[3], fens = fensOf({ ...g0 });
  const kept = new Map([[g0.id, { sig: movesSig(g0), fens }]]);
  setFensFrom(g => { const e = kept.get(g.id); return e && e.sig === movesSig(g) ? e.fens : null; });
  try {
    const same = { ...g0 }; assert.equal(fensOf(same), fens);
    const other = { ...g0, uci: g0.uci.slice(0, -1), san: g0.san.slice(0, -1) }; const f2 = fensOf(other);
    assert.notEqual(f2, fens); assert.equal(f2.length, g0.san.length);
  } finally { setFensFrom(null); }
  assert.notEqual(hash('abc'), hash('abd'));
  const cases = []; for (const g of some.slice(0, 8)) fensOf(g).forEach((fen, i) => { if (g.san[i] && g.san[i].includes('x')) cases.push([fen, g.uci[i]]); });
  const before = cases.map(([f, u]) => JSON.stringify(swapOf(f, u)));
  const dump = structuredClone(memoDump());
  assert.ok(dump.swapOf.length >= cases.length && 'threatOf' in dump && 'replyLabel' in dump);
  swapOf.clear(); assert.equal(swapOf.cache.size, 0);
  memoFill(dump); assert.equal(swapOf.cache.size, dump.swapOf.length);
  assert.deepEqual(cases.map(([f, u]) => JSON.stringify(swapOf(f, u))), before);
});

test('bookWalk with the game\'s known positions walks as with its moves played again', async () => {
  const { bookWalk } = await import('../js/spar.js');
  const trees = [{ key: 'w', side: 'w', P: WPIECES }, { key: 'dragon', side: 'b', P: DRPIECES }, { key: 'd', side: 'b', P: DPIECES }, { key: 'gr', side: 'b', P: GPIECES }, { key: 'caro', side: 'b', P: PIECES }];
  let n = 0;
  for (const g of seed) for (const T of trees.filter(t => t.side === g.color)) {
    const a = bookWalk(T, g.san), b = bookWalk(T, g.san, fensOf(g));
    assert.deepEqual(b && { ...b, P: b.P && b.P.id }, a && { ...a, P: a.P && a.P.id }, `${g.id} ${T.key}`); n++;
  }
  assert.ok(n > 200);
});

test('js/version.js V is sw.js V (the derived cache checks the code a page runs by it)', async () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), { V } = await import('../js/version.js');
  assert.equal(V, /const V = '([^']+)'/.exec(sw)[1]);
});

// js/engine.js: which build a start runs (each case a fresh import of the module under its own page state)
async function engineIn({ isolated = false, sw = false, phone = false, mem = 8, store = {}, ua = null, touch = 0, coarse = false }) {
  const m = new Map(Object.entries(store)), keep = { self: globalThis.self, nav: Object.getOwnPropertyDescriptor(globalThis, 'navigator'), ls: globalThis.localStorage };
  globalThis.self = { crossOriginIsolated: isolated };
  const mm = globalThis.matchMedia; globalThis.matchMedia = q => ({ matches: coarse && q === '(pointer: coarse)' });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { maxTouchPoints: touch, userAgent: ua || (phone ? 'Mozilla/5.0 (Linux; Android 14) Mobile' : 'Mozilla/5.0 (Macintosh)'), hardwareConcurrency: 10, deviceMemory: mem, serviceWorker: sw ? { controller: {} } : { controller: null } } });
  globalThis.localStorage = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
  try { const E = await import('../js/engine.js?case=' + Math.random()); return { kind: E.kind(), threads: E.threads(), later: E.fullLater() }; }
  finally { globalThis.matchMedia = mm; globalThis.self = keep.self; if (keep.nav) Object.defineProperty(globalThis, 'navigator', keep.nav); globalThis.localStorage = keep.ls; }
}
test('the 100 MB engine never comes to a phone or a tablet unasked; a computer as before; a choice made in Settings is kept', async () => {
  const on = { isolated: true, sw: true, mem: 8 };
  for (const [name, d] of [
    ['an Android phone with 8 GB', { phone: true }],
    ['an Android tablet', { ua: 'Mozilla/5.0 (Linux; Android 14; SM-X700)', touch: 5, coarse: true }],
    ['an Android tablet asking for the computer pages', { ua: 'Mozilla/5.0 (X11; Linux x86_64)', touch: 5, coarse: true }],
    ['an iPad that calls itself a Mac', { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17.0 Safari/605.1.15', touch: 5, coarse: true }],
    ['an iPad with a trackpad', { ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', touch: 5, coarse: false }],
  ]) assert.equal((await engineIn({ ...on, ...d })).kind, 'lite', name);
  for (const [name, d] of [
    ['a Mac', {}],
    ['a Windows laptop with a touch screen', { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', touch: 10, coarse: false }],
    ['a Linux computer', { ua: 'Mozilla/5.0 (X11; Linux x86_64)' }],
  ]) assert.equal((await engineIn({ ...on, ...d })).kind, 'full', name);
  assert.equal((await engineIn({ ...on, phone: true, store: { engineKind: 'full' } })).kind, 'full', 'he chose Full on his phone');
  assert.equal((await engineIn({ ...on, ua: 'Mozilla/5.0 (Macintosh)', touch: 5, store: { engineKind: 'full' } })).kind, 'full', 'and on an iPad');
});
test('engine build: decided once, never both full builds; lite on phones; the first visit runs lite until the full one can stay', async () => {
  assert.deepEqual(await engineIn({}), { kind: 'lite', threads: 1, later: true }, 'a computer\'s first visit (no service worker): lite, the full engine later');
  assert.deepEqual(await engineIn({ store: { engineKind: 'full' } }), { kind: 'full', threads: 1, later: false }, 'his own choice of Full is honoured');
  assert.deepEqual(await engineIn({ isolated: true, sw: true }), { kind: 'full', threads: 8, later: false }, 'isolated: the threaded full engine');
  assert.deepEqual(await engineIn({ sw: true }), { kind: 'full', threads: 1, later: false }, 'a service worker but no isolation: the one-thread full engine');
  assert.deepEqual(await engineIn({ isolated: true, sw: true, store: { engineFullBuild: 'single' } }), { kind: 'full', threads: 1, later: false }, 'the kept one-thread build stays');
  assert.equal((await engineIn({ sw: true, store: { engineFullBuild: 'mt' } })).kind, 'lite', 'the kept threaded build cannot run here: lite, not a second download');
  assert.equal((await engineIn({ phone: true, mem: 4, isolated: true, sw: true })).kind, 'lite', 'a phone under 6 GB: lite');
  assert.deepEqual(await engineIn({ phone: true, mem: 8, isolated: true, sw: true, store: { engineKind: 'full' } }), { kind: 'full', threads: 6, later: false }, 'a phone where he chose Full: fewer threads than a computer');
});
