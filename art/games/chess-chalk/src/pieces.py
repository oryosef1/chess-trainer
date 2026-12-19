"""Chalk pieces: white chalk against pastel pink chalk, grainy fills where the slate shows through,
a wobbling chalk line. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Mottle

from dataclasses import replace

from _chess import Style


def grain(role, form, color, p):
    return Mottle(p, "slate_2", scale=1.3, threshold=0.58, strength=0.75, seed=5 if color == "w" else 9)


def grain_calm(role, form, color, p):
    """Less grain inside the classic silhouettes, so their thin details survive."""
    return Mottle(p, "slate_2", scale=1.6, threshold=0.78, strength=0.3, seed=5 if color == "w" else 9)


CHALK = Style(
    body={"w": ("chalk", 0.2, 1.0), "b": ("pink", 0.0, 1.0)},
    shine=None, seams=True,
    outline={"w": "chalk_2", "b": "pink_2"},
    texture=grain,
    sx=1.22,
)

CHALK_C = replace(CHALK, texture=None, body={"w": ("chalk", 0.8, 1.0), "b": ("pink", 0.0, 0.0)}, outline={"w": "chalk_2", "b": "pink_2"}, detail_w=6.5)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: CHALK.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: CHALK_C.render(ctx, piece, col, "classic"))
