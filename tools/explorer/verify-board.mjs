// Plays games with tools/explorer/board.mjs and with lib/chess.js and compares every position key (the posKey of js/cards.js).
// usage: node tools/explorer/verify-board.mjs [games.json ...]   (default: the games of the repo's seed files; a JSON list of {san: [...]})
import { readFileSync } from 'node:fs';
import { Chess } from '../../lib/chess.js';
import { Board } from './board.mjs';
const posKey = c => c.fen().split(' ').slice(0, 3).join(' ');
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['data/games-seed.json', 'data/games-seed-bi-p.json'].map(f => new URL('../../' + f, import.meta.url).pathname);
let games = 0, plies = 0, bad = 0;
for (const f of files) for (const g of JSON.parse(readFileSync(f, 'utf8'))) {
  if (!Array.isArray(g.san) || g.startFen) continue;
  const c = new Chess(), b = new Board(); games++;
  for (let i = 0; i < g.san.length; i++) {
    if (posKey(c) !== b.key()) { if (bad++ < 5) console.log('KEY', f, i, posKey(c), '!=', b.key()); break; }
    const san = g.san[i].replace(/[+#?!]+$/, '');
    try { c.move(g.san[i]); } catch (e) { break; }
    if (b.play(san) < 0) { if (bad++ < 5) console.log('PLAY', f, i, g.san[i], b.key()); break; }
    plies++;
  }
}
console.log(`${games} games, ${plies} plies, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
