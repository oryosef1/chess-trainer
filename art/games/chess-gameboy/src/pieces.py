"""Game Boy pieces: four greens, hard steps, a heavy contour; cut to a pixel grid at export.
Shared geometry (art/shared/_chess.py)."""
from lib import asset

from _chess import Style

GB = Style(
    body={"w": ("gb", 1.0, 1.0), "b": ("gb", 0.0, 0.34)},          # White filled lighter than the light square
    steps=2, soft=0.0,
    shine=None, seams=False, inner=False,
    rim={"b": "gb_2"},
    sx=1.32, sy=0.98, knight_sx=1.04,
    detail=False,                        # no fine marks on a 28 px grid: the knight keeps its eye and its mane line
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: GB.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: GB.render(ctx, piece, col, "classic"))
