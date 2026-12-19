// The human-bot measure (docs/specs/2026-12-19-human-bot.md): how often does each opponent model pick the move his real opponents (1400-1700)
// picked, in his games? Needs tools/.human-cache/sf-*.json (tools/human_sf.mjs). CT_BACKUP=backup.json adds its games.
//   node tools/human_eval.mjs [--fit]   (--fit also fits the own move-choice model and scores it on held-out games)
// "match" of a model that samples = the chance it picks the human move (mean over positions); "top-1" = how often its most likely move is his.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Chess } from '../lib/chess.js';
import * as M from '../js/maia.js';
import { humanSet } from './human_set.mjs';
import { winFor } from '../js/core.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const SP = await import('../js/spar.js');
const ROOT = new URL('..', import.meta.url).pathname, DIR = ROOT + 'tools/.human-cache/';
const sf = {};
for (const f of readdirSync(DIR).filter(f => /^sf-\d+\.json$/.test(f))) Object.assign(sf, JSON.parse(readFileSync(DIR + f, 'utf8')));
const set = humanSet().filter(x => sf[x.key] && sf[x.key].length);
console.log(`${set.length} opponent moves in ${new Set(set.map(x => x.id)).size} games (opponents rated 1400-1700)`);
const nets = {}; const net = lvl => nets[lvl] || (nets[lvl] = M.parseNet(gunzipSync(readFileSync(ROOT + `models/maia1/maia-${lvl}.pb.gz`))));
const legalOf = c => c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || ''));

