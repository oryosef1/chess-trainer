"""Pixel pieces: drawn smooth in three hard steps with a heavy contour, cut to a 32 px grid with the
theme's palette at export (art/export_app.py PIXEL). Shared geometry (art/shared/_chess.py)."""
from lib import asset

from dataclasses import replace

from _chess import Style

PIXEL = Style(
    body={"w": ("cream", 0.1, 1.0), "b": ("plum", 0.0, 1.0)},
    accent=("gold", 0.0, 1.0),
    steps=3, soft=0.0,
    shine=None, seams=False,
    rim={"b": "plum_3"},
    sx=1.3, sy=0.98, knight_sx=1.04,
)

PIXEL_C = replace(PIXEL, body={"w": ("cream", 0.6, 1.0), "b": ("plum", 0.0, 0.45)}, detail_w=9.0)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: PIXEL.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: PIXEL_C.render(ctx, piece, col, "classic"))
