// The engine as js/engine.js search({ full }) uses it, for node: one search plus its repairs, and the app's two analysis passes over a game.
// Shared by tools/seedgen.mjs (the seed files) and tools/cloud/ (the scheduled cloud analysis of new games, docs/cloud-analysis.md): both make
// what the app's own analysis makes (js/sync.js analyseQuick, js/app.js deepCheck) with the engines of tools/sfnode.mjs.
import { Chess } from '../lib/chess.js';
import { fensOf, recheckPlies } from '../js/core.js';
import { pickLines, fillLines, exactFirst, ANAV } from '../js/pv.js';

// one search + its repairs: a bound first line searched again (twice at most), short lines extended from where they end by a one-line search
export async function searchFull(eng, fen, nodes, multipv, extNodes) {
  const one = async (f, n, mp) => { const r = await eng.go(f, n, mp); return { b: r.bestmove, l: pickLines(r.infos, f, mp) }; };
  let r = await one(fen, nodes, multipv);
  if (!r.l.length) return r;
  r = await exactFirst(r, () => one(fen, nodes, multipv));
  const more = async f => { const x = await one(f, extNodes, 1); return x.l[0] || null; };
  try { return { ...r, l: await fillLines(fen, r.l, more) }; } catch (e) { return r; }
}
export const clean = e => (e ? { b: e.b, l: e.l.map(({ t, v, pv, dp }) => ({ t, v, pv, ...(e.d ? { dp } : {}) })), ...(e.d ? { d: 1 } : {}) } : e); // the seed keeps depth only on a deep line

// The first pass (js/sync.js analyseQuick): one search per position from where g.ev ends, his positions with 3 lines and his opponent's with 1,
// lines made 6+ plies long. `eng`: a UCI engine of tools/sfnode.mjs (the app's lite build). -> g.ev, complete. stale() -> true stops (-> false).
export async function quickPass(g, eng, { nodes = 100000, stale = null } = {}) {
  const fens = fensOf(g);
  if (!g.ev.length) g.anav = ANAV;
  await eng.go(fens[0], 1, 1, { fresh: true });
  while (g.ev.length < fens.length) {
    if (stale && stale()) return false;
    const i = g.ev.length, c = new Chess(fens[i]);
    g.ev.push(c.isGameOver() ? null : await searchFull(eng, fens[i], nodes, c.turn() === g.color ? 3 : 1, nodes));
  }
  return true;
}
// The deep check (js/app.js deepCheck, the rule js/core.js RECHECK_RULE): the key moments searched deeper, round after round, as a new
// key moment can show after a deeper evaluation (no tablebase: the seeds have none either). `eng`: native Stockfish. -> the plies searched.
export async function deepPass(g, eng, { nodes = 2000000, extNodes = 100000, stale = null } = {}) {
  const fens = fensOf(g); let k = 0;
  await eng.go(fens[0], 1, 1, { fresh: true });
  for (let round = 0; round < 3; round++) {
    const plies = recheckPlies(g); if (!plies.length) break;
    for (const i of plies) {
      if (stale && stale()) return -1;
      const mine = fens[i].split(' ')[1] === g.color;
      const r = await searchFull(eng, fens[i], nodes, mine ? 3 : 1, extNodes);
      if (!r.l.length) throw new Error('empty deep search at ply ' + i);
      g.ev[i] = { ...r, d: 1 }; k++;
    }
  }
  return k;
}
