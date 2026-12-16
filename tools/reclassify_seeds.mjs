// Re-classifies the two seed files with the current classifyGame and stamps clsv (js/core.js CLSV), and the label counts lab and labv (js/review.js), so loadSeed does not need to.
// docs/specs/2026-12-16-safe-captures.md ("Seeds never re-classified"). Prints the kind counts before and after.
//   node tools/reclassify_seeds.mjs            (rewrites data/games-seed.json and data/games-seed-bi-p.json)
//   node tools/reclassify_seeds.mjs --dry      (prints only)
import { readFileSync, writeFileSync } from 'node:fs';
import { classifyGame, CLSV } from '../js/core.js';
import { labelCounts, LABV } from '../js/review.js';

const dry = process.argv.includes('--dry');
for (const f of ['games-seed.json', 'games-seed-bi-p.json']) {
  const path = new URL('../data/' + f, import.meta.url), text = readFileSync(path, 'utf8'), games = JSON.parse(text);
  const before = {}, after = {}; let changed = 0;
  for (const g of games) {
    for (const e of (g.cls && g.cls.events) || []) before[e.kind] = (before[e.kind] || 0) + 1;
    const c = classifyGame(g);
    for (const e of c.events) after[e.kind] = (after[e.kind] || 0) + 1;
    if (JSON.stringify(c) !== JSON.stringify(g.cls)) changed++;
    g.cls = c; g.clsv = CLSV;
    g.lab = labelCounts(g); g.labv = LABV; // the label counts (js/review.js), so a start does not label every game
  }
  console.log(`${f}: ${games.length} games, ${changed} re-classified, clsv ${CLSV}\n  before ${JSON.stringify(before)}\n  after  ${JSON.stringify(after)}`);
  if (!dry) writeFileSync(path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
}
