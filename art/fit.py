"""How a set's pieces sit in the app's square. cm-chessboard draws a sprite's 40-unit tile as one square,
so every piece is exported as a whole tile (TILE px for the 40 units, <image> at 0,0 40x40), fitted
per set from its built 256 px renders:

- one uniform scale per set, so its king's ink is KING_H of the square's height (the others follow,
  in proportion);
- a modest widening sx where a set is thin, or a narrowing where it is wide, so the king's ink is
  KING_W wide and the pawn's PAWN_W (a range each; sx = 1 when both already fit);
- a pixel set is fitted the same way while smooth and cut to its grid after (pixelate.py: the grid
  over the tile, cells as big as before); its contour is drawn over a cell wide (the theme), so it
  survives the cut wherever the cells fall;
- a common baseline: every piece's foot BASE_UP of the square above its bottom edge (clear of the
  coordinates), each piece centred on its own ink box.

Used by export_app.py (the sprites and the gallery tiles) and readcheck.py --built."""
import numpy as np
from PIL import Image

TILE = 272                   # px of an exported tile (40 units: about the old 256 px piece over 38 units)
KING_H = 0.90                # the king's ink height, a share of the square (Or: "the pieces look too small")
KING_W = (0.64, 0.68)        # the king's ink width (the coordinates are small, in the corners, under the pieces)
PAWN_W = (0.50, 0.54)        # the pawn's ink width
BASE_UP = 0.06               # the feet above the square's bottom edge
# a pixel set's cut moves an edge by up to half a cell (1.5% of the square): its fit aims inside the
# targets so the cut lands in them
TUNE = {"pixel": {"king_h": 0.885}}


def bbox(img):
    """The ink box (alpha over half): x0, y0, x1, y1 (inclusive), in the image's pixels."""
    ys, xs = np.nonzero(np.asarray(img)[..., 3] > 127)
    return int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())


def params(king, pawn, sid=None):
    """(s, sx, foot): px of tile per px of render, the extra widening, the render row the feet stand on."""
    tune = TUNE.get(sid, {})
    king_w, pawn_w = tune.get("king_w", KING_W), tune.get("pawn_w", PAWN_W)
    kx0, ky0, kx1, ky1 = bbox(king)
    px0, _, px1, _ = bbox(pawn)
    s = tune.get("king_h", KING_H) * TILE / (ky1 - ky0 + 1)
    kw, pw = (kx1 - kx0 + 1) * s / TILE, (px1 - px0 + 1) * s / TILE
    lo, hi = max(king_w[0] / kw, pawn_w[0] / pw), min(king_w[1] / kw, pawn_w[1] / pw)
    sx = min(max(1.0, lo), hi) if lo <= hi else (lo + hi) / 2
    return s, sx, ky1 + 1


CLASSIC_W = 0.84             # the classic family: its widest piece (the queen) fills this share of the square, nothing is widened


def classic_params(raw):
    """(s, sx, foot) for the classic family's 12 renders: the widest ink box fits CLASSIC_W of the tile; sx = 1 (the silhouettes are
    the diagram pieces', never stretched); the feet stand where the king's do."""
    widest = max(bbox(img)[2] - bbox(img)[0] + 1 for img in raw.values())
    return CLASSIC_W * TILE / widest, 1.0, bbox(raw["wk"])[3] + 1


def place(img, s, sx, foot):
    """The render (RGBA) placed in a TILE px tile: scaled (s * sx across, s up), centred on its ink box,
    its feet (render row `foot`) BASE_UP above the tile's bottom edge."""
    x0, _, x1, _ = bbox(img)
    cx = (x0 + x1 + 1) / 2
    bottom = (1 - BASE_UP) * TILE
    ax, ay = 1 / (s * sx), 1 / s                     # tile px -> render px
    coeffs = (ax, 0, cx - TILE / 2 * ax, 0, ay, foot - bottom * ay)
    out = img.convert("RGBa").transform((TILE, TILE), Image.AFFINE, coeffs, resample=Image.BICUBIC)
    return out.convert("RGBA")
