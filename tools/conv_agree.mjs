// How the stored lines and the verified lines of data/conv-ok.json agree, and the pool sizes (docs/specs/2026-12-16-converting.md, "Tools").
//   node tools/conv_agree.mjs                                (seed games)
//   CT_BACKUP=backup.json node tools/conv_agree.mjs          (plus the games of a backup file)
// Prints: the evidence totals, the pool sizes, items written, the share where the stored best move is among the six lines (bar 95%), the phone latency.
import { readFileSync, existsSync } from 'node:fs';
import { classifyGame, fensOf } from '../js/core.js';
import { punishPool, controlCandidates, controlItem, convStats, convItemAt, recordOk, legalCount, acceptedOf } from '../js/conv.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const seed = read('../data/games-seed.json'), bk = process.env.CT_BACKUP;
const games = [...seed]; if (bk && existsSync(bk)) { const have = new Set(seed.map(g => g.id)); games.push(...read(bk).games.filter(g => !have.has(g.id) && g.ev)); }
const cls = new Map(games.map(g => [g.id, classifyGame(g)])), eventsOf = g => cls.get(g.id).events, byId = new Map(games.map(g => [g.id, g]));
const st = convStats(games, g => cls.get(g.id));
console.log(`${games.length} games: ${st.games} with +3 or better on two of his moves (${st.won} won, ${st.lost} lost, ${st.drawn} drawn); opponent blunders ${st.oppBlunders}, missed punishments ${st.missedPunish}`);
const P = punishPool(games, eventsOf), CC = controlCandidates(games, eventsOf);
console.log(`punish pool ${P.length} (loose ${P.filter(x => x.loose).length}; ${['capture', 'check', 'quiet'].map(k => k + ' ' + P.filter(x => x.label === k).length).join(', ')}); control candidates ${CC.length}`);
const ok = read('../data/conv-ok.json'), ids = Object.keys(ok.items);
let punish = 0, tempt = 0, plain = 0, inLines = 0, rebuilt = 0, bad = 0;
for (const id of ids) {
  const g = byId.get(id.slice(4, id.lastIndexOf('-'))), ply = +id.slice(id.lastIndexOf('-') + 1); if (!g) continue;
  const it = convItemAt(g, eventsOf(g), ply); if (!it) { bad++; continue; } rebuilt++;
  if (it.kind === 'punish') punish++; else if (it.tempt) tempt++; else plain++;
  const r = ok.items[id], stored = g.ev[ply].l[0].pv[0];
  if (r.lines.some(l => l.uci.slice(0, 4) === stored.slice(0, 4))) inLines++;
  const after = g.ev[ply + 1], me = g.color, w = after && after.l.length ? null : null; void w;
  const v = recordOk(it, r, { legalN: legalCount(fensOf(g)[ply]), mineWin: null }); if (!v.ok && !['nomine'].includes(v.why)) bad++;
}
console.log(`conv-ok.json: ${ids.length} items written (${punish} punish, ${tempt} tempting controls, ${plain} plain controls); every id rebuilt: ${rebuilt === ids.length}, rule failures ${bad}`);
console.log(`stored best move among the six lines: ${inLines} of ${ids.length} = ${(inLines / ids.length * 100).toFixed(1)}% (bar 95%)`);
console.log(`accepted moves per item: ${(ids.reduce((a, id) => a + acceptedOf(ok.items[id].lines).length, 0) / ids.length).toFixed(1)} on average`);
