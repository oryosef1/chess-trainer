// One worker of tools/explorer/build.mjs: plays the games it is sent and either counts positions (pass "count") or aggregates moves (pass "agg").
// A game arrives as "<band><result><avg rating>|<san san san ...>" (band 0..2, result 0 white wins / 1 draw / 2 black wins).
import { parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { Board } from './board.mjs';

const { mode, table, thr, out } = workerData;
const tab = new Uint8Array(table), board = new Board();
const agg = new Map(); // position key -> Map(move code -> Float64Array(10): band*3+result counts, then the sum of the games' average ratings)
let games = 0, plies = 0, bad = 0, visits = 0;

function game(s) {
  const bar = s.indexOf('|'), head = s.slice(0, bar), band = head.charCodeAt(0) - 48, res = head.charCodeAt(1) - 48, avg = +head.slice(2);
  const sans = s.slice(bar + 1).split(' '), cell = band * 3 + res; games++;
  board.reset();
  for (let i = 0; i < sans.length; i++) {
    const idx = board.hash() >>> 4;
    if (mode === 'count') { visits++; if (tab[idx] < 255) tab[idx]++; if (board.play(sans[i]) < 0) { bad++; break; } plies++; continue; }
    const hot = tab[idx] >= thr, key = hot ? board.key() : null, m = board.play(sans[i]);
    if (m < 0) { bad++; break; } plies++;
    if (!hot) continue;
    let e = agg.get(key); if (!e) agg.set(key, e = new Map());
    let a = e.get(m); if (!a) e.set(m, a = new Float64Array(10));
    a[cell]++; a[9] += avg;
  }
}

parentPort.on('message', msg => {
  if (msg.done) {
    if (mode === 'agg') { // the partial aggregate as lines: key TAB move,n0..n8,ratingsum ; move,...
      const lines = []; for (const [k, e] of agg) { const ms = []; for (const [m, a] of e) ms.push(m + ',' + a.join(',')); lines.push(k + '\t' + ms.join(';')); }
      writeFileSync(out, lines.join('\n') + '\n');
    }
    parentPort.postMessage({ end: true, games, plies, bad, visits, positions: agg.size });
    return;
  }
  for (const s of msg.games) game(s);
  parentPort.postMessage({ ack: true });
});
