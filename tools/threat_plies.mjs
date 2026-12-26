// His threats (docs/specs/2026-12-18-his-threats.md): the positions tools/threat_verify.py searches for the seed games (and, with CT_BACKUP,
// the backup-only games of the private backup), as a JSON list [{ key, fen }] on stdout.
//   node tools/threat_plies.mjs nm > nm.json                 the null-move position of every moment threatPlies lists   (key gameId:ply:n)
//   node tools/threat_plies.mjs r <thr-cache.json> > r.json  the real position of every moment whose searched threat is real and may get
//                                                            step 2 (best line keeps the material, wb 25 or more, not missed/oppJustBlundered)  (key gameId:ply:r)
import { readFileSync } from 'node:fs';
import { classifyGame, fensOf, nullMoveFen } from '../js/core.js';
import { threatPlies, needsReal } from '../js/threat.js';

const [mode, cachePath] = process.argv.slice(2);
if (!['nm', 'r'].includes(mode)) { console.error('usage: node tools/threat_plies.mjs nm | r <cache.json>'); process.exit(2); }
const load = p => JSON.parse(readFileSync(p, 'utf8'));
const games = [];
for (const f of ['games-seed.json', 'games-seed-bi-p.json']) games.push(...load(new URL('../data/' + f, import.meta.url)));
if (process.env.CT_BACKUP) { const have = new Set(games.map(g => g.id)); games.push(...(load(process.env.CT_BACKUP).games || []).filter(g => !have.has(g.id) && g.ev && g.ev.length)); }
const cache = mode === 'r' ? load(cachePath) : null;
const out = [];
for (const g of games) {
  const fens = fensOf(g), events = classifyGame(g).events;
  for (const ply of threatPlies(g, events)) {
    if (mode === 'nm') { const nm = nullMoveFen(fens[ply]); if (nm) out.push({ key: `${g.id}:${ply}:n`, fen: nm }); continue; }
    const lines = cache[`${g.id}:${ply}:n`];
    if (lines && lines.length && needsReal(g, ply, events.find(e => e.ply === ply), lines)) out.push({ key: `${g.id}:${ply}:r`, fen: fens[ply] });
  }
}
process.stdout.write(JSON.stringify(out));
console.error(`${games.length} games, ${out.length} positions (${mode})`);
