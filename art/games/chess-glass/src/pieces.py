"""Glass pieces: clear glass against smoked glass, both see-through, a hard white glint and a bright
rim on the lit edge. Shared geometry (art/shared/_chess.py)."""
from lib import asset

from _chess import Style

GLASS = Style(
    body={"w": ("clear", 0.15, 1.0), "b": ("smoke", 0.0, 0.9)},
    shine="gloss", shine_col={"clear": "clear_3", "smoke": "clear_2"},
    rim={"w": "clear_3", "b": "smoke_3"},
    sx=1.22,
)


def render(ctx, piece, col, family="studio"):
    GLASS.opacity = 0.72 if col == "w" else 0.82
    return GLASS.render(ctx, piece, col, family)


for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: render(ctx, piece, col, "classic"))
