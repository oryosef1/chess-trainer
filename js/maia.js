// Maia-1 (CSSLab/maia-chess, GPL-3.0): a human move-choice network per rating, 1100 to 1900 (docs/specs/2026-12-19-human-bot.md).
// The weights are the authors' own lc0 files (models/maia1/maia-<rating>.pb.gz, 1.3 MB each, unchanged). This file reads the protobuf, folds
// the batch norms and runs the 6-block, 64-filter SE ResNet in plain JS (no onnxruntime, no wasm): ~30M multiply-adds a position.
// It knows nothing of chess.js: the caller gives the game's positions (FENs) and the legal moves (UCI) and gets a probability for each.
//   const net = await loadMaia(1500, { fetch })      // or parseNet(bytes) for the raw .pb
//   moveProbs(net, fens, legalUcis, { temperature }) // -> [{ uci, p }] sorted by p, summing to 1
import { fetchIdle } from './neterr.js';
export const LEVELS = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
export const nearestLevel = elo => LEVELS.reduce((b, l) => (Math.abs(l - elo) < Math.abs(b - elo) ? l : b), LEVELS[4]);

/* ---------- the weights file (lc0 net.proto) ---------- */
function varint(b, p) { let r = 0, s = 0, x; do { x = b[p.i++]; r += (x & 127) * 2 ** s; s += 7; } while (x & 128); return r; }
// one message level: field number -> list of values (bytes for sub-messages, numbers for varints and floats)
function fields(b) {
  const p = { i: 0 }, out = {}, dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  while (p.i < b.length) {
    const key = varint(b, p), f = key >> 3, w = key & 7;
    let v;
    if (w === 0) v = varint(b, p);
    else if (w === 5) { v = dv.getFloat32(p.i, true); p.i += 4; } else if (w === 1) { p.i += 8; continue; } else if (w === 2) { const n = varint(b, p); v = b.subarray(p.i, p.i + n); p.i += n; } else throw new Error('bad protobuf');
    (out[f] || (out[f] = [])).push(v);
  }
  return out;
}
// a Layer: { min_val 1, max_val 2, params 3 } holds LINEAR16: min + u16 / 65535 * (max - min)
function layer(b) {
  if (!b) return null;
  const f = fields(b), lo = f[1] ? f[1][0] : 0, hi = f[2] ? f[2][0] : 0, raw = f[3] ? f[3][0] : new Uint8Array(0);
  const n = raw.length >> 1, out = new Float32Array(n), k = (hi - lo) / 65535;
  for (let i = 0; i < n; i++) out[i] = lo + (raw[2 * i] | (raw[2 * i + 1] << 8)) * k;
  return out;
}
// a ConvBlock { weights 1, biases 2, bn_means 3, bn_stddivs 4, bn_gammas 5, bn_betas 6 } -> weights [out][in][k][k] with the norm folded in, and a bias
function convBlock(b, nin, k) {
  const f = fields(b), w = layer(f[1] && f[1][0]), bias = layer(f[2] && f[2][0]), mean = layer(f[3] && f[3][0]), vari = layer(f[4] && f[4][0]), gam = layer(f[5] && f[5][0]), bet = layer(f[6] && f[6][0]);
  const nout = w.length / (nin * k * k), per = nin * k * k, bias2 = new Float32Array(nout);
  for (let o = 0; o < nout; o++) {
    const s = mean ? (gam ? gam[o] : 1) / Math.sqrt(vari[o] + 1e-5) : 1; // lc0 stores the variance in bn_stddivs, eps 1e-5
    for (let i = 0; i < per; i++) w[o * per + i] *= s;
    bias2[o] = mean ? (((bias ? bias[o] : 0) - mean[o]) * s + (bet ? bet[o] : 0)) : (bias ? bias[o] : 0);
  }
  return { w, b: bias2, nin, nout, k };
}
export function parseNet(bytes) {
  const top = fields(bytes), W = fields(top[10][0]);
  const C = 64, net = { C, input: convBlock(W[1][0], 112, 3), res: [] };
  for (const r of W[2]) {
    const f = fields(r), se = f[3] ? fields(f[3][0]) : null;
    net.res.push({ c1: convBlock(f[1][0], C, 3), c2: convBlock(f[2][0], C, 3), se: se && { w1: layer(se[1][0]), b1: layer(se[2][0]), w2: layer(se[3][0]), b2: layer(se[4][0]) } });
  }
  net.pol1 = convBlock(W[11][0], C, 3); // 3x3, 64 filters
  net.pol = convBlock(W[3][0], C, 3); // 3x3, 80 planes: queen moves 56, knight moves 8, under-promotions 9, 7 unused
  net.val = convBlock(W[6][0], C, 1); // 1x1, 32
  net.v1 = { w: layer(W[7][0]), b: layer(W[8][0]) }; // 32*64 -> 128
  net.v2 = { w: layer(W[9][0]), b: layer(W[10][0]) }; // 128 -> 3 (loss, draw, win)
  return net;
}
export async function loadMaia(level, { fetch: f = globalThis.fetch, base = 'models/maia1/' } = {}) {
  const r = await fetchIdle(`${base}maia-${nearestLevel(level)}.pb.gz`, undefined, { fetchFn: f }); // (a download that stops ends; the next move asks again)
  if (!r.ok) throw new Error('maia ' + r.status);
  const gz = new Uint8Array(await r.arrayBuffer());
  // a server that sends Content-Encoding: gzip has the browser unzip it already: unzip only what still starts with the gzip magic bytes 1f 8b
  const raw = gz[0] === 0x1f && gz[1] === 0x8b
    ? await new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength);
  return parseNet(new Uint8Array(raw));
}

