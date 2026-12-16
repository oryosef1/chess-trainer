// The candidates of drill D for the engine pass (tools/conv_verify.py): every punish item, all tempting controls and an even sample of plain ones,
// from the seed games (data/games-seed.json). Writes JSON: { games: [ids], items: [{ id, kind, fen, mine, tempt, legalN, mineWin }] }.
//   node tools/conv_candidates.mjs out.json [plainCap]
import { readFileSync, writeFileSync } from 'node:fs';
import { classifyGame, fensOf, winFor } from '../js/core.js';
import { punishPool, controlCandidates, controlItem, legalCount } from '../js/conv.js';

const out = process.argv[2], plainCap = +(process.argv[3] || 330);
const games = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const cls = new Map(games.map(g => [g.id, classifyGame(g)])), eventsOf = g => cls.get(g.id).events;
const mineWin = (g, ply) => { const a = g.ev[ply + 1]; return a && a.l.length ? Math.round(winFor(a.l[0], g.color) * 10) / 10 : null; };
const items = [];
for (const it of punishPool(games, eventsOf)) {
  const g = games.find(x => x.id === it.gameId);
  items.push({ id: it.id, kind: 'punish', fen: fensOf(g)[it.ply], mine: it.mine, tempt: null, legalN: legalCount(fensOf(g)[it.ply]), mineWin: mineWin(g, it.ply) });
}
const byId = new Map(games.map(g => [g.id, g]));
const ctl = controlCandidates(games, eventsOf).map(c => controlItem(c.g, c.ply)).filter(Boolean);
const tempt = ctl.filter(x => x.tempt), plain = ctl.filter(x => !x.tempt);
// an even sample of the plain ones: every k-th in order
const step = Math.max(1, plain.length / plainCap), sample = []; for (let k = 0; sample.length < plainCap && Math.floor(k) < plain.length; k += step) sample.push(plain[Math.floor(k)]);
for (const it of [...tempt, ...sample]) { const g = byId.get(it.gameId); items.push({ id: it.id, kind: 'control', fen: fensOf(g)[it.ply], mine: it.mine, tempt: it.tempt, legalN: legalCount(fensOf(g)[it.ply]), mineWin: mineWin(g, it.ply) }); }
writeFileSync(out, JSON.stringify({ games: games.map(g => g.id), items }));
console.log(`punish ${items.filter(x => x.kind === 'punish').length}, controls ${tempt.length} tempting + ${sample.length} of ${plain.length} plain`);
