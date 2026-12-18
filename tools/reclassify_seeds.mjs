// Re-classifies the two seed files with the current classifyGame and stamps clsv (js/core.js CLSV), the label counts lab and labv (js/review.js) and the per-move label codes labm (js/roast.js), so loadSeed does not need to.
// The labels are made after the quick search (tools/quicklib.mjs) has filled ev.q for every move whose Brilliant or Great waits on it.
// docs/specs/2026-12-16-safe-captures.md ("Seeds never re-classified"). Prints the kind counts before and after.
//   node tools/reclassify_seeds.mjs            (rewrites data/games-seed.json and data/games-seed-bi-p.json)
//   node tools/reclassify_seeds.mjs --dry      (prints only)
//   node tools/reclassify_seeds.mjs --skf      (only the skill facts skf and skfv, js/skills.js: no classification or quick search; the seeds' own analysis)
//   node tools/reclassify_seeds.mjs --thr <thr-cache.json>   His threats (docs/specs/2026-12-18-his-threats.md): first writes g.thr = { v, k, p, done } from the
//      searches of tools/threat_verify.py (the plies of threatPlies; nm and, where step 2 may need it, r), then classifies with them (the thr and prep fields)
import { readFileSync, writeFileSync } from 'node:fs';
import { classifyGame, CLSV } from '../js/core.js';
import { threatPlies, thrPool, THR_V } from '../js/threat.js';
import { labelCounts, LABV } from '../js/review.js';
import { labelsOf, compactLabels } from '../js/roast.js';
import { quickEngine, fillQuick } from './quicklib.mjs';
import { factsOfGame, SKFV } from '../js/skills.js';

const dry = process.argv.includes('--dry'), skfOnly = process.argv.includes('--skf');
// The skill facts (docs/specs/2026-12-18-skills.md) of every seed game, made from its stored analysis like js/skillwork.js makes them
if (skfOnly) {
  for (const f of ['games-seed.json', 'games-seed-bi-p.json']) {
    const path = new URL('../data/' + f, import.meta.url), text = readFileSync(path, 'utf8'), games = JSON.parse(text); let ok = 0;
    for (const g of games) { if (!g.ev || !g.ev.length) continue; g.skf = factsOfGame(g); g.skfv = SKFV; if (g.skf.ok) ok++; }
    console.log(`${f}: ${games.length} games, skill facts ${SKFV}, ${ok} pass R`);
    if (!dry) writeFileSync(path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
  }
  process.exit(0);
}
const qe = await quickEngine();
const ti = process.argv.indexOf('--thr'), cache = ti > 0 ? JSON.parse(readFileSync(process.argv[ti + 1], 'utf8')) : null;
for (const f of ['games-seed.json', 'games-seed-bi-p.json']) {
  const path = new URL('../data/' + f, import.meta.url), text = readFileSync(path, 'utf8'), games = JSON.parse(text);
  const before = {}, after = {}; let changed = 0;
  for (const g of games) {
    for (const e of (g.cls && g.cls.events) || []) before[e.kind] = (before[e.kind] || 0) + 1;
    if (cache) { // the searches of every moment threatPlies lists (the plies come from the events, which g.thr does not change)
      delete g.thr; const k = threatPlies(g, classifyGame(g).events), p = {}; let done = 1;
      const six = L => L.map(l => ({ t: l.t, v: l.v, pv: l.pv.slice(0, 6) })); // 6 plies: what the rules, the lines and the demos read (keeps the seed small)
      for (const ply of k) { const nm = cache[`${g.id}:${ply}:n`], r = cache[`${g.id}:${ply}:r`]; if (!Array.isArray(nm)) { done = 0; continue; } p[ply] = Array.isArray(r) ? { nm: six(nm), r: six(r) } : { nm: six(nm) }; }
      g.thr = { v: THR_V, k, p, ...(done ? { done } : {}) };
    }
    const c = classifyGame(g);
    for (const e of c.events) after[e.kind] = (after[e.kind] || 0) + 1;
    if (JSON.stringify(c) !== JSON.stringify(g.cls)) changed++;
    g.cls = c; g.clsv = CLSV;
    await fillQuick(g, qe);
    const L = labelsOf(g);
    g.lab = labelCounts(g, { labels: L }); g.labv = LABV; // the label counts (js/review.js), so a start does not label every game
    g.labm = compactLabels(L); // the label of every move as a code string (js/roast.js): the weekly roast opens without labelling
    g.skf = factsOfGame(g); g.skfv = SKFV; // the skill facts (js/skills.js): the skill card opens without making them
  }
  console.log(`${f}: ${games.length} games, ${changed} re-classified, clsv ${CLSV}\n  before ${JSON.stringify(before)}\n  after  ${JSON.stringify(after)}`);
  if (cache) {
    const ev = games.flatMap(g => g.cls.events), P = thrPool(games, g => g.cls.events);
    const thr = {}; for (const e of ev) if (e.thr) thr[e.thr] = (thr[e.thr] || 0) + 1;
    console.log(`  threats: events ${JSON.stringify(thr)}, missed blunders ${ev.filter(e => e.thr === 'missed' && e.sev === 'blunder').length}, prep ${ev.filter(e => e.prep).length}; items: ${P.threats.length} threat (${P.threats.filter(x => x.step2).length} with step 2, ${P.threats.filter(x => x.src === 'missed').length} missed), ${P.nones.length} no-threat; games complete ${games.filter(g => g.thr && g.thr.done).length}`);
  }
  if (!dry) writeFileSync(path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
}
qe.quit();