/* ---------- the input: lc0's classical 112 planes, from the side to move ---------- */
const PIECES = 'pnbrqk';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
// a FEN's placement -> 64 chars, index rank * 8 + file (rank 0 = rank 1)
function placement(fen) {
  const out = new Array(64).fill(''); let r = 7, f = 0;
  for (const ch of fen.split(' ')[0]) { if (ch === '/') { r--; f = 0; } else if (ch >= '1' && ch <= '8') f += +ch; else out[r * 8 + f++] = ch; }
  return out;
}
export const HISTORY = 8;
export let FILL = 'copy'; // what stands for the boards before a position that does not start a game: lc0's default for a FEN, and 51.3% against 26.8% top-1 for empty ones (tools/human_history.mjs)
export const setFill = f => { FILL = f; };
// fens: the positions of the game up to the one to move (oldest first; a lone FEN is fine). -> Float32Array(112 * 64)
export function encode(fens, { fill = FILL } = {}) {
  const cur = fens[fens.length - 1].split(' '), black = cur[1] === 'b', x = new Float32Array(112 * 64);
  const key = f => f.split(' ').slice(0, 4).join(' ');
  const seen = fens.map((f, i) => fens.slice(0, i).some(g => key(g) === key(f)));
  for (let i = 0; i < HISTORY; i++) {
    let idx = fens.length - 1 - i;
    if (idx < 0) { if (fill === 'none' || fens[0].split(' ').slice(0, 4).join(' ') === START.split(' ').slice(0, 4).join(' ')) break; idx = 0; } // before the game's first board there is nothing; fill 'copy' (lc0's default for a FEN) repeats the first board instead
    const pl = placement(fens[idx]);
    for (let s = 0; s < 64; s++) {
      const ch = pl[s]; if (!ch) continue;
      const lower = ch === ch.toLowerCase(), mine = lower === black, t = PIECES.indexOf(ch.toLowerCase());
      const sq = black ? (7 - (s >> 3)) * 8 + (s & 7) : s;
      x[(i * 13 + (mine ? 0 : 6) + t) * 64 + sq] = 1;
    }
    if (idx >= 0 && idx < seen.length && seen[idx]) x.fill(1, (i * 13 + 12) * 64, (i * 13 + 13) * 64);
  }
  const cs = cur[2] === '-' ? '' : cur[2], base = 104 * 64, has = c => cs.includes(c);
  const us = black ? ['k', 'q'] : ['K', 'Q'], them = black ? ['K', 'Q'] : ['k', 'q'];
  if (has(us[1])) x.fill(1, base, base + 64);          // we can castle queenside
  if (has(us[0])) x.fill(1, base + 64, base + 128);    // kingside
  if (has(them[1])) x.fill(1, base + 128, base + 192); // they can, queenside
  if (has(them[0])) x.fill(1, base + 192, base + 256); // kingside
  if (black) x.fill(1, base + 256, base + 320);        // side to move
  x.fill(+cur[4] || 0, base + 320, base + 384);        // the 50-move count, as it is (lc0 classical)
  x.fill(1, base + 448, base + 512);                   // all ones
  return x;
}

