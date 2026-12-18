"""Candy pieces: vanilla cream with rainbow sprinkles against glossy cherry with white sprinkles;
a dark berry contour and a big soft gloss. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Path

from dataclasses import replace

from _chess import Style

RAINBOW = ["spr_b", "spr_y", "spr_g", "spr_p", "cherry_2"]


def sprinkles(c, body, parts, outline, color, rng):
    x0, y0, x1, y1 = outline.bounds
    n = int((x1 - x0) * (y1 - y0) / 330)
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        rod = Path.rect(x - 5, y - 1.6, x + 5, y + 1.6, radius=1.6).rotated(float(rng.uniform(0, 180)), (x, y))
        col = RAINBOW[int(rng.integers(len(RAINBOW)))] if color == "w" else ("van_3" if rng.random() < 0.7 else "spr_y")
        body.fill(rod.intersect(outline), Flat(col))


CANDY = Style(
    body={"w": ("van", 0.1, 1.0), "b": ("cherry", 0.05, 0.85)},
    shine="gloss", shine_col={"van": "van_3", "cherry": "cherry_4"},
    extras=sprinkles,
    sx=1.3, sy=0.96, knight_sx=1.06,
    eye="cartoon", eye_white="van_3",
)


def sprinkles_calm(c, body, parts, outline, color, rng):
    """The classic silhouettes have thin parts (the slit, the mane, the points): a quarter of the sprinkles, smaller, and none on the crowded top third."""
    x0, y0, x1, y1 = outline.bounds
    n = int((x1 - x0) * (y1 - y0) / 1500)
    for _ in range(n):
        x, y = rng.uniform(x0, x1), rng.uniform(y0 + (y1 - y0) * 0.45, y1)
        rod = Path.rect(x - 3.6, y - 1.2, x + 3.6, y + 1.2, radius=1.2).rotated(float(rng.uniform(0, 180)), (x, y))
        col = RAINBOW[int(rng.integers(len(RAINBOW)))] if color == "w" else ("van_3" if rng.random() < 0.7 else "spr_y")
        body.fill(rod.intersect(outline), Flat(col))


CANDY_C = replace(CANDY, extras=sprinkles_calm, body={"w": ("van", 0.3, 1.0), "b": ("cherry", 0.0, 0.6)}, outline={"w": "cherry_0", "b": "cherry_0"}, outline_w=4.5, detail_w=6.5)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: CANDY.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: CANDY_C.render(ctx, piece, col, "classic"))
