// The geometry of "Position from a photo": find the 8 x 8 grid in a picture and straighten it. No DOM here: a
// picture is { data (RGBA bytes), width, height }, so Node runs this in tests and in tools/photo-train.
//
// The finder looks for the places where four squares meet (a saddle point: light, dark, light, dark going round),
// grows a lattice from them, fits the perspective, and then asks which 8 x 8 window of that lattice alternates like a
// chessboard. Corners are always [top-left, top-right, bottom-right, bottom-left] in the picture's own pixels.

export const CELL = 28;                       // one square of the straightened board
export const EDGE = 2;                        // context kept around it
export const SIDE = 8 * CELL + 2 * EDGE;      // 228

// ---------- small image work ----------

export function grayOf({ data, width, height }) {
  const g = new Float32Array(width * height);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  return { g, w: width, h: height };
}

/** Area-average down by a real factor (> 1). */
export function shrink(img, maxSide) {
  const { data, width: W, height: H } = img;
  const k = Math.max(W, H) / maxSide;
  if (k <= 1) return img;
  const w = Math.max(1, Math.round(W / k)), h = Math.max(1, Math.round(H / k));
  const out = new Uint8ClampedArray(w * h * 4);
  const xs = Array.from({ length: w + 1 }, (_, x) => Math.min(W, Math.round(x * W / w)));
  for (let y = 0; y < h; y++) {
    const y0 = Math.round(y * H / h), y1 = Math.max(y0 + 1, Math.round((y + 1) * H / h));
    for (let x = 0; x < w; x++) {
      const x0 = xs[x], x1 = Math.max(x0 + 1, xs[x + 1]);
      let r = 0, g = 0, b = 0;
      for (let v = y0; v < y1; v++) for (let p = (v * W + x0) * 4, e = (v * W + x1) * 4; p < e; p += 4) { r += data[p]; g += data[p + 1]; b += data[p + 2]; }
      const n = (y1 - y0) * (x1 - x0), q = (y * w + x) * 4;
      out[q] = r / n; out[q + 1] = g / n; out[q + 2] = b / n; out[q + 3] = 255;
    }
  }
  return { data: out, width: w, height: h };
}

export function blur({ g, w, h }, sigma) {
  const r = Math.max(1, Math.ceil(sigma * 2.5));
  const k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-i * i / (2 * sigma * sigma)); sum += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  const pass = (src, along, across, lines, len) => {
    const out = new Float32Array(src.length);
    for (let l = 0; l < lines; l++) {
      const base = l * across;
      for (let x = 0; x < len; x++) {
        let v = 0;
        for (let i = -r; i <= r; i++) { const xx = x + i < 0 ? 0 : x + i >= len ? len - 1 : x + i; v += k[i + r] * src[base + xx * along]; }
        out[base + x * along] = v;
      }
    }
    return out;
  };
  return { g: pass(pass(g, 1, w, h, w), w, 1, w, h), w, h };
}

const bilinear = ({ g, w, h }, x, y) => {
  x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x;
  y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, p = y0 * w + x0;
  return (g[p] * (1 - fx) + g[p + 1] * fx) * (1 - fy) + (g[p + w] * (1 - fx) + g[p + w + 1] * fx) * fy;
};

// ---------- perspective ----------

/** Solve A x = b (square, dense) by elimination with pivoting; null when singular. */
export function solve(A, b) {
  const n = b.length, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let v = M[r][n];
    for (let k = r + 1; k < n; k++) v -= M[r][k] * x[k];
    x[r] = v / M[r][r];
  }
  return x;
}

