// The quick search of the labels (js/review.js QUICK_DEPTH, "a glance") for the tools: the same build and settings as the app's quick engine
// (js/engine.js quickMove): Stockfish 19 lite (the WASM build, run by node), one thread, Hash 16 MB, a cleared hash before every search, a
// fixed depth. So a seed's stored ev.q is what the app would find. Cached in tools/.quick-cache/lite-d<depth>.jsonl (fen -> move).
// Used by tools/quick_labels.mjs, tools/reclassify_seeds.mjs and tools/repair_pv.mjs: every tool that stamps labels (lab, labv) fills ev.q first.
import { readFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { uci } from './sfnode.mjs';
import { labelGame, quickPlies, QUICK_DEPTH } from '../js/review.js';
import { fensOf } from '../js/core.js';

const DIR = new URL('./.quick-cache/', import.meta.url), CACHE = new URL(`lite-d${QUICK_DEPTH}.jsonl`, DIR);
// -> { move(fen) -> uci, quit(), made: searches made now, cached: the cache's size }
export async function quickEngine() {
  mkdirSync(DIR, { recursive: true });
  const cache = new Map();
  if (existsSync(CACHE)) for (const l of readFileSync(CACHE, 'utf8').split('\n')) { if (!l.trim()) continue; try { const x = JSON.parse(l); cache.set(x.fen, x.m); } catch (e) { /* a cut line */ } }
  let eng = null;
  const qe = {
    made: 0, get cached() { return cache.size; },
    async move(fen) {
      if (cache.has(fen)) return cache.get(fen);
      if (!eng) eng = await uci('lite', { hash: 16, threads: 1 });
      const r = await eng.go(fen, 0, 1, { fresh: true, depth: QUICK_DEPTH });
      cache.set(fen, r.bestmove); appendFileSync(CACHE, JSON.stringify({ fen, m: r.bestmove }) + '\n'); qe.made++;
      return r.bestmove;
    },
    quit() { if (eng) eng.quit(); eng = null; },
  };
  return qe;
}
// Fills g.ev[i].q for every move whose Brilliant or Great waits on it (two rounds: a quick result can make a new candidate). `redo`: every
// stored q is searched again first. -> how many positions got one.
export async function fillQuick(g, qe, { redo = false } = {}) {
  if (!g.ev || !g.ev.length) return 0;
  if (redo) for (const e of g.ev) if (e && e.q) delete e.q;
  const fens = fensOf(g); let n = 0;
  for (let round = 0; round < 2; round++) {
    const ps = quickPlies(labelGame(g)); if (!ps.length) break;
    for (const p of ps) { g.ev[p].q = await qe.move(fens[p]); n++; }
  }
  return n;
}
