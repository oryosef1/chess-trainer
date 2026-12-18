"""Ink Wash pieces: sumi-e. White is rice paper with a grey wash at the edge, Black is ink thinning
toward its edge with a brushed grain; a tapering, wobbling brush line; cherry pink on the royals.
Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Mottle

from _chess import Style


def brush(role, form, color, p):
    if role == "accent":
        return p
    return Mottle(p, "wash_1" if color == "w" else "sumi_3", scale=2.0, threshold=0.62, strength=0.3, seed=12)


INK = Style(
    body={"w": ("wash", 0.25, 1.0), "b": ("sumi", 0.0, 0.7)},
    accent=("sak", 0.0, 1.0),
    shine=None, seams=True,
    texture=brush,
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: INK.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: INK.render(ctx, piece, col, "classic"))