/** The homography taking `from` points to `to` points, least squares over four or more pairs; null when degenerate. */
export function homography(from, to) {
  const norm = (pts) => {
    let cx = 0, cy = 0, d = 0;
    for (const [x, y] of pts) { cx += x; cy += y; }
    cx /= pts.length; cy /= pts.length;
    for (const [x, y] of pts) d += Math.hypot(x - cx, y - cy);
    const s = d > 0 ? Math.SQRT2 * pts.length / d : 1;
    return { s, cx, cy, pts: pts.map(([x, y]) => [(x - cx) * s, (y - cy) * s]) };
  };
  const a = norm(from), b = norm(to);
  const N = Array.from({ length: 8 }, () => new Array(8).fill(0)), r = new Array(8).fill(0);
  const add = (row, v) => { for (let i = 0; i < 8; i++) { r[i] += row[i] * v; for (let j = 0; j < 8; j++) N[i][j] += row[i] * row[j]; } };
  for (let i = 0; i < from.length; i++) {
    const [x, y] = a.pts[i], [u, v] = b.pts[i];
    add([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
    add([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  }
  const h = solve(N, r);
  if (!h) return null;
  // undo the two normalisations: H = Tb^-1 * Hn * Ta
  const Hn = [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1]];
  const Ta = [[a.s, 0, -a.s * a.cx], [0, a.s, -a.s * a.cy], [0, 0, 1]];
  const Tbi = [[1 / b.s, 0, b.cx], [0, 1 / b.s, b.cy], [0, 0, 1]];
  const mul = (P, Q) => P.map((row) => [0, 1, 2].map((j) => row[0] * Q[0][j] + row[1] * Q[1][j] + row[2] * Q[2][j]));
  return mul(mul(Tbi, Hn), Ta).flat();
}

export const project = (H, x, y) => {
  const d = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d];
};

/** The board between `corners`, straightened to SIDE x SIDE, as three planes R G B of bytes. */
export function warpBoard(img, corners) {
  // a large board is area-averaged down first, so that sampling it does not alias
  const side = Math.max(...corners.map((c, i) => Math.hypot(c[0] - corners[(i + 1) % 4][0], c[1] - corners[(i + 1) % 4][1])));
  if (side > 900) {
    const k = side / 800, small = shrink(img, Math.max(img.width, img.height) / k);
    const fx = small.width / img.width, fy = small.height / img.height;
    return warpBoard(small, corners.map(([x, y]) => [x * fx, y * fy]));
  }
  const lo = EDGE * 2, hi = (EDGE + 8 * CELL) * 2, big = SIDE * 2;
  const H = homography([[lo, lo], [hi, lo], [hi, hi], [lo, hi]], corners);
  if (!H) return null;
  const { data, width: W, height: Hh } = img;
  const sum = new Uint16Array(SIDE * SIDE * 3);
  for (let y = 0; y < big; y++) {
    for (let x = 0; x < big; x++) {
      const [u, v] = project(H, x, y);
      let px = u - 0.5, py = v - 0.5;
      px = px < 0 ? 0 : px > W - 1.001 ? W - 1.001 : px;
      py = py < 0 ? 0 : py > Hh - 1.001 ? Hh - 1.001 : py;
      const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, p = (y0 * W + x0) * 4, q = p + W * 4;
      const i = (y >> 1) * SIDE + (x >> 1);
      for (let c = 0; c < 3; c++) {
        sum[c * SIDE * SIDE + i] += (data[p + c] * (1 - fx) + data[p + 4 + c] * fx) * (1 - fy) + (data[q + c] * (1 - fx) + data[q + 4 + c] * fx) * fy + 0.5;
      }
    }
  }
  const out = new Uint8Array(sum.length);
  for (let i = 0; i < sum.length; i++) out[i] = (sum[i] + 2) >> 2;
  return out;
}

// ---------- where four squares meet ----------

const RING = [[0, -5], [2, -5], [4, -4], [5, -2], [5, 0], [5, 2], [4, 4], [2, 5], [0, 5], [-2, 5], [-4, 4], [-5, 2], [-5, 0], [-5, -2], [-4, -4], [-2, -5]];

/** Saddle points of the picture, strongest first: [{ x, y, v }]. The response is the ChESS detector
 *  (Bennett and Lasenby, 2014): opposite samples of a ring agree, samples a quarter turn apart do not. */
export function saddles(img, limit = 350) {
  const { g, w, h } = img;
  const off = RING.map(([x, y]) => y * w + x);
  const R = new Float32Array(w * h);
  const s = new Float32Array(16);
  let top = 0;
  for (let y = 6; y < h - 6; y++) {
    for (let x = 6, p = y * w + 6; x < w - 6; x++, p++) {
      for (let n = 0; n < 16; n++) s[n] = g[p + off[n]];
      let sr = 0, dr = 0, mean = 0;
      for (let n = 0; n < 4; n++) sr += Math.abs((s[n] + s[n + 8]) - (s[n + 4] + s[n + 12]));
      if (sr < 40) continue;
      for (let n = 0; n < 8; n++) { dr += Math.abs(s[n] - s[n + 8]); mean += s[n] + s[n + 8]; }
      const local = (g[p] + g[p - 1] + g[p + 1] + g[p - w] + g[p + w]) / 5;
      const v = sr - dr - 16 * Math.abs(mean / 16 - local);
      if (v > 0) { R[p] = v; if (v > top) top = v; }
    }
  }
  const out = [], least = Math.max(24, top * 0.07);
  for (let y = 6; y < h - 6; y++) {
    for (let x = 6, p = y * w + 6; x < w - 6; x++, p++) {
      const v = R[p];
      if (v < least) continue;
      let best = true;
      for (let dy = -4; dy <= 4 && best; dy++) for (let dx = -4; dx <= 4; dx++) {
        const q = R[p + dy * w + dx];
        if (q > v || (q === v && (dy < 0 || (dy === 0 && dx < 0)))) { best = false; break; }
      }
      if (best) out.push({ x, y, v });
    }
  }
  out.sort((a, b) => b.v - a.v);
  out.length = Math.min(out.length, limit);
  for (const c of out) refine(img, c);
  return out;
}

/** Sub-pixel: the point every nearby edge passes through (its gradient is square to the line towards it). */
function refine({ g, w, h }, c) {
  let { x, y } = c;
  for (let turn = 0; turn < 3; turn++) {
    const cx = Math.round(x), cy = Math.round(y);
    if (cx < 6 || cy < 6 || cx >= w - 6 || cy >= h - 6) return;
    let a = 0, b = 0, d = 0, u = 0, v = 0;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const p = (cy + j) * w + cx + i;
      const gx = (g[p + 1] - g[p - 1]) / 2, gy = (g[p + w] - g[p - w]) / 2;
      const k = Math.exp(-(i * i + j * j) / 18);
      const xx = k * gx * gx, xy = k * gx * gy, yy = k * gy * gy;
      a += xx; b += xy; d += yy;
      u += xx * (cx + i) + xy * (cy + j);
      v += xy * (cx + i) + yy * (cy + j);
    }
    const det = a * d - b * b;
    if (det < 1e-6) return;
    const nx = (d * u - b * v) / det, ny = (a * v - b * u) / det;
    if (Math.hypot(nx - c.x, ny - c.y) > 3) return;
    x = nx; y = ny;
  }
  c.x = x; c.y = y;
}

// ---------- from points to a board ----------

/** Is the step from a to b a border between two colours (and not a diagonal, or a line across one square)? */
function isEdge(img, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  let good = 0, sign = 0;
  for (const t of [0.3, 0.5, 0.7]) {
    const x = a.x + dx * t, y = a.y + dy * t;
    const d = bilinear(img, x - dy * 0.14, y + dx * 0.14) - bilinear(img, x + dy * 0.14, y - dx * 0.14);
    if (Math.abs(d) < 10) continue;
    const s = d > 0 ? 1 : -1;
    if (sign && s !== sign) return false;
    sign = s; good++;
  }
  return good >= 2;
}

/** Grow a lattice from a corner and two neighbours: Map "i,j" -> point index. */
function grow(pts, start, iu, iv) {
  const at = new Map([['0,0', start], ['1,0', iu], ['0,1', iv]]);
  const used = new Set([start, iu, iv]);
  const key = (i, j) => i + ',' + j;
  const get = (i, j) => { const k = at.get(key(i, j)); return k === undefined ? null : pts[k]; };
  const u0 = [pts[iu].x - pts[start].x, pts[iu].y - pts[start].y];
  const v0 = [pts[iv].x - pts[start].x, pts[iv].y - pts[start].y];
  // the local step along an axis, from the nearest known pair
  const step = (i, j, di, dj) => {
    for (const [ai, aj] of [[0, 0], [dj, di], [-dj, -di], [-di, -dj]]) {
      const p = get(i + ai, j + aj);
      if (!p) continue;
      const back = get(i + ai - di, j + aj - dj);
      if (back) return [p.x - back.x, p.y - back.y];
      const on = get(i + ai + di, j + aj + dj);
      if (on) return [on.x - p.x, on.y - p.y];
    }
    const base = di ? u0 : v0, s = di + dj;
    return [base[0] * s, base[1] * s];
  };
  const queue = [[0, 0], [1, 0], [0, 1]];
  for (let q = 0; q < queue.length && at.size < 120; q++) {
    const [i, j] = queue[q];
    const p = get(i, j);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const s = step(i, j, di, dj), len = Math.hypot(s[0], s[1]);
      for (const far of [1, 2]) {              // step over a corner a piece hides
        const ni = i + di * far, nj = j + dj * far;
        if (at.has(key(ni, nj))) break;
        const x = p.x + s[0] * far, y = p.y + s[1] * far;
        let best = -1, near = len * (far === 1 ? 0.22 : 0.3);
        for (let k = 0; k < pts.length; k++) {
          if (used.has(k)) continue;
          const d = Math.abs(pts[k].x - x) < near ? Math.hypot(pts[k].x - x, pts[k].y - y) : near;
          if (d < near) { near = d; best = k; }
        }
        if (best >= 0) { at.set(key(ni, nj), best); used.add(best); queue.push([ni, nj]); break; }
      }
    }
  }
  return at;
}

