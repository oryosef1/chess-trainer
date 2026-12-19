// Writes tests/fixtures/explorer-known.json: for a dozen positions, the build's raw aggregate (before pruning and sharding): the games per band and each move's
// counts. tests/explorer.test.mjs checks that a lookup through the shards, the hash and the decoder gives these same numbers.
//   node tools/explorer/known.mjs <workdir with part-*.tsv> <out.json>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Chess } from '../../lib/chess.js';
import { SQ } from './board.mjs';

const [work, out] = process.argv.slice(2);
const LINES = ['', 'e4', 'e4 c5', 'e4 e5', 'e4 e5 Nf3', 'e4 c5 Nf3', 'e4 c5 Nf3 d6', 'd4', 'd4 d5', 'd4 Nf6 c4', 'Nf3', 'e4 e6', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4', 'e4 e5 Nf3 Nc6 Bb5'];
const posKey = c => c.fen().split(' ').slice(0, 3).join(' ');
const want = new Map(LINES.map(l => { const c = new Chess(); if (l) for (const m of l.split(' ')) c.move(m); return [posKey(c), { line: l, fen: c.fen(), moves: new Map() }]; }));
for (const f of readdirSync(work).filter(f => /^part-\d+\.tsv$/.test(f))) for (const line of readFileSync(join(work, f), 'utf8').split('\n')) {
  if (!line) continue; const tab = line.indexOf('\t'), key = line.slice(0, tab), w = want.get(key); if (!w) continue;
  for (const mv of line.slice(tab + 1).split(';')) {
    const n = mv.split(',').map(Number), code = n[0], c = new Chess(key + ' - 0 1');
    const m = c.move({ from: SQ(code & 63), to: SQ((code >> 6) & 63), promotion: code >> 12 ? 'nbrq'[(code >> 12) - 2] : undefined });
    let a = w.moves.get(m.san); if (!a) w.moves.set(m.san, a = new Array(10).fill(0)); for (let i = 0; i < 10; i++) a[i] += n[i + 1];
  }
}
const res = [...want.values()].map(w => {
  const moves = [...w.moves].map(([san, a]) => ({ san, c: a.slice(0, 9), n: a.slice(0, 9).reduce((x, y) => x + y, 0), avg: Math.round(a[9] / a.slice(0, 9).reduce((x, y) => x + y, 0)) })).sort((x, y) => y.n - x.n);
  const bands = [0, 1, 2].map(b => moves.reduce((s, m) => s + m.c[b * 3] + m.c[b * 3 + 1] + m.c[b * 3 + 2], 0));
  return { line: w.line, fen: w.fen, bands, moves: moves.slice(0, 8) };
});
writeFileSync(out, JSON.stringify(res, null, 1) + '\n');
console.log(res.map(r => `${r.line || '(start)'}: ${r.bands.join('/')} ${r.moves.slice(0, 3).map(m => m.san + ' ' + m.n).join(', ')}`).join('\n'));