/* ---------- the network ---------- */
function conv(inp, L, out, relu) {
  const { w, b, nin, nout, k } = L;
  if (k === 1) {
    for (let o = 0; o < nout; o++) { const bo = b[o], wo = o * nin; for (let s = 0; s < 64; s++) { let a = bo; for (let i = 0; i < nin; i++) a += w[wo + i] * inp[i * 64 + s]; out[o * 64 + s] = relu && a < 0 ? 0 : a; } }
    return out;
  }
  for (let o = 0; o < nout; o++) {
    const acc = out.subarray(o * 64, o * 64 + 64); acc.fill(b[o]);
    for (let i = 0; i < nin; i++) {
      const ip = inp.subarray(i * 64, i * 64 + 64), wb = (o * nin + i) * 9;
      for (let dy = -1; dy <= 1; dy++) {
        const r0 = Math.max(0, -dy), r1 = Math.min(8, 8 - dy);
        for (let dx = -1; dx <= 1; dx++) {
          const wv = w[wb + (dy + 1) * 3 + dx + 1]; if (wv === 0) continue;
          const c0 = Math.max(0, -dx), c1 = Math.min(8, 8 - dx);
          for (let r = r0; r < r1; r++) { const ro = r * 8, rs = (r + dy) * 8 + dx; for (let c = c0; c < c1; c++) acc[ro + c] += wv * ip[rs + c]; }
        }
      }
    }
    if (relu) for (let s = 0; s < 64; s++) if (acc[s] < 0) acc[s] = 0;
  }
  return out;
}
// -> { logits: Float32Array(80 * 64), wdl: [loss, draw, win] for the side to move }
export function forward(net, x) {
  const C = net.C, buf = () => new Float32Array(C * 64);
  let cur = conv(x, net.input, buf(), true);
  const t1 = buf(), t2 = buf();
  for (const r of net.res) {
    conv(cur, r.c1, t1, true); conv(t1, r.c2, t2, false);
    if (r.se) {
      const sc = r.se.b1.length, pooled = new Float32Array(C), h = new Float32Array(sc);
      for (let c = 0; c < C; c++) { let a = 0; for (let s = 0; s < 64; s++) a += t2[c * 64 + s]; pooled[c] = a / 64; }
      for (let j = 0; j < sc; j++) { let a = r.se.b1[j]; for (let c = 0; c < C; c++) a += r.se.w1[j * C + c] * pooled[c]; h[j] = a > 0 ? a : 0; }
      for (let c = 0; c < C; c++) {
        let g = r.se.b2[c], be = r.se.b2[c + C];
        for (let j = 0; j < sc; j++) { g += r.se.w2[c * sc + j] * h[j]; be += r.se.w2[(c + C) * sc + j] * h[j]; }
        g = 1 / (1 + Math.exp(-g));
        for (let s = 0; s < 64; s++) { const v = g * t2[c * 64 + s] + be + cur[c * 64 + s]; t2[c * 64 + s] = v > 0 ? v : 0; }
      }
    } else for (let i = 0; i < C * 64; i++) { const v = t2[i] + cur[i]; t2[i] = v > 0 ? v : 0; }
    const n = new Float32Array(t2); cur = n;
  }
  const p1 = conv(cur, net.pol1, buf(), true), logits = conv(p1, net.pol, new Float32Array(80 * 64), false);
  const v = conv(cur, net.val, new Float32Array(32 * 64), true), hid = new Float32Array(128);
  for (let j = 0; j < 128; j++) { let a = net.v1.b[j]; for (let i = 0; i < 2048; i++) a += net.v1.w[j * 2048 + i] * v[i]; hid[j] = a > 0 ? a : 0; }
  const o = [0, 1, 2].map(k => { let a = net.v2.b[k]; for (let j = 0; j < 128; j++) a += net.v2.w[k * 128 + j] * hid[j]; return a; });
  const m = Math.max(...o), e = o.map(a => Math.exp(a - m)), z = e[0] + e[1] + e[2];
  return { logits, wdl: e.map(a => a / z) };
}

