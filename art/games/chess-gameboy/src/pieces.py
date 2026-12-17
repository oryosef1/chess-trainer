"""Game Boy pieces: four greens, hard steps, a heavy contour; cut to a pixel grid at export.
Shared geometry (art/shared/_chess.py)."""
from lib import asset

from _chess import Style

GB = Style(
    body={"w": ("gb", 0.45, 1.0), "b": ("gb", 0.0, 0.45)},
    steps=2, soft=0.0,
    shine=None, seams=False, inner=False,
    rim={"b": "gb_2"},
    sx=1.32, sy=0.98, knight_sx=1.08,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: GB.render(ctx, piece, col))