/** Lattices in the picture's saddle points, biggest first. */
function lattices(img, pts) {
  const found = [], taken = new Map();
  const reach = Math.max(img.w, img.h) / 5;
  for (let s = 0; s < Math.min(pts.length, 90) && found.length < 24; s++) {
    if ((taken.get(s) || 0) >= 2) continue;
    const p = pts[s];
    const near = [];
    for (let k = 0; k < pts.length; k++) {
      const d = Math.hypot(pts[k].x - p.x, pts[k].y - p.y);
      if (k !== s && d > 9 && d < reach) near.push([d, k]);
    }
    near.sort((a, b) => a[0] - b[0]);
    near.length = Math.min(near.length, 10);
    const edges = near.filter(([, k]) => isEdge(img, p, pts[k]));
    let best = null;
    for (let a = 0; a < edges.length && a < 3; a++) {
      const [du, ku] = edges[a];
      const ux = (pts[ku].x - p.x) / du, uy = (pts[ku].y - p.y) / du;
      for (const [dv, kv] of edges) {
        if (dv > du * 1.7 || dv < du * 0.6) continue;
        const vx = (pts[kv].x - p.x) / dv, vy = (pts[kv].y - p.y) / dv;
        if (Math.abs(ux * vx + uy * vy) > 0.5 || ux * vy - uy * vx <= 0) continue;   // square-ish, turning the same way
        const at = grow(pts, s, ku, kv);
        if (!best || at.size > best.size) best = at;
        break;
      }
    }
    if (best && best.size >= 6) {
      found.push(best);
      for (const k of best.values()) taken.set(k, (taken.get(k) || 0) + 1);
    }
  }
  found.sort((a, b) => b.size - a.size);
  return found.slice(0, 4);
}

