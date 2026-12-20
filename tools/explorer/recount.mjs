// An independent check of the build: replays the first N kept games of the month with lib/chess.js (slow, the app's own rules) and counts, for a few positions,
// each move's results by band; then compares with the build's aggregate of the same games (tools/explorer/build.mjs agg ... --limit N, its workdir's part-*.tsv).
//   node tools/explorer/recount.mjs <file.pgn.zst> <workdir of a --limit N run> N
// The filters are written again here on purpose, in the simplest way.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../../lib/chess.js';
import { Board, SQ } from './board.mjs';

const [file, work, N] = [process.argv[2], process.argv[3], +process.argv[4]];
const LINES = ['', 'e4', 'e4 c5', 'e4 e5', 'e4 e5 Nf3', 'e4 c5 Nf3', 'd4', 'd4 d5', 'd4 Nf6 c4', 'Nf3', 'e4 e6', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4'];
const posKey = c => c.fen().split(' ').slice(0, 3).join(' ');
const targets = new Map(); // key -> Map(san -> Float64Array(10))
for (const l of LINES) { const c = new Chess(); if (l) for (const m of l.split(' ')) c.move(m); targets.set(posKey(c), new Map()); }

const z = spawn('zstd', ['-dc', file], { stdio: ['ignore', 'pipe', 'inherit'] }); z.stdout.setEncoding('latin1');
let tail = '', ev = '', we = 0, be = 0, res = '', kept = 0;
outer: for await (const chunk of z.stdout) {
  const lines = (tail + chunk).split('\n'); tail = lines.pop();
  for (const line of lines) {
    if (line.startsWith('[Event "')) { ev = line.slice(8, -2); we = be = 0; res = ''; }
    else if (line.startsWith('[WhiteElo "')) we = +line.slice(11, -2);
    else if (line.startsWith('[BlackElo "')) be = +line.slice(11, -2);
    else if (line.startsWith('[Result "')) res = line.slice(9, -2);
    else if (line.startsWith('1.')) {
      if (!/^Rated (Blitz|Rapid|Classical) /.test(ev) || we < 1000 || we > 2300 || be < 1000 || be > 2300 || !['1-0', '0-1', '1/2-1/2'].includes(res)) continue;
      const toks = line.replace(/\{[^}]*\}/g, ' ').split(/\s+/).filter(t => t && !/^\d+\.+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)).map(t => t.replace(/^\d+\.+/, '').replace(/[?!]+$/, ''));
      const sans = toks.slice(0, 24); if (sans.length < 4) continue;
      kept++; const avg = Math.round((we + be) / 2), band = avg < 1400 ? 0 : avg < 1800 ? 1 : 2, r = res === '1-0' ? 0 : res === '1/2-1/2' ? 1 : 2, c = new Chess();
      for (const s of sans) {
        const t = targets.get(posKey(c));
        let m; try { m = c.move(s); } catch (e) { break; }
        if (t) { let a = t.get(m.san); if (!a) t.set(m.san, a = new Float64Array(10)); a[band * 3 + r]++; a[9] += avg; }
      }
      if (kept >= N) { z.kill(); break outer; }
    }
  }
}
// the build's side: its move codes turned into SAN with chess.js
const built = new Map();
for (const f of readdirSync(work).filter(f => /^part-\d+\.tsv$/.test(f))) for (const line of readFileSync(join(work, f), 'utf8').split('\n')) {
  if (!line) continue; const tab = line.indexOf('\t'), key = line.slice(0, tab); if (!targets.has(key)) continue;
  let t = built.get(key); if (!t) built.set(key, t = new Map());
  for (const mv of line.slice(tab + 1).split(';')) {
    const n = mv.split(',').map(Number), code = n[0], c = new Chess(key + ' - 0 1');
    const m = c.move({ from: SQ(code & 63), to: SQ((code >> 6) & 63), promotion: code >> 12 ? 'nbrq'[(code >> 12) - 2] : undefined });
    let a = t.get(m.san); if (!a) t.set(m.san, a = new Float64Array(10)); for (let i = 0; i < 10; i++) a[i] += n[i + 1];
  }
}
let bad = 0, cells = 0;
for (const [key, t] of targets) {
  const b = built.get(key) || new Map(); // (a position under the build's threshold is not in its aggregate: only the big ones here)
  for (const san of new Set([...t.keys(), ...b.keys()])) {
    const x = t.get(san) || new Float64Array(10), y = b.get(san) || new Float64Array(10);
    for (let i = 0; i < 10; i++) { cells++; if (x[i] !== y[i]) { if (bad++ < 10) console.log('DIFF', key, san, i, 'chess.js', x[i], 'build', y[i]); } }
  }
}
console.log(`${kept} games, ${targets.size} positions, ${cells} counts compared, ${bad} differences`);
process.exit(bad ? 1 : 0);
