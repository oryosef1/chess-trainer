// What should stand for the boards before a position that is not a game's start (a play-out from a FEN)? Every 4th opponent move of the human set, Maia 1500, T = 1:
// the game's real history, the lone FEN with its first board copied into the 8 history slots (lc0's default for a FEN), the lone FEN with them empty (lc0 --history-fill=no).
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Chess } from '../lib/chess.js';
import * as M from '../js/maia.js';
import { humanSet } from './human_set.mjs';
const ROOT = new URL('..', import.meta.url).pathname;
const net = M.parseNet(gunzipSync(readFileSync(ROOT + 'models/maia1/maia-1500.pb.gz')));
const set = humanSet().filter((x, i) => i % 4 === 0 && x.ply >= 10), acc = {};
for (const x of set) {
  const legal = new Chess(x.fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); if (legal.length < 2) continue;
  for (const [name, fens, fill] of [['real history', x.fens, 'none'], ['lone FEN, copies', [x.fen], 'copy'], ['lone FEN, empty', [x.fen], 'none']]) {
    const ps = M.moveProbs(net, fens, legal, { fill }), q = (ps.find(p => p.uci === x.uci) || { p: 0 }).p, a = (acc[name] ||= { n: 0, top: 0, nll: 0 });
    a.n++; a.nll -= Math.log(Math.max(q, 1e-3)); if (ps[0].uci === x.uci) a.top++;
  }
}
for (const [k, a] of Object.entries(acc)) console.log(`${k.padEnd(18)} top-1 ${(100 * a.top / a.n).toFixed(1)}%  -ln p ${(a.nll / a.n).toFixed(3)}  (${a.n} moves)`);