/** The lattice's own perspective: lattice coordinates -> picture, outliers dropped, hidden corners picked up again. */
function fitLattice(pts, at) {
  let pairs = [...at].map(([k, p]) => [k.split(',').map(Number), [pts[p].x, pts[p].y]]);
  let H = null;
  for (let turn = 0; turn < 4; turn++) {
    if (pairs.length < 6) return null;
    H = homography(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
    if (!H) return null;
    const is = pairs.map((p) => p[0][0]), js = pairs.map((p) => p[0][1]);
    const i0 = Math.min(...is), i1 = Math.max(...is), j0 = Math.min(...js), j1 = Math.max(...js);
    if (i1 - i0 > 20 || j1 - j0 > 20) return null;
    const next = [], used = new Set();
    for (let j = j0 - 2; j <= j1 + 2; j++) for (let i = i0 - 2; i <= i1 + 2; i++) {
      const [x, y] = project(H, i, j), [nx, ny] = project(H, i + 0.5, j + 0.5);
      let near = Math.hypot(nx - x, ny - y) * 0.2, best = -1;
      for (let k = 0; k < pts.length; k++) {
        if (Math.abs(pts[k].x - x) >= near || used.has(k)) continue;
        const d = Math.hypot(pts[k].x - x, pts[k].y - y);
        if (d < near) { near = d; best = k; }
      }
      if (best >= 0) { used.add(best); next.push([[i, j], [pts[best].x, pts[best].y]]); }
    }
    pairs = next;
  }
  return H && { H, pairs };
}

// spots inside a square where its own colour usually shows, pieces or not
const SPOTS = [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88], [0.5, 0.07], [0.07, 0.5], [0.93, 0.5]];

