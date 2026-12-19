// The positions the human-bot measure runs on: every move one of his opponents (rated ROLO..ROHI) made in his games.
// data/games-seed.json plus the games of CT_BACKUP (de-duplicated by id). -> [{ key, id, ply, fen, fens (the game's positions up to here), uci, san, elo, color }]
import { readFileSync, existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
const ROOT = new URL('..', import.meta.url).pathname;
export function games() {
  const by = new Map();
  for (const g of JSON.parse(readFileSync(ROOT + 'data/games-seed.json', 'utf8'))) by.set(g.id, g);
  const bk = process.env.CT_BACKUP;
  if (bk && existsSync(bk)) for (const g of JSON.parse(readFileSync(bk, 'utf8')).games || []) by.set(g.id, g);
  return [...by.values()];
}
export function humanSet({ lo = 1400, hi = 1700, side = 'opp', gs = games() } = {}) {
  const out = [];
  for (const g of gs) {
    if (!g.oppElo || g.oppElo < lo || g.oppElo > hi || !g.uci || g.uci.length < 6) continue;
    const c = new Chess(), fens = [c.fen()];
    for (let i = 0; i < g.uci.length; i++) {
      const u = g.uci[i], mover = c.turn(), opp = mover !== g.color;
      if (side === 'opp' ? opp : !opp) out.push({ key: g.id + ':' + i, id: g.id, ply: i, fen: c.fen(), fens: fens.slice(-9), uci: u, san: g.san[i], elo: g.oppElo, color: mover });
      try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
      fens.push(c.fen());
    }
  }
  return out;
}
