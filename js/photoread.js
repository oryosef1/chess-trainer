// "Position from a photo", from a picture to a position. No DOM: the worker, the page and Node tests all call it.
import { findBoard, patternAt, warpBoard, CELL, EDGE, SIDE } from './photogrid.js';
import { CLASSES, classify } from './photonet.js';
import { squareAt, blackAtBottom } from './photosquares.js';

export { squareAt, blackAtBottom, rotate180 } from './photosquares.js';

// how light the middle of a square is: a piece's own colour, mostly
function shade(board, i) {
  const n = SIDE * SIDE, seen = [], top = EDGE + (i >> 3) * CELL, left = EDGE + (i & 7) * CELL, m = CELL >> 2;
  for (let y = top + m; y < top + CELL - m; y++) for (let x = left + m; x < left + CELL - m; x++) {
    const k = y * SIDE + x;
    seen.push(0.299 * board[k] + 0.587 * board[n + k] + 0.114 * board[2 * n + k]);
  }
  return seen.sort((a, b) => a - b)[seen.length >> 1];
}

/** There is one king a side. Where the reading has two, or none, the likeliest other reading is taken. `cells` are
 *  changed in place; -> the squares the player should look at: the changed ones, and the king that stayed. A king and a queen of a set the network
 *  never saw are the pair it mixes up most, and one dark king can look like a light one. */
export function oneKingEach(cells, probs, shadeOf) {
  const changed = new Set();
  const put = (i, piece) => { cells[i] = piece; changed.add(i); };
  const all = (piece) => cells.flatMap((c, i) => (c === piece ? [i] : []));
  const p = (i, piece) => probs[i][CLASSES.indexOf(piece)];
  for (const [mine, theirs, darker] of [['bk', 'wk', 1], ['wk', 'bk', -1]]) {
    const two = all(theirs);   // two of one colour and none of the other: the darker (lighter) one changes side
    if (two.length >= 2 && !all(mine).length) put(two.sort((a, b) => darker * (shadeOf(a) - shadeOf(b)))[0], mine);
  }
  for (const king of ['wk', 'bk']) {
    const kings = all(king).sort((a, b) => p(b, king) - p(a, king));
    if (kings.length > 1) changed.add(kings[0]);   // which of them is the king is not certain either
    for (const i of kings.slice(1)) {
      let best = 0;
      CLASSES.forEach((c, k) => { if (c && !c.endsWith('k') && probs[i][k] > probs[i][best]) best = k; });
      // what else it could be, when the network says; else the piece that looks most like a king: the queen
      put(i, best && probs[i][best] > 0.02 ? CLASSES[best] : king[0] + 'q');
    }
    if (kings.length) continue;
    const queens = all(king[0] + 'q').sort((a, b) => p(b, king) - p(a, king));
    if (queens.length && p(queens[0], king) > 0.001) put(queens[0], king);
  }
  return changed;
}

/** Read the picture. Without `corners` the board is looked for; with them (placed by hand) it is read there.
 *  -> { status: 'ok', corners, pieces, unsure, blackBottom, cells, conf }  (cells and conf in picture order)
 *   | { status: 'corners', corners }   not sure where the board is (corners: a first guess, or null)
 *   | { status: 'noboard', corners }   no chequered board between the corners
 *   | { status: 'empty', corners }     a board with no piece on it */
export async function readPhoto(net, img, { corners = null, pause } = {}) {
  const found = corners ? null : findBoard(img);
  if (!corners) {
    if (!found || !found.sure) return { status: 'corners', corners: found?.corners ?? null };
    corners = found.corners;
  } else if (patternAt(img, corners) < 0.6) return { status: 'noboard', corners };

  const board = warpBoard(img, corners);
  if (!board) return { status: 'corners', corners: null };
  const probs = await classify(net, board, pause);
  const cells = [], conf = [];
  for (const p of probs) {
    let best = 0;
    for (let k = 1; k < p.length; k++) if (p[k] > p[best]) best = k;
    cells.push(CLASSES[best]);
    conf.push(p[best]);
  }
  const doubt = conf.filter((c) => c < 0.9).length;   // (not the line for marking a square, net.unsure)
  // the finder's own board, read with this much doubt, is more likely the wrong place than a hard picture
  if (found && doubt > 24) return { status: 'corners', corners };
  if (cells.every((c) => !c)) return { status: 'empty', corners };
  for (const i of oneKingEach(cells, probs, (i) => shade(board, i))) conf[i] = 0;
  const blackBottom = blackAtBottom(cells);
  const pieces = {}, unsure = [];
  cells.forEach((p, i) => {
    const sq = squareAt(i, blackBottom);
    if (p) pieces[sq] = p;
    if (conf[i] < net.unsure) unsure.push(sq);
  });
  return { status: 'ok', corners, pieces, unsure, blackBottom, cells, conf };
}