function squareColour(img, H, x, y) {
  const v = [];
  for (const [a, b] of SPOTS) { const [px, py] = project(H, x + a, y + b); v.push(bilinear(img, px, py)); }
  v.sort((a, b) => a - b);
  return v[3];
}

/** How much the 8 x 8 window at (x0, y0) of the lattice alternates: share of neighbouring squares that differ the
 *  same way round, and which way (+1 when the window's top-left square is the light one). */
export function checkerScore(colours) {
  let plus = 0, minus = 0;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const a = colours[y * 8 + x], sign = (x + y) % 2 ? -1 : 1;
    for (const b of [x < 7 ? colours[y * 8 + x + 1] : null, y < 7 ? colours[y * 8 + x + 8] : null]) {
      if (b === null) continue;
      const d = (a - b) * sign;
      if (d > 7) plus++; else if (d < -7) minus++;
    }
  }
  return plus >= minus ? { share: plus / 112, parity: 1 } : { share: minus / 112, parity: -1 };
}

function bestWindow(img, fit) {
  const { H, pairs } = fit;
  const is = pairs.map((p) => p[0][0]), js = pairs.map((p) => p[0][1]);
  const i0 = Math.min(...is), i1 = Math.max(...is), j0 = Math.min(...js), j1 = Math.max(...js);
  const seen = new Map();
  const colour = (x, y) => {
    const k = x + ',' + y;
    let c = seen.get(k);
    if (c === undefined) {
      const [px, py] = project(H, x + 0.5, y + 0.5);
      c = px < -2 || py < -2 || px > img.w + 1 || py > img.h + 1 ? null : squareColour(img, H, x, y);
      seen.set(k, c);
    }
    return c;
  };
  let best = null;
  // the window's top-left outer corner is (x, y); its inner corners are x+1..x+7
  for (let y = Math.min(j0 - 1, j1 - 8); y <= Math.max(j0, j1 - 7); y++) {
    for (let x = Math.min(i0 - 1, i1 - 8); x <= Math.max(i0, i1 - 7); x++) {
      const corners = [[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8]].map(([a, b]) => project(H, a, b));
      const slack = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) / 16;
      if (corners.some(([a, b]) => a < -slack || b < -slack || a > img.w + slack || b > img.h + slack)) continue;
      const colours = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) colours.push(colour(x + c, y + r) ?? 0);
      const s = checkerScore(colours);
      const inside = pairs.filter(([[a, b]]) => a > x && a < x + 8 && b > y && b < y + 8).length;
      const score = s.share + 0.25 * inside / 49;
      if (!best || score > best.score) best = { score, share: s.share, parity: s.parity, inside, x, y, corners };
    }
  }
  if (!best) return null;
  // does the pattern go on past the board? Then this is a bigger grid (a cloth, a floor), not a chessboard
  const { x, y, parity } = best;
  let beyond = 0;
  for (const side of [0, 1, 2, 3]) {
    let goes = 0;
    for (let n = 0; n < 8; n++) {
      const [ox, oy, ix, iy] = side === 0 ? [x + n, y - 1, x + n, y] : side === 1 ? [x + 8, y + n, x + 7, y + n]
        : side === 2 ? [x + n, y + 8, x + n, y + 7] : [x - 1, y + n, x, y + n];
      const o = colour(ox, oy), i = colour(ix, iy);
      if (o === null || i === null) continue;
      const sign = ((ix - x + iy - y) % 2 ? -1 : 1) * parity;
      // the square past the edge has the other colour: the same size of step as inside, the right way round
      if ((i - o) * sign > 12) {
        const two = colour(2 * ox - ix, 2 * oy - iy);
        if (two !== null && (two - o) * sign > 12) goes++;
      }
    }
    if (goes >= 6) beyond++;
  }
  best.bigger = beyond >= 1;
  return best;
}

