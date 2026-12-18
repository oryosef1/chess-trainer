"""Gold & Silver pieces: polished chrome trimmed in gold against polished gold trimmed in chrome,
mirror metal as five hard bands of reflection and a white glint.
The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style

METAL = Style(
    body={"w": ("chrome", 0.0, 1.0), "b": ("gold", 0.0, 1.0)},
    accent={"w": ("gold", 0.1, 1.0), "b": ("chrome", 0.1, 1.0)},
    steps=5, soft=0.04,
    shine="gloss", shine_col={"chrome": "chrome_5", "gold": "gold_5"},
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: METAL.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: METAL.render(ctx, piece, col, "classic"))
