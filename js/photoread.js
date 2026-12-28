// "Position from a photo", from a picture to a position. No DOM: the worker, the page and Node tests all call it.
import { findBoard, patternAt, warpBoard } from './photogrid.js';
import { CLASSES, classify } from './photonet.js';
import { squareAt, blackAtBottom } from './photosquares.js';

export { squareAt, blackAtBottom, rotate180 } from './photosquares.js';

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
  const doubt = conf.filter((c) => c < net.unsure).length;
  // the finder's own board, read with this much doubt, is more likely the wrong place than a hard picture
  if (found && doubt > 24) return { status: 'corners', corners };
  if (cells.every((c) => !c)) return { status: 'empty', corners };
  const blackBottom = blackAtBottom(cells);
  const pieces = {}, unsure = [];
  cells.forEach((p, i) => {
    const sq = squareAt(i, blackBottom);
    if (p) pieces[sq] = p;
    if (conf[i] < net.unsure) unsure.push(sq);
  });
  return { status: 'ok', corners, pieces, unsure, blackBottom, cells, conf };
}