/** The chosen window again, fitted only to the meeting points inside it that agree: a badge, an arrow's tip or a
 *  letter near a corner of the grid would otherwise pull the whole board askew. */
function tighten(fit, win) {
  const inner = fit.pairs.filter(([[a, b]]) => a > win.x && a < win.x + 8 && b > win.y && b < win.y + 8);
  if (inner.length < 8) return win.corners;
  let keep = inner, H = fit.H;
  for (const limit of [0.12, 0.07, 0.045, 0.045]) {
    const [x0, y0] = project(H, win.x + 4, win.y + 4), [x1, y1] = project(H, win.x + 5, win.y + 4);
    const most = Math.max(0.8, Math.hypot(x1 - x0, y1 - y0) * limit);
    const next = inner.filter(([[a, b], [u, v]]) => { const [px, py] = project(H, a, b); return Math.hypot(px - u, py - v) <= most; });
    if (next.length < 8) break;
    keep = next;
    const again = homography(keep.map((p) => p[0]), keep.map((p) => p[1]));
    if (!again) break;
    H = again;
  }
  const { x, y } = win;
  return [[x, y], [x + 8, y], [x + 8, y + 8], [x, y + 8]].map(([a, b]) => project(H, a, b));
}

// ---------- the finder ----------

/** A lattice can come out any way round: corners in picture order (clockwise from the top-left one), and turned a
 *  quarter when that would make the top-left square dark (`parity` < 0 for the first corner given): a chessboard's
 *  is light from either side, so a dark one means the picture is on its side. */
export function upright(corners, parity) {
  let c = corners;
  const area = c.reduce((s, [x, y], i) => s + x * c[(i + 1) % 4][1] - c[(i + 1) % 4][0] * y, 0);
  if (area < 0) c = [c[0], c[3], c[2], c[1]];
  let k = 0, most = -2;
  for (let i = 0; i < 4; i++) {
    const dx = c[(i + 1) % 4][0] - c[i][0], dy = c[(i + 1) % 4][1] - c[i][1], cos = dx / (Math.hypot(dx, dy) || 1);
    if (cos > most) { most = cos; k = i; }
  }
  if ((parity < 0) !== (k % 2 === 1)) k = (k + 1) % 4;
  return [0, 1, 2, 3].map((i) => c[(k + i) % 4]);
}

const TRIES = [[640, 1], [640, 2.5], [1280, 1.5], [360, 1]];

/** Find the board. { corners, sure, share, points } in the picture's pixels, or null when nothing grid-like shows.
 *  `sure` false means: show the corners and let the person place them. */
export function findBoard(img) {
  let best = null;
  const made = new Map();
  for (const [side, sigma] of TRIES) {
    const size = Math.min(side, Math.max(img.width, img.height));
    let base = made.get(size);
    if (!base) made.set(size, base = grayOf(shrink(img, size)));
    const g = blur(base, sigma);
    const pts = saddles(g);
    for (const at of lattices(g, pts)) {
      const fit = fitLattice(pts, at);
      const win = fit && bestWindow(g, fit);
      if (!win) continue;
      const sure = win.share >= 0.82 && win.inside >= 12 && !win.bigger;
      const rank = (sure ? 10 : 0) + win.score;
      if (!best || rank > best.rank) {
        const fx = img.width / g.w, fy = img.height / g.h;
        const corners = upright(tighten(fit, win).map(([x, y]) => [x * fx, y * fy]), win.parity);
        best = { rank, sure, share: win.share, inside: win.inside, bigger: win.bigger, corners };
      }
    }
    if (best && best.sure && best.share > 0.93 && best.inside >= 20) break;
  }
  return best;
}

/** Is there a chessboard pattern between corners a person placed? The share of neighbouring squares that alternate. */
export function patternAt(img, corners) {
  const g = blur(grayOf(img), Math.max(0.7, Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) / 260));
  const H = homography([[0, 0], [8, 0], [8, 8], [0, 8]], corners);
  if (!H) return 0;
  const colours = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) colours.push(squareColour(g, H, x, y));
  return checkerScore(colours).share;
}
