"""Comic pieces: pop art. Flat two-step fills, thick black ink, halftone dots on the shaded side;
yellow against blue, red trim. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Path

from _chess import Style


def halftone(c, body, parts, outline, color, rng):
    x0, y0, x1, y1 = outline.bounds
    dots = None
    step = 7.0
    y = y0
    row = 0
    while y < y1:
        x = x0 + (step / 2 if row % 2 else 0)
        while x < x1:
            t = (x - x0) / max(x1 - x0, 1)                    # dots grow toward the shaded right side
            r = 2.6 * max(0.0, (t - 0.45) / 0.55)
            if r > 0.5:
                d = Path.ellipse((x, y), r, r)
                dots = d if dots is None else dots.union(d)
            x += step
        y += step * 0.87
        row += 1
    if dots is not None:
        body.fill(dots.intersect(outline), Flat("yel_0" if color == "w" else "blue_0"), 0.9)


COMIC = Style(
    body={"w": ("yel", 0.3, 1.0), "b": ("blue", 0.0, 0.8)},
    accent=("red", 0.1, 1.0),
    steps=2, soft=0.0,
    shine="gloss", shine_col={"yel": "yel_3", "blue": "blue_3", "red": "red_2"},
    extras=halftone,
    sx=1.3, sy=0.97, knight_sx=1.06,
    eye="cartoon", eye_white="yel_3",
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: COMIC.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: COMIC.render(ctx, piece, col, "classic"))
