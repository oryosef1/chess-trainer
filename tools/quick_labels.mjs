// The strict Brilliant and Great (js/review.js, LABV 3, 2026-12-20) on our stored games: the quick search (tools/quicklib.mjs: the app's own
// quick engine, Stockfish 19 lite, one thread, a cleared hash, depth QUICK_DEPTH) for every move whose label waits on it, then the counts
// before (the stored labels) and after, and every Brilliant left.
//   node tools/quick_labels.mjs                  searches what is missing (cached in tools/.quick-cache/, resumable) and reports
//   node tools/quick_labels.mjs --redo           searches every stored ev.q again first (after a change of the quick engine or its settings)
//   node tools/quick_labels.mjs --apply          also writes ev.q into data/games-seed*.json and stamps their labels again (lab, labv, labm) and skill facts (skf)
// CT_BACKUP=backup.json: its games are counted too (never written). --greats lists every Great as well.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { labelGame, labelCounts, sacrifice, LABV, QUICK_DEPTH } from '../js/review.js';
import { fensOf, winFor } from '../js/core.js';
import { compactLabels } from '../js/roast.js';
import { quickEngine, fillQuick } from './quicklib.mjs';
import { factsOfGame, SKFV } from '../js/skills.js';

const has = k => process.argv.includes(k);
const SEEDS = ['games-seed.json', 'games-seed-bi-p.json'].map(f => ({ name: f, path: new URL('../data/' + f, import.meta.url), seed: true }));
const files = [...SEEDS];
if (process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP)) files.push({ name: 'backup', path: process.env.CT_BACKUP, seed: false });
const load = f => { const d = JSON.parse(readFileSync(f.path, 'utf8')); return Array.isArray(d) ? d : d.games || []; };

const qe = await quickEngine();
const moveText = (g, p) => `${Math.floor(p / 2) + 1}${p % 2 ? '...' : '.'}${g.san[p]}`;
const tot = { games: 0, before: { brilliant: 0, great: 0 }, after: { brilliant: 0, great: 0 }, waits: 0, beforeV: new Set() }, brill = [], greats = [];
for (const f of files) {
  const text = readFileSync(f.path, 'utf8'), games = load(f);
  for (const g of games) {
    if (!g.ev || g.ev.length !== g.san.length + 1) continue;
    tot.games++;
    if (g.lab) { tot.beforeV.add(g.labv); for (const k of ['brilliant', 'great']) tot.before[k] += g.lab[k] + g.lab.opp[k]; }
    tot.waits += await fillQuick(g, qe, { redo: has('--redo') });
    const L = labelGame(g), c = labelCounts(g, { labels: L });
    for (const k of ['brilliant', 'great']) tot.after[k] += c[k] + c.opp[k];
    const fens = fensOf(g);
    for (const e of L) if (e.label === 'brilliant' || e.label === 'great') {
      const ev = g.ev[e.ply], gap = ev.l[1] ? e.wb - winFor(ev.l[1], e.color) : null, nx = g.ev[e.ply + 1];
      const sac = sacrifice(fens[e.ply], fens[e.ply + 1], nx && nx.l.length ? nx.l[0] : null, [fens[e.ply - 1], fens[e.ply - 2]], g.uci[e.ply]);
      (e.label === 'brilliant' ? brill : greats).push(`${g.url || g.id} ${f.name} ply ${e.ply} ${moveText(g, e.ply)} (${e.color === g.color ? 'his' : 'opp'}): ${e.wb.toFixed(0)}% -> ${e.wa.toFixed(0)}%, second line ${gap == null ? '-' : gap.toFixed(0)} worse, quick search plays ${ev.q}, material down ${sac.deficits.join('/')}, line ${(g.ev[e.ply + 1] && g.ev[e.ply + 1].l[0] ? g.ev[e.ply + 1].l[0].pv.slice(0, 6).join(' ') : '(end)')} | ${fens[e.ply]}`);
    }
    if (has('--apply') && f.seed) { g.lab = c; g.labv = LABV; g.labm = compactLabels(L); g.skf = factsOfGame(g); g.skfv = SKFV; } // (a new ev.q changes the skill facts' signature)
  }
  if (has('--apply') && f.seed) writeFileSync(f.path, '[\n' + games.map(g => JSON.stringify(g)).join(',\n') + '\n]' + (text.endsWith('\n') ? '\n' : ''));
}
qe.quit();
const per = n => (100 * n / tot.games).toFixed(1);
console.log(`${tot.games} games; ${qe.made} quick searches made now (lite, 1 thread, depth ${QUICK_DEPTH}, ${qe.cached} cached)`);
console.log(`before (stored, LABV ${[...tot.beforeV].join('/')}): Brilliant ${tot.before.brilliant} (${per(tot.before.brilliant)} per 100 games), Great ${tot.before.great} (${per(tot.before.great)} per 100)`);
console.log(`after  (LABV ${LABV}): Brilliant ${tot.after.brilliant} (${per(tot.after.brilliant)} per 100 games), Great ${tot.after.great} (${per(tot.after.great)} per 100)`);
console.log(`quick searches filled in: ${tot.waits}`);
console.log(`\nevery Brilliant (${brill.length}):\n` + brill.map(x => '  ' + x).join('\n'));
if (has('--greats')) console.log(`\nevery Great (${greats.length}):\n` + greats.map(x => '  ' + x).join('\n'));
