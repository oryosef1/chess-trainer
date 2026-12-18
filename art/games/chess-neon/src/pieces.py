"""Neon pieces: black glass bodies lit by their own edges, cyan (White) and hot pink (Black).
The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style

NEON = Style(
    body={"w": ("void", 0.1, 0.85), "b": ("void", 0.0, 0.6)},
    accent={"w": ("cyan", 0.3, 1.0), "b": ("pink", 0.3, 1.0)},
    shine="lacquer", shine_col={"void": "void_3", "cyan": "cyan_2", "pink": "pink_2"},
    outline={"w": "cyan_1", "b": "pink_1"},
    glow={"w": ("cyan_1", 3.0, 6.0), "b": ("pink_1", 3.0, 6.0)},
    sx=1.2,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: NEON.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: NEON.render(ctx, piece, col, "classic"))
