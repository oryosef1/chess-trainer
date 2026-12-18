"""Ocean pieces: pearl, softly iridescent (pink and blue blushes in its light), against the deep sea
with glowing plankton dots. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import Style


def nacre(role, form, color, p):
    if color == "w":
        return Mottle(Mottle(p, "iris_p", scale=30.0, threshold=0.55, strength=0.45, seed=1), "iris_b", scale=24.0,
                      threshold=0.6, strength=0.4, seed=2)
    return p


def plankton(c, body, parts, outline, color, rng):
    if color != "b":
        return
    x0, y0, x1, y1 = outline.bounds
    glow = c.layer("plankton")
    for _ in range(int((x1 - x0) * (y1 - y0) / 900)):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        body.fill(Path.ellipse((x, y), 1.4, 1.4).intersect(outline), Flat("plank"), 0.9)
    glow.fill(outline, Flat("plank"), 0.0)


OCEAN = Style(
    body={"w": ("pearl", 0.1, 1.0), "b": ("deep", 0.0, 1.0)},
    shine="gloss", shine_col={"pearl": "pearl_3", "deep": "deep_3"},
    rim={"b": "plank"},
    texture=nacre, extras=plankton,
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: OCEAN.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: OCEAN.render(ctx, piece, col, "classic"))
