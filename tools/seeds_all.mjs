// The seeds' analysis and everything made from it, in the one order that leaves nothing stale (data/games-seed.json, data/games-seed-bi-p.json):
//   1. tools/repair_pv.mjs --apply        the short lines extended (js/pv.js); stamps cls, labels and skill facts
//   2. tools/reclassify_seeds.mjs         the classification with the current rules (--thr <cache>: his threats searched again first)
//   3. tools/quick_labels.mjs --apply     the quick search of every Brilliant or Great that waits on it, and the labels again
//   4. tools/reclassify_seeds.mjs --skf   the skill facts (js/skills.js) of the analysis as it now is: every step above can change a line
// Each step also stamps what it changes, so one run of a single tool never leaves stale facts behind (tests/skills.test.mjs checks every seed's skf).
//   node tools/seeds_all.mjs [--thr <thr-cache.json>] [--cache DIR] [--skip repair,quick]
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const skip = new Set((arg('--skip') || '').split(',').filter(Boolean));
const tool = f => fileURLToPath(new URL('./' + f, import.meta.url));
const steps = [
  ['repair', 'repair_pv.mjs', ['--apply', ...(arg('--cache') ? ['--cache', arg('--cache')] : [])]],
  ['reclassify', 'reclassify_seeds.mjs', arg('--thr') ? ['--thr', arg('--thr')] : []],
  ['quick', 'quick_labels.mjs', ['--apply']],
  ['skf', 'reclassify_seeds.mjs', ['--skf']],
];
for (const [id, f, args] of steps) {
  if (skip.has(id)) { console.log(`-- ${id}: skipped`); continue; }
  console.log(`-- ${id}: node tools/${f} ${args.join(' ')}`);
  execFileSync(process.execPath, [tool(f), ...args], { stdio: 'inherit' });
}
