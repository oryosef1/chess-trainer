// Can each "Hold the draw" rook ending of data/rookend.json be passed? Stockfish plays both sides (his side 1.5M nodes a move, the other
// 1M) under the app's rule: 30 moves, never below 25 win % at his turn. A position that fails here must carry "off" (js/conv.js rookNext).
//   node tools/check_rookend.mjs           # every draw position (native Stockfish, about 6 min)
//   node tools/check_rookend.mjs 18 23     # these indices
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { winFor } from '../js/core.js';
import { uci } from './sfnode.mjs';

const rows = JSON.parse(readFileSync(new URL('../data/rookend.json', import.meta.url), 'utf8'));
const only = process.argv.slice(2).map(Number);
const E = await uci('native', { hash: 16 });
const look = async (fen, nodes) => {
  const r = await E.go(fen, nodes, 1), white = fen.split(' ')[1] === 'w';
  let out = null;
  for (const s of r.infos) {
    if (/bound /.test(s)) continue;
    const m = / score (cp|mate) (-?\d+)/.exec(s), pv = / pv (\S+)/.exec(s);
    if (m && pv) out = { t: m[1] === 'mate' ? 'm' : 'c', v: (white ? 1 : -1) * +m[2], u: pv[1] };
  }
  return out;
};
const move = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
let wrong = 0;
for (const [i, x] of rows.entries()) {
  if (x.goal !== 'draw' || (only.length && !only.includes(i))) continue;
  const c = new Chess(x.fen);
  let low = 100;
  for (let k = 0; k < 30 && !c.isGameOver(); k++) {
    const mine = await look(c.fen(), 1500000);
    low = Math.min(low, winFor(mine, x.me));
    if (low < 25) break;
    move(c, mine.u);
    if (!c.isGameOver()) move(c, (await look(c.fen(), 1000000)).u);
  }
  const held = low >= 25 && !(c.isCheckmate() && c.turn() === x.me), bad = held === !!x.off;
  if (bad) wrong++;
  console.log(i, held ? 'held' : 'not held', `lowest ${Math.round(low)}%`, x.off ? '(off)' : '', bad ? '<- the mark is wrong' : '');
}
E.quit();
console.log(wrong ? `${wrong} to fix` : 'all marks agree');
process.exit(wrong ? 1 : 0);
