"""Cyber pieces: pale chrome with acid-green neon edges against holographic purple with magenta
neon edges. Shared geometry (art/shared/_chess.py)."""
from lib import asset

from _chess import Style

CYBER = Style(
    body={"w": ("chr", 0.1, 1.0), "b": ("holo", 0.0, 1.0)},
    accent={"w": ("acid", 0.2, 1.0), "b": ("mag", 0.0, 1.0)},
    steps=3, soft=0.03,
    shine="gloss", shine_col={"chr": "chr_3", "holo": "holo_3", "acid": "acid_2", "mag": "mag_1"},
    outline={"w": "acid_0", "b": "mag_0"},
    glow={"w": ("acid_1", 2.0, 6.0), "b": ("mag_1", 2.0, 6.0)},
    sx=1.24, knight_sx=1.02,             # the knight about 1.1 x the king's ink (its glow widens the king more)
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: CYBER.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: CYBER.render(ctx, piece, col, "classic"))