// The window levels of the play-out (js/app.js LEVELS / pickReply): the engine's top lines within `window` cp of the best, chance 1/(rank+1)
const cpVal = (l, side) => l.t === 'm' ? (((l.v > 0) === (side === 'w')) ? 100000 - Math.abs(l.v) : -100000 + Math.abs(l.v)) : (side === 'w' ? l.v : -l.v);
function windowProbs(lines, side, window) {
  const best = cpVal(lines[0], side), ok = lines.filter(l => best - cpVal(l, side) <= window && !(best > 50000 && cpVal(l, side) < 50000));
  const w = ok.map((_, k) => 1 / (k + 1)), z = w.reduce((a, b) => a + b, 0), out = new Map();
  ok.forEach((l, k) => out.set(l.pv[0], (out.get(l.pv[0]) || 0) + w[k] / z));
  return out;
}
const model = {
  'Stockfish top line': (r) => new Map([[r.sf[0].pv[0], 1]]),
  'window 1500 (120 cp)': r => windowProbs(r.sf, r.side, 120),
  'window 1800 (60 cp)': r => windowProbs(r.sf, r.side, 60),
  'window 2100 (25 cp)': r => windowProbs(r.sf, r.side, 25),
  'club: Like your opponents': r => new Map(SP.clubProbs(r.sf, r.side).map(x => [x.uci, x.p])),
  'Maia at his rating (nearest of 1100-1900)': r => new Map(r.maiaAt.map(x => [x.uci, x.p])),
  'Maia 1500 for everyone': r => new Map(r.maia15.map(x => [x.uci, x.p])),
  'Maia 1500, top move': r => new Map([[r.maia15[0].uci, 1]]),
  'Maia at his rating, top move': r => new Map([[r.maiaAt[0].uci, 1]]),
};
const rows = [];
let t0 = performance.now(), mt = 0, nm = 0;
for (const x of set) {
  const c = new Chess(x.fen), legal = legalOf(c); if (legal.length < 2 || !legal.includes(x.uci)) continue;
  const lvl = M.nearestLevel(x.elo);
  const t = performance.now();
  const maiaAt = M.moveProbs(net(lvl), x.fens, legal), maia15 = lvl === 1500 ? maiaAt : M.moveProbs(net(1500), x.fens, legal);
  mt += performance.now() - t; nm += lvl === 1500 ? 1 : 2;
  rows.push({ ...x, side: x.color, legal, sf: sf[x.key], maiaAt, maia15, lvl });
}
console.log(`Maia: ${(mt / nm).toFixed(0)} ms a position in node, one thread`);
const groups = { 'all plies': r => true, 'plies 1-12 (opening)': r => r.ply < 12, 'plies 13-40 (the play-out zone)': r => r.ply >= 12 && r.ply < 40, 'plies 41+': r => r.ply >= 40 };
const rep = {};
// win% a move gives away against the best of the 10 lines; a move outside the 10 lines counts as the cap (50), as in js/spar.js clubProbs
const lossOf = (r, u) => { const w = new Map(); for (const l of r.sf) if (!w.has(l.pv[0])) w.set(l.pv[0], winFor(l, r.side)); const best = Math.max(...w.values()); return w.has(u) ? Math.min(50, best - w.get(u)) : 50; };
for (const [gn, gf] of Object.entries(groups)) {
  const rs = rows.filter(gf); rep[gn] = { n: rs.length };
  for (const [mn, fn] of Object.entries(model)) {
    let p = 0, top = 0, cover = 0, nll = 0;
    for (const r of rs) { const d = fn(r); const q = d.get(r.uci) || 0; p += q; nll -= Math.log(Math.max(q, 1e-3)); if (q > 0) cover++; let bm = null, bp = -1; for (const [u, v] of d) if (v > bp) { bp = v; bm = u; } if (bm === r.uci) top++; }
    rep[gn][mn] = { match: p / rs.length, top1: top / rs.length, inSupport: cover / rs.length, nll: nll / rs.length };
  }
}
// strength: what the model gives away per move, against what his real opponents gave away (plies 17-40, the sparring zone, js/spar.js TAU comment: 4.15 / 11.4% / 5.1%)
const zone = rows.filter(r => r.ply >= 16 && r.ply < 40), strength = { n: zone.length };
const lossStats = ls => ({ mean: ls.reduce((a, b) => a + b, 0) / ls.length, ge10: ls.filter(x => x >= 10).length / ls.length, ge20: ls.filter(x => x >= 20).length / ls.length });
strength['his real opponents'] = lossStats(zone.map(r => lossOf(r, r.uci)));
for (const [mn, fn] of Object.entries(model)) {
  const xs = [];
  for (const r of zone) { const d = fn(r); let m = 0, g10 = 0, g20 = 0; for (const [u, q] of d) { const l = lossOf(r, u); m += q * l; if (l >= 10) g10 += q; if (l >= 20) g20 += q; } xs.push([m, g10, g20]); }
  strength[mn] = { mean: xs.reduce((a, b) => a + b[0], 0) / xs.length, ge10: xs.reduce((a, b) => a + b[1], 0) / xs.length, ge20: xs.reduce((a, b) => a + b[2], 0) / xs.length };
}
rep.strength = strength;
const pct = v => (100 * v).toFixed(1).padStart(5) + '%';
for (const [gn, g] of Object.entries(rep)) {
  if (gn === 'strength') continue;
  console.log(`\n${gn} (${g.n} moves)\n${'model'.padEnd(44)} chance of his move   most-likely is his   avg -ln p(his move)`);
  for (const mn of Object.keys(model)) console.log(`${mn.padEnd(44)} ${pct(g[mn].match)}              ${pct(g[mn].top1)}               ${g[mn].nll.toFixed(2)}`);
}
console.log(`\nWhat each gives away per move, plies 17-40 (${zone.length} moves): mean win% lost, moves losing 10+ win%, 20+ win%`);
for (const [mn, v] of Object.entries(strength)) if (mn !== 'n') console.log(`${mn.padEnd(44)} ${v.mean.toFixed(2).padStart(6)}   ${pct(v.ge10)}   ${pct(v.ge20)}`);
mkdirSync(ROOT + 'docs/measure', { recursive: true });
const META = { made: 'tools/human_eval.mjs', stockfish: 'native Stockfish 19, multipv 10, 60k nodes, 1 thread', moves: rows.length, games: new Set(rows.map(r => r.id)).size };
writeFileSync(ROOT + 'docs/measure/human-match.json', JSON.stringify({ ...META, report: rep }, null, 1) + '\n');
if (process.argv.includes('--fit')) { const { fitAndScore } = await import('./human_fit.mjs'); await fitAndScore(rows, rep, META); }
