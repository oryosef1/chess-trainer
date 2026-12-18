"""Arcade pieces: chunky vinyl-toy Staunton, snow and navy, gold royals, cel shaded with a gloss
stripe. The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style

ARCADE = Style(
    body={"w": ("snow", 0.0, 1.0), "b": ("navy", 0.0, 0.5)},
    accent=("gold", 0.05, 1.0),
    steps=2, soft=0.06,
    shine="gloss",
    shine_col={"snow": "snow_4", "navy": "navy_4", "gold": "gold_3"},
    rim={"b": "navy_3"},
    sx=1.4, sy=0.93, knight_sx=1.12,
    eye="cartoon", eye_white="snow_4",
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: ARCADE.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: ARCADE.render(ctx, piece, col, "classic"))
