// "Position from a photo": the grid maths, the perspective fix, which side is at the bottom, and the reader on a few
// pictures drawn from the app's own art (tools/photo-train/fixtures.py writes them and their answers).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { homography, project, warpBoard, findBoard, patternAt, upright, SIDE, EDGE, CELL } from '../js/photogrid.js';
import { readNet, features, together, patchOf, CLASSES, PATCH } from '../js/photonet.js';
import { readPhoto, oneKingEach } from '../js/photoread.js';
import { squareAt, blackAtBottom, rotate180, turned } from '../js/photosquares.js';

const here = (p) => new URL(p, import.meta.url);
const truth = JSON.parse(readFileSync(here('./fixtures/photo/truth.json')));
const WEIGHTS = here('../models/photo/squares-v1.bin');
const file = readFileSync(WEIGHTS);
const net = readNet(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));

// enough of a PNG reader for the fixtures: 8 bit, not interlaced, RGB, RGBA or a palette
function png(name) {
  const b = readFileSync(here(`./fixtures/photo/${name}.png`));
  let at = 8, width = 0, height = 0, type = 0, palette = null;
  const data = [];
  while (at < b.length) {
    const n = b.readUInt32BE(at), tag = b.toString('ascii', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + n);
    if (tag === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); assert.equal(body[8], 8); type = body[9]; assert.equal(body[12], 0); }
    if (tag === 'PLTE') palette = body;
    if (tag === 'IDAT') data.push(body);
    at += 12 + n;
  }
  const bpp = type === 6 ? 4 : type === 2 ? 3 : 1, row = width * bpp;
  const raw = inflateSync(Buffer.concat(data)), px = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    for (let x = 0; x < row; x++) {
      const i = y * row + x, a = x >= bpp ? px[i - bpp] : 0, u = y ? px[i - row] : 0, c = y && x >= bpp ? px[i - row - bpp] : 0;
      let guess = 0;
      if (filter === 1) guess = a;
      else if (filter === 2) guess = u;
      else if (filter === 3) guess = (a + u) >> 1;
      else if (filter === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); guess = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      px[i] = (raw[y * (row + 1) + 1 + x] + guess) & 255;
    }
  }
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const from = type === 3 ? palette : px, k = type === 3 ? px[i] * 3 : i * bpp;
    out.set([from[k], from[k + 1], from[k + 2], 255], i * 4);
  }
  return { data: out, width, height };
}

const off = (got, want) => Math.max(...got.map((p, i) => Math.hypot(p[0] - want[i][0], p[1] - want[i][1])));
const squareOf = (c) => Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) / 8;

test('a homography takes the four corners where they are told to go', () => {
  const from = [[0, 0], [8, 0], [8, 8], [0, 8]], to = [[62, 128], [398, 104], [430, 470], [40, 452]];
  const H = homography(from, to);
  from.forEach(([x, y], i) => {
    const [u, v] = project(H, x, y);
    assert.ok(Math.hypot(u - to[i][0], v - to[i][1]) < 1e-6);
  });
  // lines stay lines: the middle of the board is where the diagonals cross
  const [mx, my] = project(H, 4, 4);
  const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  assert.ok(Math.abs(cross(to[0], to[2], [mx, my])) < 1e-4);
  assert.ok(Math.abs(cross(to[1], to[3], [mx, my])) < 1e-4);
});

test('the straightened board keeps each square in its place', () => {
  const width = 320, height = 320, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([(x / 40 | 0) * 30, (y / 40 | 0) * 30, 0, 255], (y * width + x) * 4);
  const board = warpBoard({ data, width, height }, [[0, 0], [320, 0], [320, 320], [0, 320]]);
  for (const [c, r] of [[0, 0], [7, 0], [3, 5], [7, 7]]) {
    const i = (EDGE + r * CELL + CELL / 2) * SIDE + EDGE + c * CELL + CELL / 2;
    assert.ok(Math.abs(board[i] - c * 30) <= 1 && Math.abs(board[SIDE * SIDE + i] - r * 30) <= 1);
  }
});

test('corners are put in order: top left first, then round as a clock goes', () => {
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  for (const shuffled of [square, [square[2], square[3], square[0], square[1]], [square[0], square[3], square[2], square[1]]]) {
    assert.deepEqual(upright(shuffled, 1), square);
  }
});

test('squares, the side at the bottom and half a turn', () => {
  assert.equal(squareAt(0, false), 'a8');
  assert.equal(squareAt(63, false), 'h1');
  assert.equal(squareAt(0, true), 'h1');
  assert.equal(squareAt(63, true), 'a8');
  assert.equal(turned('a1'), 'h8');
  assert.deepEqual(rotate180({ e2: 'wp', g8: 'bn' }), { d7: 'wp', b1: 'bn' });
  const cells = new Array(64).fill('');
  cells[4] = 'bk'; cells[12] = 'bp'; cells[52] = 'wp'; cells[60] = 'wk';
  assert.equal(blackAtBottom(cells), false);
  assert.equal(blackAtBottom([...cells].reverse()), true);
  assert.equal(blackAtBottom(new Array(64).fill('')), false);
});

