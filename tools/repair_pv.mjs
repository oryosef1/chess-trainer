// The seed files' one-time repair (js/pv.js, ANAV 1), offline with native Stockfish: the same repair the app runs on stored games
// (repairGame: every first line that fails the 6-ply rule is extended from where it ends; moves and evaluations stay), one budget for
// both sides. Then the seeds are classified again (cls, clsv, lab, labv, labm, skf, skfv), as tools/reclassify_seeds.mjs does, after the quick search of the
// moves whose Brilliant or Great waits on it (tools/quicklib.mjs).
//   node tools/repair_pv.mjs --shard 0/6              searches the games of shard 0 of 6 (run the 6 in the background); resumable:
//                                                     every search is appended to tools/.pv-cache/<shard>.jsonl and never made twice
//   node tools/repair_pv.mjs --status                 how many short plies are left without a cached search
//   node tools/repair_pv.mjs --apply                  applies the cache to data/games-seed.json and data/games-seed-bi-p.json
//   node tools/repair_pv.mjs --in a.json --out b.json  a backup file (its games): searches what is missing and writes a repaired copy
// Options: --nodes N (default 100000, the seeds' own quick budget), --files a.json,b.json (under data/), --cache DIR (another checkout's
// tools/.pv-cache, so --apply on a merged branch reuses its searches), CT_STOCKFISH=path.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { classifyGame, CLSV } from '../js/core.js';
import { labelCounts, LABV } from '../js/review.js';
import { labelsOf, compactLabels } from '../js/roast.js';
import { pickLines, repairGame, shortPlies, ANAV } from '../js/pv.js';
import { uci } from './sfnode.mjs';
import { quickEngine, fillQuick } from './quicklib.mjs';
import { factsOfGame, SKFV } from '../js/skills.js';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes(k);
const NODES = +arg('--nodes', 100000);
const FILES = (arg('--files') || 'games-seed.json,games-seed-bi-p.json').split(',');
const DIR = arg('--cache') ? new URL('file://' + absDir(arg('--cache')) + '/') : new URL('./.pv-cache/', import.meta.url);
function absDir(p) { return p.startsWith('/') ? p.replace(/\/$/, '') : process.cwd() + '/' + p.replace(/\/$/, ''); }
mkdirSync(DIR, { recursive: true });

// the cache: position at a line's end -> the first line of a one-line search there (White's point of view)
const cache = new Map();
for (const f of readdirSync(DIR)) if (f.endsWith('.jsonl')) for (const l of readFileSync(new URL(f, DIR), 'utf8').split('\n')) {
  if (!l.trim()) continue; try { const x = JSON.parse(l); if (x.n === NODES) cache.set(x.fen, x.line); } catch (e) { /* a line cut by a stop */ }
}
const dataPath = f => new URL('../data/' + f, import.meta.url);
const load = path => { const d = JSON.parse(readFileSync(path, 'utf8')); return Array.isArray(d) ? d : d.games || []; };
const copy = g => JSON.parse(JSON.stringify(g));
const fromCache = async f => (cache.has(f) ? cache.get(f) : null);

async function searchAll(games, out) {
  const eng = await uci('native', { hash: 64 });
  let n = 0;
  const more = async f => {
    if (cache.has(f)) return cache.get(f);
    const r = await eng.go(f, NODES, 1), line = pickLines(r.infos, f, 1)[0] || null;
    cache.set(f, line); appendFileSync(out, JSON.stringify({ fen: f, n: NODES, line }) + '\n'); n++;
    return line;
  };
  for (const g of games) await repairGame(copy(g), { more });
  eng.quit();
  return n;
}
function restamp(g) {
  g.cls = classifyGame(g); g.clsv = CLSV;
  const L = labelsOf(g); g.lab = labelCounts(g, { labels: L }); g.labv = LABV; g.labm = compactLabels(L);
  g.skf = factsOfGame(g); g.skfv = SKFV; // the skill facts (js/skills.js): longer lines change them
}

if (has('--shard')) {
  const [i, n] = arg('--shard').split('/').map(Number);
  const games = FILES.flatMap(f => load(dataPath(f))).filter((g, k) => k % n === i);
  const t0 = Date.now(), made = await searchAll(games, new URL(`s${i}of${n}.jsonl`, DIR));
  console.log(`shard ${i}/${n}: ${games.length} games, ${made} searches in ${Math.round((Date.now() - t0) / 1000)} s`);
} else if (has('--status')) {
  for (const f of FILES) {
    let short = 0, open = 0;
    for (const g of load(dataPath(f))) { const h = copy(g); short += shortPlies(h).length; await repairGame(h, { more: fromCache }); open += shortPlies(h).length; }
    console.log(`${f}: ${short} short plies, ${open} still short with the cache (${cache.size} searches cached, ${NODES} nodes)`);
  }
} else if (has('--apply')) {
  const qe = await quickEngine(); // labels are stamped only after the quick search of the moves that wait on it (tools/quicklib.mjs)
  for (const f of FILES) {
    const path = dataPath(f), text = readFileSync(path, 'utf8'), games = JSON.parse(text);
    let plies = 0, left = 0, kinds0 = {}, kinds1 = {};
    for (const g of games) {
      for (const e of classifyGame(g).events) kinds0[e.kind] = (kinds0[e.kind] || 0) + 1;
      plies += await repairGame(g, { more: fromCache }); left += shortPlies(g).length; g.anav = ANAV; delete g.anavTry; // a seed is never repaired in the app
      await fillQuick(g, qe); restamp(g);
      for (const e of g.cls.events) kinds1[e.kind] = (kinds1[e.kind] || 0) + 1;
    }
    writeFileSync(path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
    console.log(`${f}: ${games.length} games, ${plies} plies repaired, ${left} still short (no line could make them longer)\n  his kinds before ${JSON.stringify(kinds0)}\n  his kinds after  ${JSON.stringify(kinds1)}`);
  }
  qe.quit();
} else if (has('--in')) {
  const src = JSON.parse(readFileSync(arg('--in'), 'utf8')), games = (src.games || src).filter(g => g.ev && g.ev.length);
  const made = await searchAll(games, new URL('in.jsonl', DIR));
  let plies = 0; for (const g of games) { plies += await repairGame(g, { more: fromCache }); }
  writeFileSync(arg('--out'), JSON.stringify(src));
  console.log(`${arg('--in')}: ${games.length} games, ${made} searches, ${plies} plies repaired -> ${arg('--out')}`);
} else console.log('Usage: see the head of tools/repair_pv.mjs');
