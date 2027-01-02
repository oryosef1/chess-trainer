// The quick search of the labels (js/review.js QUICK_DEPTH, "a glance") for the tools: the same build and settings as the app's quick engine
// (js/engine.js quickMove): Stockfish 19 lite (the WASM build, run by node), one thread, Hash 16 MB, a cleared hash before every search, a
// fixed depth. So a seed's stored ev.q is what the app would find. Cached in tools/.quick-cache/lite-d<depth>.jsonl (fen -> move).
// Used by tools/quick_labels.mjs, tools/reclassify_seeds.mjs and tools/repair_pv.mjs: every tool that stamps labels (lab, labv) fills ev.q first.
import { readFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { uci } from './sfnode.mjs';
import { pickLines } from '../js/pv.js';
import { labelGame, s2Of, QUICK_DEPTH } from '../js/review.js';
import { fensOf } from '../js/core.js';

const DIR = new URL('./.quick-cache/', import.meta.url), CACHE = new URL(`lite-d${QUICK_DEPTH}.jsonl`, DIR);
// The deep second line (js/review.js S2_LO, ev.s2): a Brilliant whose stored second line is in the gray zone has its position searched again, the top 2
// lines, by native Stockfish 19 (the full net) at the seeds' deep-check budget (tools/seedgen.mjs: 2,000,000 nodes). Cached in s2-n<nodes>.jsonl.
export const S2_NODES = 2000000;
const CACHE2 = new URL(`s2-n${S2_NODES}.jsonl`, DIR);
// -> { move(fen) -> uci, quit(), made: searches made now, cached: the cache's size }
export async function quickEngine({ limit } = {}) {
  mkdirSync(DIR, { recursive: true });
  const cache = new Map();
  if (existsSync(CACHE)) for (const l of readFileSync(CACHE, 'utf8').split('\n')) { if (!l.trim()) continue; try { const x = JSON.parse(l); cache.set(x.fen, x.m); } catch (e) { /* a cut line */ } }
  let eng = null;
  const cache2 = new Map();
  if (existsSync(CACHE2)) for (const l of readFileSync(CACHE2, 'utf8').split('\n')) { if (!l.trim()) continue; try { const x = JSON.parse(l); cache2.set(x.fen, x.s2); } catch (e) { /* a cut line */ } }
  let deep = null;
  const qe = {
    made: 0, made2: 0, get cached() { return cache.size; },
    async move(fen) {
      if (cache.has(fen)) return cache.get(fen);
      if (!eng) eng = await uci('lite', { hash: 16, threads: 1, limit });
      const r = await eng.go(fen, 0, 1, { fresh: true, depth: QUICK_DEPTH });
      cache.set(fen, r.bestmove); appendFileSync(CACHE, JSON.stringify({ fen, m: r.bestmove }) + '\n'); qe.made++;
      return r.bestmove;
    },
    // -> ev.s2 for the position: { b: the deep best move, t: its line, l: the second line } (what js/app.js secondLine stores)
    async second(fen) {
      if (cache2.has(fen)) return cache2.get(fen);
      if (!deep) deep = await uci('native', { hash: 128, limit });
      const r = await deep.go(fen, S2_NODES, 2, { fresh: true }), ls = pickLines(r.infos, fen, 2);
      if (ls.length < 2) throw new Error('no second line for ' + fen);
      const s2 = s2Of({ l: ls });
      cache2.set(fen, s2); appendFileSync(CACHE2, JSON.stringify({ fen, s2 }) + '\n'); qe.made2++;
      return s2;
    },
    quit() { if (eng) eng.quit(); eng = null; if (deep) deep.quit(); deep = null; },
  };
  return qe;
}
// Fills g.ev[i].q for every move whose Brilliant or Great waits on it (two rounds: a quick result can make a new candidate). `redo`: every
// stored q is searched again first. -> how many positions got one.
export async function fillQuick(g, qe, { redo = false } = {}) {
  if (!g.ev || !g.ev.length) return 0;
  if (redo) for (const e of g.ev) if (e && e.q) delete e.q;
  const fens = fensOf(g); let n = 0;
  for (let round = 0; round < 3; round++) { // (a deep second line can make a move need the quick search: one round more)
    const ls = labelGame(g).filter(e => e.quick); if (!ls.length) break;
    for (const e of ls) { if (e.quick === 's2') g.ev[e.ply].s2 = await qe.second(fens[e.ply]); else g.ev[e.ply].q = await qe.move(fens[e.ply]); n++; }
  }
  return n;
}
