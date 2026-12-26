// Records tests/fixtures/pv-bound.json: real searches by the app's own lite engine (WASM, in node) with the options of the quick pass,
// on positions of the owner's seed games whose stored first line is 2 plies. Each kept search ends with a bound info line (lowerbound or
// upperbound) whose PV is cut to 1-2 plies: the cause of the short lines (js/pv.js). Deterministic: one thread, node-limited, a new game each time.
//   node tools/make_pv_fixture.mjs            (about a minute)
import { readFileSync, writeFileSync } from 'node:fs';
import { fensOf } from '../js/core.js';
import { readInfo } from '../js/pv.js';
import { uci } from './sfnode.mjs';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const want = { 1: 4, 3: 2 }, got = { 1: [], 3: [] }; // one-line searches (the position after his move) and three-line ones (his own)
const eng = await uci('lite', { hash: 32 });
outer: for (const g of seed) {
  const fens = fensOf(g);
  for (let i = 10; i < g.ev.length; i += 7) {
    const e = g.ev[i]; if (!e || !e.l.length || e.l[0].pv.length !== 2) continue;
    const mpv = fens[i].split(' ')[1] === g.color ? 3 : 1; if (got[mpv].length >= want[mpv]) continue;
    const nodes = mpv === 3 ? 100000 : 60000; // the seed's quick pass (100000 and 60000 nodes)
    const r = await eng.go(fens[i], nodes, mpv, { fresh: true });
    const last = {}; for (const s of r.infos) { const x = readInfo(s); if (x) last[x.k] = x; }
    if (!last[1] || !last[1].bound) continue; // keep the searches whose first line ends on a bound
    got[mpv].push({ game: g.id, ply: i, fen: fens[i], nodes, multipv: mpv, bestmove: r.bestmove, infos: r.infos });
    if (got[1].length >= want[1] && got[3].length >= want[3]) break outer;
  }
}
eng.quit();
const out = [...got[1], ...got[3]];
writeFileSync(new URL('../tests/fixtures/pv-bound.json', import.meta.url), JSON.stringify({ engine: 'stockfish-19-lite-single (WASM, node), Hash 32, 1 thread, ucinewgame before each', positions: out }, null, 0) + '\n');
console.log('kept', out.length, out.map(p => `${p.game}:${p.ply} mpv${p.multipv}`).join(' '));
