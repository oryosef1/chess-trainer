// The square reader of "Position from a photo": a small convolutional network run in plain JavaScript on typed
// arrays. Trained offline by tools/photo-train (train.py, export.py), which also writes the weight file read here.
// Input: one square with a little around it, 32 x 32 RGB; output: 13 probabilities.
import { CELL, EDGE, SIDE } from './photogrid.js';

export const CLASSES = ['', 'wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
export const PATCH = CELL + 2 * EDGE;   // 32

/** The weight file: "CTPQ", the length of a JSON header, the header, then for every layer its scales and biases
 *  (float32) and its weights (int8, one scale per output), each block on a 4-byte boundary. */
export function readNet(buffer) {
  const bytes = new Uint8Array(buffer);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'CTPQ') throw new Error('not a board reader');
  const view = new DataView(buffer, bytes.byteOffset || 0);
  const len = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + len)));
  let at = 8 + len + (4 - (len % 4)) % 4;
  const floats = (n) => { const a = new Float32Array(buffer.slice(at, at + n * 4)); at += n * 4; return a; };
  const layers = head.layers.map((l) => {
    const scale = floats(l.o), bias = floats(l.o);
    const per = l.t === 'c' ? l.i * 9 : l.i;
    const q = new Int8Array(buffer, at, l.o * per);
    at += l.o * per + (4 - ((l.o * per) % 4)) % 4;
    const w = new Float32Array(l.o * per);
    for (let o = 0; o < l.o; o++) for (let k = 0; k < per; k++) w[o * per + k] = q[o * per + k] * scale[o];
    return { ...l, w, bias };
  });
  return { layers, temperature: head.temperature || 1, unsure: head.unsure || 0.9 };
}

// 3 x 3, one pixel of zeros around, then bias and ReLU
function conv(x, n, { i: ci, o: co, w, bias, p }) {
  const m = n + 2;
  const pad = new Float32Array(ci * m * m);
  for (let c = 0; c < ci; c++) for (let y = 0; y < n; y++) {
    const from = c * n * n + y * n, to = c * m * m + (y + 1) * m + 1;
    for (let k = 0; k < n; k++) pad[to + k] = x[from + k];
  }
  const out = new Float32Array(co * n * n);
  const sum = new Float32Array(n * n);
  for (let o = 0; o < co; o++) {
    sum.fill(bias[o]);
    for (let c = 0; c < ci; c++) {
      const k = (o * ci + c) * 9;
      const a = w[k], b = w[k + 1], d = w[k + 2], e = w[k + 3], f = w[k + 4], g = w[k + 5], h = w[k + 6], j = w[k + 7], l = w[k + 8];
      for (let y = 0; y < n; y++) {
        let q = c * m * m + y * m;
        for (let z = y * n, end = z + n; z < end; z++, q++) {
          sum[z] += a * pad[q] + b * pad[q + 1] + d * pad[q + 2]
            + e * pad[q + m] + f * pad[q + m + 1] + g * pad[q + m + 2]
            + h * pad[q + 2 * m] + j * pad[q + 2 * m + 1] + l * pad[q + 2 * m + 2];
        }
      }
    }
    const base = o * n * n;
    for (let z = 0; z < n * n; z++) out[base + z] = sum[z] > 0 ? sum[z] : 0;
  }
  if (!p) return out;
  const half = n >> 1, small = new Float32Array(co * half * half);
  for (let o = 0; o < co; o++) for (let y = 0; y < half; y++) for (let k = 0; k < half; k++) {
    const q = o * n * n + 2 * y * n + 2 * k;
    small[o * half * half + y * half + k] = Math.max(out[q], out[q + 1], out[q + n], out[q + n + 1]);
  }
  return small;
}

function dense(x, { i: ci, o: co, w, bias, r }) {
  const out = new Float32Array(co);
  for (let o = 0; o < co; o++) {
    let v = bias[o];
    for (let c = 0, k = o * ci; c < ci; c++, k++) v += w[k] * x[c];
    out[o] = r && v < 0 ? 0 : v;
  }
  return out;
}

/** Raw scores for one 3 x 32 x 32 input. */
export function logits(net, input) {
  let x = input, n = PATCH;
  for (const l of net.layers) {
    if (l.t === 'c') { x = conv(x, n, l); if (l.p) n >>= 1; }
    else x = dense(x, l);
  }
  return x;
}

export function softmax(v, t = 1) {
  const top = Math.max(...v);
  const e = Array.from(v, (a) => Math.exp((a - top) / t));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((a) => a / s);
}

/** The straightened board (three byte planes from warpBoard) -> what each square's input is made from. */
export function levels(board) {
  const n = SIDE * SIDE;
  let sum = 0, sq = 0, count = 0;
  for (let y = EDGE; y < EDGE + 8 * CELL; y++) for (let x = EDGE; x < EDGE + 8 * CELL; x++) {
    const i = y * SIDE + x;
    const v = (0.299 * board[i] + 0.587 * board[n + i] + 0.114 * board[2 * n + i]) / 255;
    sum += v; sq += v * v; count++;
  }
  const mean = sum / count;
  return { mean, std: Math.sqrt(Math.max(0, sq / count - mean * mean)) };
}

/** The input for square `i` (0 is the picture's top-left), lit relative to the whole board. */
export function patchOf(board, i, { mean, std }) {
  const out = new Float32Array(3 * PATCH * PATCH), k = 1 / (std + 0.05);
  const r = (i >> 3) * CELL, c = (i & 7) * CELL;
  for (let ch = 0, to = 0; ch < 3; ch++) for (let y = 0; y < PATCH; y++) {
    const from = ch * SIDE * SIDE + (r + y) * SIDE + c;
    for (let x = 0; x < PATCH; x++, to++) out[to] = (board[from + x] / 255 - mean) * k;
  }
  return out;
}

/** All 64 squares: 64 arrays of 13 probabilities. `pause` (async) is awaited now and then, so a page stays alive
 *  when there is no worker. */
export async function classify(net, board, pause) {
  const lv = levels(board), out = [];
  for (let i = 0; i < 64; i++) {
    out.push(softmax(logits(net, patchOf(board, i, lv)), net.temperature));
    if (pause && i % 4 === 3) await pause(i + 1);
  }
  return out;
}