/* ---------- the policy: lc0's az map from (plane, square) to a move, in the mover's view (his pieces at the bottom) ---------- */
const FILES = 'abcdefgh';
const sqName = (f, r) => FILES[f] + (r + 1);
let MAP = null; // "e2e4" (mover's view; "e7e8q"/"r"/"b" for promotions, a plain 5th... knight promotions are the plain move) -> plane * 64 + square
function moveMap() {
  if (MAP) return MAP;
  MAP = new Map();
  const Q = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]], N = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  let plane = 0;
  const put = (a, b, suf, pl) => MAP.set(a + b + suf, pl);
  for (const [dx, dy] of Q) for (let st = 1; st <= 7; st++, plane++) for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const tf = f + dx * st, tr = r + dy * st; if (tf < 0 || tf > 7 || tr < 0 || tr > 7) continue;
    put(sqName(f, r), sqName(tf, tr), '', plane * 64 + r * 8 + f);
  }
  for (const [dx, dy] of N) { for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const tf = f + dx, tr = r + dy; if (tf < 0 || tf > 7 || tr < 0 || tr > 7) continue; put(sqName(f, r), sqName(tf, tr), '', plane * 64 + r * 8 + f); } plane++; }
  for (const dx of [-1, 0, 1]) for (const pr of 'rbq') { for (let f = 0; f < 8; f++) { const tf = f + dx; if (tf >= 0 && tf <= 7) put(sqName(f, 6), sqName(tf, 7), pr, plane * 64 + 6 * 8 + f); } plane++; }
  return MAP;
}
export const moveCount = () => moveMap().size;
const flipSq = s => s[0] + (9 - +s[1]);
// the logit of one UCI move for the side to move
export function moveIndex(uci, black) {
  let a = uci.slice(0, 2), b = uci.slice(2, 4), pr = uci[4] || '';
  if (black) { a = flipSq(a); b = flipSq(b); }
  if (pr === 'n') pr = '';
  return moveMap().get(a + b + pr);
}
// legal: UCI strings of the side to move's legal moves. -> [{ uci, p }] sorted by p
export function moveProbs(net, fens, legal, { temperature = 1, out = null, fill } = {}) {
  const black = fens[fens.length - 1].split(' ')[1] === 'b', f = forward(net, encode(fens, { fill }));
  if (out) { out.wdl = f.wdl; out.logits = f.logits; }
  const ls = legal.map(u => { const i = moveIndex(u, black); return i === undefined ? -Infinity : f.logits[i] / temperature; });
  const m = Math.max(...ls), e = ls.map(l => Math.exp(l - m)), z = e.reduce((a, b) => a + b, 0);
  return legal.map((uci, i) => ({ uci, p: e[i] / z })).sort((a, b) => b.p - a.p);
}
export function sample(ps, rng = Math.random) {
  let r = rng();
  for (const x of ps) { r -= x.p; if (r <= 0) return x.uci; }
  return ps[ps.length - 1].uci;
}
