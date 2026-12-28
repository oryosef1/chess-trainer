// "Position from a photo": which square is which. Pure: the set-up screen, the reader and Node tests all use it.
const FILES = 'abcdefgh';

/** The square that image cell `i` (0 = the picture's top-left, reading order) is, given who sits at the bottom. */
export function squareAt(i, blackBottom) {
  const r = i >> 3, c = i & 7;
  return blackBottom ? FILES[7 - c] + (r + 1) : FILES[c] + (8 - r);
}

/** Which side is at the bottom, from the pieces: each side's pawns and king sit mostly on its own half.
 *  `cells` are 64 piece codes in image order. When the pieces do not say, White is taken to be at the bottom. */
export function blackAtBottom(cells) {
  const at = { w: [0, 0], b: [0, 0] };
  cells.forEach((p, i) => {
    if (!p) return;
    const k = p[1] === 'p' ? 2 : p[1] === 'k' ? 1.5 : 0.5;
    at[p[0]][0] += k * (i >> 3);
    at[p[0]][1] += k;
  });
  if (!at.w[1] || !at.b[1]) return false;
  return at.w[0] / at.w[1] - at.b[0] / at.b[1] < -0.4;   // White's pieces clearly higher up the picture
}

/** A square seen from the other side of the board. */
export const turned = (sq) => FILES[7 - FILES.indexOf(sq[0])] + (9 - Number(sq[1]));

/** The pieces turned by half a turn: what the picture shows if it was taken from the other side. */
export const rotate180 = (map) => Object.fromEntries(Object.entries(map).map(([sq, v]) => [turned(sq), v]));
