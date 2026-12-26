// How often the swap count agrees with the stored engine lines (docs/specs/2026-12-16-safe-captures.md, "Verified answer").
// agreement = items that agree / candidates after the skips; below 85% the module is not done.
//   node tools/swap_agree.mjs                     (the seed games)
//   CT_BACKUP=backup.json node tools/swap_agree.mjs      (plus the games of a backup file)
import { readFileSync, existsSync } from 'node:fs';
import { classifyGame } from '../js/core.js';
import { swapPool, swapCandidates, agreement } from '../js/swap.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
for (const [name, file] of [['owner (seed + backup)', '../data/games-seed.json'], ['second profile (seed)', '../data/games-seed-bi-p.json']]) {
  const games = read(file), bk = process.env.CT_BACKUP;
  if (bk && existsSync(bk) && file.includes('games-seed.json')) { const have = new Set(games.map(g => g.id)); games.push(...read(bk).games.filter(g => !have.has(g.id) && g.ev)); }
  const cls = new Map(games.map(g => [g.id, classifyGame(g)])), eventsOf = g => cls.get(g.id).events;
  const C = swapCandidates(games, eventsOf), P = swapPool(games, eventsOf), st = P.stats;
  console.log(`${name}: ${games.length} games; candidates ${C.trouble.length} trouble + ${C.fine.length} fine; items ${P.trouble.length} trouble + ${P.fine.length} fine`);
  console.log(`  agree ${st.ok}, differ ${st.fail}, grey ${st.grey}, no line ${st.skip}, not valued or no retake ${st.other}: agreement ${(agreement(st) * 100).toFixed(1)}%`);
}
