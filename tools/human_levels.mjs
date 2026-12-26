// Which Maia rating (and temperature) plays like the human opponents of the measured games? Every 2nd opponent move of the human set, Maia 1100..1900, temperature 1 / 0.7 / 0.5:
// how well it predicts his move (top-1, -ln p) and what it gives away (win% lost a move, plies 17-40) next to what those opponents gave away. Needs the sf cache.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Chess } from '../lib/chess.js';
import * as M from '../js/maia.js';
import { winFor } from '../js/core.js';
import { humanSet } from './human_set.mjs';
const ROOT = new URL('..', import.meta.url).pathname, DIR = ROOT + 'tools/.human-cache/';
const sf = {}; for (const f of readdirSync(DIR).filter(f => /^sf-\d+\.json$/.test(f))) Object.assign(sf, JSON.parse(readFileSync(DIR + f, 'utf8')));
const set = humanSet().filter((x, i) => sf[x.key] && sf[x.key].length && i % 2 === 0);
const lossMap = r => { const w = new Map(); for (const l of sf[r.key]) if (!w.has(l.pv[0])) w.set(l.pv[0], winFor(l, r.color)); const best = Math.max(...w.values()); return u => (w.has(u) ? Math.min(50, best - w.get(u)) : 50); };
const LV = process.env.HL_LV ? process.env.HL_LV.split(',').map(Number) : [1100, 1300, 1500, 1700, 1900], TS = process.env.HL_T ? process.env.HL_T.split(',').map(Number) : [1, 0.7, 0.5], out = {};
const nets = {}; for (const l of LV) nets[l] = M.parseNet(gunzipSync(readFileSync(ROOT + `models/maia1/maia-${l}.pb.gz`)));
const acc = {}; const add = (k, f) => { const a = (acc[k] ||= { n: 0, top: 0, ch: 0, nll: 0, zn: 0, mean: 0, g10: 0, g20: 0 }); f(a); };
let real = { zn: 0, mean: 0, g10: 0, g20: 0 }, n = 0;
for (const x of set) {
  const c = new Chess(x.fen), legal = c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')); if (legal.length < 2 || !legal.includes(x.uci)) continue;
  n++; const L = lossMap(x), zone = x.ply >= 16 && x.ply < 40;
  if (zone) { const l = L(x.uci); real.zn++; real.mean += l; real.g10 += l >= 10; real.g20 += l >= 20; }
  for (const lv of LV) {
    const base = M.moveProbs(nets[lv], x.fens, legal, { temperature: 1 });
    for (const T of TS) {
      // temperature on the probabilities: p^(1/T), renormalised (the same as dividing the logits)
      const ps = T === 1 ? base : (() => { const w = base.map(b => Math.pow(b.p, 1 / T)), z = w.reduce((a, b) => a + b, 0); return base.map((b, i) => ({ uci: b.uci, p: w[i] / z })); })();
      add(`${lv} T${T}`, a => { a.n++; const q = (ps.find(p => p.uci === x.uci) || { p: 0 }).p; a.nll -= Math.log(Math.max(q, 1e-3)); a.ch += q; if (ps[0].uci === x.uci) a.top++;
        if (zone) { a.zn++; for (const p of ps) { const l = L(p.uci); a.mean += p.p * l; if (l >= 10) a.g10 += p.p; if (l >= 20) a.g20 += p.p; } } });
    }
  }
  if (n % 200 === 0) process.stderr.write(`\r${n}`);
}
const pct = v => (100 * v).toFixed(1) + '%';
console.log(`\n${n} of his opponents' moves (every 2nd). His real opponents, plies 17-40: ${(real.mean / real.zn).toFixed(2)} win% lost a move, ${pct(real.g10 / real.zn)} lose 10+, ${pct(real.g20 / real.zn)} lose 20+`);
console.log('model            top-1  chance  -ln p    win% lost/move   lose 10+   lose 20+');
for (const [k, a] of Object.entries(acc)) { out[k] = { top1: a.top / a.n, chance: a.ch / a.n, nll: a.nll / a.n, lost: a.mean / a.zn, ge10: a.g10 / a.zn, ge20: a.g20 / a.zn }; console.log(`${k.padEnd(14)} ${pct(a.top / a.n).padStart(7)} ${pct(a.ch / a.n).padStart(7)}  ${(a.nll / a.n).toFixed(2)}     ${(a.mean / a.zn).toFixed(2).padStart(6)}          ${pct(a.g10 / a.zn).padStart(6)}    ${pct(a.g20 / a.zn).padStart(6)}`); }
writeFileSync(ROOT + 'docs/measure/human-levels.json', JSON.stringify({ made: 'tools/human_levels.mjs', moves: n, real: { lost: real.mean / real.zn, ge10: real.g10 / real.zn, ge20: real.g20 / real.zn }, models: out }, null, 1) + '\n');
