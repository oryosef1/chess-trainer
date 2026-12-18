// Our own move-choice model (spec option C): a conditional logit over Stockfish's multipv lines and cheap move features, fitted on his opponents'
// moves. With the Maia log-probability as one more feature it is the blend. Scored on held-out games (2-fold, split by game).
import { Chess } from '../lib/chess.js';
import { winFor } from '../js/core.js';

const PT = { p: 0, n: 1, b: 2, r: 3, q: 4, k: 5 };
const RANKS = 5; // one-hot SF rank 1..5, anything lower or outside the 10 lines is one more (and gets the capped loss)
export const NAMES = ['maia log p', 'win% lost /10', 'SF rank 1', 'SF rank 2', 'SF rank 3', 'SF rank 4', 'SF rank 5', 'outside SF top 10', 'capture', 'check', 'castle', 'knight', 'bishop', 'rook', 'queen', 'king', 'distance /7', 'to centre /3', 'promotion'];
function feats(r, withMaia) {
  const c = new Chess(r.fen), mv = c.moves({ verbose: true }), side = r.side;
  const win = new Map(), rank = new Map();
  r.sf.forEach((l, k) => { if (!win.has(l.pv[0])) { win.set(l.pv[0], winFor(l, side)); rank.set(l.pv[0], k); } });
  const best = Math.max(...win.values()), mp = new Map(r.maiaAt.map(x => [x.uci, x.p]));
  return mv.map(m => {
    const u = m.from + m.to + (m.promotion || ''), f = new Float64Array(NAMES.length), k = rank.has(u) ? rank.get(u) : -1;
    f[0] = withMaia ? Math.log(Math.max(1e-6, mp.get(u) || 0)) : 0;
    f[1] = (k >= 0 ? Math.min(50, best - win.get(u)) : 50) / 10;
    if (k >= 0 && k < RANKS) f[2 + k] = 1; if (k < 0) f[7] = 1;
    f[8] = m.captured || m.flags.includes('e') ? 1 : 0; f[9] = /[+#]/.test(m.san) ? 1 : 0; f[10] = /[kq]/.test(m.flags) ? 1 : 0;
    if (m.piece !== 'p') f[10 + PT[m.piece]] = 1;
    const dx = Math.abs(m.from.charCodeAt(0) - m.to.charCodeAt(0)), dy = Math.abs(m.from[1] - m.to[1]);
    f[16] = Math.max(dx, dy) / 7; f[17] = (Math.max(Math.abs(m.to.charCodeAt(0) - 99.5), Math.abs(m.to[1] - 4.5)) - 0.5) / 3; f[18] = m.promotion ? 1 : 0;
    return { u, f };
  });
}
function fit(items, mask, iters = 400, l2 = 1e-3) {
  const D = NAMES.length, w = new Float64Array(D), m1 = new Float64Array(D), m2 = new Float64Array(D);
  for (let t = 1; t <= iters; t++) {
    const g = new Float64Array(D); let ll = 0;
    for (const it of items) {
      const s = it.c.map(x => { let a = 0; for (let j = 0; j < D; j++) if (mask[j]) a += w[j] * x.f[j]; return a; }), mx = Math.max(...s), e = s.map(a => Math.exp(a - mx)), z = e.reduce((a, b) => a + b, 0);
      ll += s[it.y] - mx - Math.log(z);
      it.c.forEach((x, i) => { const q = e[i] / z - (i === it.y ? 1 : 0); for (let j = 0; j < D; j++) if (mask[j]) g[j] += q * x.f[j]; });
    }
    for (let j = 0; j < D; j++) {
      const gj = g[j] / items.length + l2 * w[j]; m1[j] = 0.9 * m1[j] + 0.1 * gj; m2[j] = 0.999 * m2[j] + 0.001 * gj * gj;
      w[j] -= 0.05 * (m1[j] / (1 - 0.9 ** t)) / (Math.sqrt(m2[j] / (1 - 0.999 ** t)) + 1e-8);
    }
  }
  return w;
}
function score(items, w, mask) {
  let p = 0, top = 0;
  for (const it of items) {
    const s = it.c.map(x => { let a = 0; for (let j = 0; j < w.length; j++) if (mask[j]) a += w[j] * x.f[j]; return a; }), mx = Math.max(...s), e = s.map(a => Math.exp(a - mx)), z = e.reduce((a, b) => a + b, 0);
    p += e[it.y] / z; if (s.indexOf(mx) === it.y) top++;
  }
  return { match: p / items.length, top1: top / items.length };
}
export async function fitAndScore(rows, rep, META = {}) {
  const mk = withMaia => rows.map(r => { const c = feats(r, withMaia); return { id: r.id, ply: r.ply, c, y: c.findIndex(x => x.u === r.uci) }; }).filter(i => i.y >= 0);
  const variants = { 'own model: SF lines + move features (no Maia)': { items: mk(false), mask: NAMES.map((_, j) => j !== 0) }, 'blend: Maia + SF lines + move features': { items: mk(true), mask: NAMES.map(() => true) } };
  const hash = id => [...id].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) % 2;
  const out = {};
  for (const [name, { items, mask }] of Object.entries(variants)) {
    const acc = { match: 0, top1: 0, n: 0 }, zone = { match: 0, top1: 0, n: 0 };
    for (const fold of [0, 1]) {
      const tr = items.filter(i => hash(i.id) !== fold), te = items.filter(i => hash(i.id) === fold), w = fit(tr, mask), s = score(te, w, mask), tz = te.filter(i => i.ply >= 12 && i.ply < 40), sz = score(tz, w, mask);
      acc.match += s.match * te.length; acc.top1 += s.top1 * te.length; acc.n += te.length; zone.match += sz.match * tz.length; zone.top1 += sz.top1 * tz.length; zone.n += tz.length;
      if (fold === 0) out[name + ' weights'] = Object.fromEntries(NAMES.map((n, j) => [n, +w[j].toFixed(2)]).filter(([, v]) => v));
    }
    out[name] = { all: { match: acc.match / acc.n, top1: acc.top1 / acc.n, n: acc.n }, zone: { match: zone.match / zone.n, top1: zone.top1 / zone.n, n: zone.n } };
    console.log(`\n${name} (held-out games, 2-fold)\n  all plies:   chance of his move ${(100 * out[name].all.match).toFixed(1)}%  most-likely is his ${(100 * out[name].all.top1).toFixed(1)}%  (${acc.n})\n  plies 13-40: chance of his move ${(100 * out[name].zone.match).toFixed(1)}%  most-likely is his ${(100 * out[name].zone.top1).toFixed(1)}%  (${zone.n})`);
    console.log('  weights (fold 0):', JSON.stringify(out[name + ' weights']));
  }
  const { writeFileSync } = await import('node:fs');
  rep.fitted = out;
  writeFileSync(new URL('../docs/measure/human-match.json', import.meta.url).pathname, JSON.stringify({ ...META, report: rep }, null, 1) + '\n');
}
