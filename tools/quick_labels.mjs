// The strict Brilliant and Great (js/review.js, LABV 2, 2026-12-18) on our stored games: the quick search (QUICK_DEPTH, a fresh hash, native
// Stockfish) for every move whose label waits on it, then the counts before (the stored labels, LABV 1) and after, and every Brilliant left.
//   node tools/quick_labels.mjs                  searches what is missing (cached in tools/.quick-cache/q.jsonl, resumable) and reports
//   node tools/quick_labels.mjs --apply          also writes ev[i].q into data/games-seed*.json and stamps their labels again (lab, labv, labm)
// CT_BACKUP=backup.json: its games are counted too (never written). CT_STOCKFISH=path.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { labelGame, labelCounts, quickPlies, sacrifice, QUICK_DEPTH, LABV } from '../js/review.js';
import { fensOf, winFor } from '../js/core.js';
import { compactLabels } from '../js/roast.js';
import { uci } from './sfnode.mjs';

const has = k => process.argv.includes(k);
const DIR = new URL('./.quick-cache/', import.meta.url), CACHE = new URL('q.jsonl', DIR);
mkdirSync(DIR, { recursive: true });
const cache = new Map();
if (existsSync(CACHE)) for (const l of readFileSync(CACHE, 'utf8').split('\n')) { if (!l.trim()) continue; try { const x = JSON.parse(l); if (x.d === QUICK_DEPTH) cache.set(x.fen, x.m); } catch (e) { /* a cut line */ } }

const SEEDS = ['games-seed.json', 'games-seed-bi-p.json'].map(f => ({ name: f, path: new URL('../data/' + f, import.meta.url), seed: true }));
const files = [...SEEDS];
if (process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP)) files.push({ name: 'backup', path: process.env.CT_BACKUP, seed: false });
const load = f => { const d = JSON.parse(readFileSync(f.path, 'utf8')); return Array.isArray(d) ? d : d.games || []; };

let eng = null, made = 0;
async function quick(fen) {
  if (cache.has(fen)) return cache.get(fen);
  if (!eng) eng = await uci('native', { hash: 16 });
  const r = await eng.go(fen, 0, 1, { fresh: true, depth: QUICK_DEPTH });
  cache.set(fen, r.bestmove); appendFileSync(CACHE, JSON.stringify({ fen, d: QUICK_DEPTH, m: r.bestmove }) + '\n'); made++;
  return r.bestmove;
}
const moveText = (g, p) => `${Math.floor(p / 2) + 1}${p % 2 ? '...' : '.'}${g.san[p]}`;
const tot = { games: 0, before: { brilliant: 0, great: 0 }, after: { brilliant: 0, great: 0 }, waits: 0, notHard: 0 }, brill = [], greats = [];
for (const f of files) {
  const text = readFileSync(f.path, 'utf8'), games = load(f);
  for (const g of games) {
    if (!g.ev || g.ev.length !== g.san.length + 1) continue;
    tot.games++;
    if (g.labv === 1 && g.lab) for (const k of ['brilliant', 'great']) tot.before[k] += g.lab[k] + g.lab.opp[k];
    // the quick search for every move that waits on it, then the labels again (a deeper re-check may make a new candidate: once more)
    for (let round = 0; round < 2; round++) {
      const ps = quickPlies(labelGame(g)); if (!ps.length) break;
      const fens = fensOf(g);
      for (const p of ps) { tot.waits += round === 0 ? 1 : 0; g.ev[p].q = await quick(fens[p]); if (g.ev[p].q === g.uci[p]) tot.notHard++; }
    }
    const L = labelGame(g), c = labelCounts(g, { labels: L });
    for (const k of ['brilliant', 'great']) tot.after[k] += c[k] + c.opp[k];
    const fens = fensOf(g);
    for (const e of L) if (e.label === 'brilliant' || e.label === 'great') {
      const ev = g.ev[e.ply], gap = ev.l[1] ? e.wb - winFor(ev.l[1], e.color) : null, nx = g.ev[e.ply + 1];
      const sac = sacrifice(fens[e.ply], fens[e.ply + 1], nx && nx.l.length ? nx.l[0] : null, [fens[e.ply - 1], fens[e.ply - 2]]);
      (e.label === 'brilliant' ? brill : greats).push(`${g.url || g.id} ${f.name} ply ${e.ply} ${moveText(g, e.ply)} (${e.color === g.color ? 'his' : 'opp'}): ${e.wb.toFixed(0)}% -> ${e.wa.toFixed(0)}%, second line ${gap == null ? '-' : gap.toFixed(0)} worse, quick search plays ${ev.q}, material down ${sac.deficits.join('/')}, line ${(g.ev[e.ply + 1] && g.ev[e.ply + 1].l[0] ? g.ev[e.ply + 1].l[0].pv.slice(0, 6).join(' ') : '(end)')} | ${fens[e.ply]}`);
    }
    if (has('--apply') && f.seed) { g.lab = c; g.labv = LABV; g.labm = compactLabels(L); }
  }
  if (has('--apply') && f.seed) writeFileSync(f.path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
}
if (eng) eng.quit();
const per = n => (100 * n / tot.games).toFixed(1);
console.log(`${tot.games} games; ${made} quick searches made now (depth ${QUICK_DEPTH}, ${cache.size} cached)`);
console.log(`before (LABV 1): Brilliant ${tot.before.brilliant} (${per(tot.before.brilliant)} per 100 games), Great ${tot.before.great} (${per(tot.before.great)} per 100)`);
console.log(`after  (LABV ${LABV}): Brilliant ${tot.after.brilliant} (${per(tot.after.brilliant)} per 100 games), Great ${tot.after.great} (${per(tot.after.great)} per 100)`);
console.log(`moves that waited on the quick search: ${tot.waits}; the quick search found ${tot.notHard} of them (so not hard: Best)`);
console.log(`\nevery Brilliant (${brill.length}):\n` + brill.map(x => '  ' + x).join('\n'));
if (has('--greats')) console.log(`\nevery Great (${greats.length}):\n` + greats.map(x => '  ' + x).join('\n'));
