"""Jade & Coral pieces: pale celadon jade with cloudy inclusions against deep red coral, gold
collars, polished. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Mottle

from dataclasses import replace

from _chess import Style


def stone(role, form, color, p):
    if role == "accent":
        return p
    if color == "w":
        return Mottle(p, "jade_3", scale=22.0, threshold=0.6, strength=0.4, seed=4)
    return Mottle(p, "coral_1", scale=3.0, threshold=0.66, strength=0.35, seed=8)


JADE = Style(
    body={"w": ("jade", 0.0, 1.0), "b": ("coral", 0.0, 0.85)},
    accent=("gold", 0.05, 1.0),
    shine="lacquer", shine_col={"jade": "jade_3", "coral": "coral_4", "gold": "gold_3"},
    texture=stone,
    outline={"b": "coral_3"},            # a lighter coral edge: Black reads on the indigo squares too
    sx=1.22,
)

JADE_C = replace(JADE, body={"w": ("jade", 0.35, 1.0), "b": ("coral", 0.0, 0.55)}, detail_w=6.5)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: JADE.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: JADE_C.render(ctx, piece, col, "classic"))