test('one king a side: the other reading is taken, and those squares are pointed out', () => {
  // what the network said of the few squares with something on them; every other square is surely empty
  const read = (said) => {
    const cells = new Array(64).fill(''), probs = cells.map(() => CLASSES.map((c) => (c ? 0 : 1)));
    for (const [i, odds] of Object.entries(said)) {
      probs[i] = CLASSES.map((c) => odds[c] || 0);
      cells[i] = Object.keys(odds).sort((a, b) => odds[b] - odds[a])[0];
    }
    return { cells, probs };
  };
  const fix = (said, shade = () => 128) => {
    const r = read(said);
    const changed = [...oneKingEach(r.cells, r.probs, shade)].sort((a, b) => a - b);
    return [Object.fromEntries(Object.keys(said).map((i) => [i, r.cells[i]])), changed];
  };
  assert.deepEqual(fix({ 4: { bk: 0.99 }, 60: { wk: 0.99 } }), [{ 4: 'bk', 60: 'wk' }, []]);
  // two white kings: the less likely one is the queen it looks like, and both are to be looked at
  assert.deepEqual(fix({ 4: { bk: 1 }, 59: { wk: 0.9 }, 60: { wk: 0.99 } }), [{ 4: 'bk', 59: 'wq', 60: 'wk' }, [59, 60]]);
  // ... or what the network itself thinks it may be
  assert.deepEqual(fix({ 4: { bk: 1 }, 59: { wk: 0.6, wb: 0.3 }, 60: { wk: 0.99 } })[0][59], 'wb');
  // two white kings and no black one: the darker of the two is black
  assert.deepEqual(fix({ 4: { wk: 0.9 }, 60: { wk: 0.99 } }, (i) => (i === 4 ? 40 : 220)), [{ 4: 'bk', 60: 'wk' }, [4]]);
  // no king at all on a side: its likeliest queen is taken for it, if it could be one
  assert.deepEqual(fix({ 4: { bk: 1 }, 59: { wq: 0.99, wk: 0.01 } }), [{ 4: 'bk', 59: 'wk' }, [59]]);
  assert.deepEqual(fix({ 4: { bk: 1 }, 59: { wq: 1 } }), [{ 4: 'bk', 59: 'wq' }, []]);
});

test('the board is found in a screenshot and in a tilted photo, and not on a page of text', () => {
  for (const name of ['screen', 'black', 'photo']) {
    const found = findBoard(png(name));
    assert.ok(found?.sure, name);
    assert.ok(off(found.corners, truth[name].corners) < squareOf(truth[name].corners) * 0.15, `${name}: ${off(found.corners, truth[name].corners)}`);
  }
  assert.ok(!findBoard(png('text'))?.sure);
  assert.ok(patternAt(png('screen'), truth.screen.corners) > 0.6);
});

test('the pictures are read as they were drawn', async () => {
  for (const name of ['screen', 'black', 'photo']) {
    const res = await readPhoto(net, png(name));
    assert.equal(res.status, 'ok', name);
    assert.deepEqual(res.pieces, truth[name].pieces, name);
    assert.equal(res.blackBottom, truth[name].black, name);
  }
});

test('a square that cannot be read well is pointed out', async () => {
  const res = await readPhoto(net, png('doubt'));
  assert.equal(res.status, 'ok');
  assert.ok(res.unsure.length >= 1 && res.unsure.length <= 16, String(res.unsure));
  // whatever is wrong there is among the squares pointed out
  const squares = new Set([...Object.keys(res.pieces), ...Object.keys(truth.doubt.pieces)]);
  for (const sq of squares) if (res.pieces[sq] !== truth.doubt.pieces[sq]) assert.ok(res.unsure.includes(sq), sq);
});

test('a picture without a position is not filled in', async () => {
  assert.equal((await readPhoto(net, png('empty'))).status, 'empty');
  const text = png('text');
  assert.equal((await readPhoto(net, text)).status, 'corners');
  assert.equal((await readPhoto(net, text, { corners: [[30, 30], [330, 30], [330, 450], [30, 450]] })).status, 'noboard');
});

test('the JavaScript network gives the numbers the trained one gave', () => {
  const { squares } = JSON.parse(readFileSync(here('./fixtures/photo/check.json')));
  assert.equal(squares.length, 64);
  // one made-up board of blocky squares (8 x 8 colours each, drawn up to the input's size)
  const inputs = squares.map((c) => {
    const rgb = Buffer.from(c.rgb, 'base64'), input = new Float32Array(3 * PATCH * PATCH), k = 1 / (c.std + 0.05);
    for (let ch = 0; ch < 3; ch++) for (let y = 0; y < PATCH; y++) for (let x = 0; x < PATCH; x++) {
      input[ch * PATCH * PATCH + y * PATCH + x] = (rgb[((y >> 2) * 8 + (x >> 2)) * 3 + ch] / 255 - c.mean) * k;
    }
    return input;
  });
  const got = together(net, inputs.map((x) => features(net, x)));
  got.forEach((row, sq) => {
    assert.equal(row.length, CLASSES.length);
    row.forEach((v, i) => assert.ok(Math.abs(v - squares[sq].logits[i]) < 0.02, `square ${sq}, class ${i}: ${v} against ${squares[sq].logits[i]}`));
  });
  // and the cut-out of a square reads the right place of the straightened board
  const board = new Uint8Array(3 * SIDE * SIDE);
  board[(2 * CELL) * SIDE + 3 * CELL] = 255;   // the first pixel of square (row 2, column 3)'s input
  assert.ok(patchOf(board, 2 * 8 + 3, { mean: 0, std: 0.95 })[0] > 0.99);
});

test('the weight file is small and fetched only when it is needed', () => {
  assert.ok(statSync(WEIGHTS).size <= 300 * 1024, `${statSync(WEIGHTS).size} bytes`);
  const sw = readFileSync(here('../sw.js'), 'utf8'), page = readFileSync(here('../index.html'), 'utf8');
  assert.doesNotMatch(sw, /squares-v1\.bin'/);
  assert.doesNotMatch(page, /models\/photo/);
  assert.match(sw, /models\\\/\(\?:maia1[^\n]*photo[^\n]*cacheFirstModels/);
});
