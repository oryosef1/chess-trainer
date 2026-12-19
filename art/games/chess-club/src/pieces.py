"""Club Night pieces: tournament Staunton in boxwood and ebony, brass on the royals, lacquered.
The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style

CLUB = Style(
    body={"w": ("box", 0.04, 0.96), "b": ("ebony", 0.0, 0.8)},
    accent=("brass", 0.1, 1.0),
    shine="lacquer",
    shine_col={"box": "box_5", "ebony": "ebony_4", "brass": "brass_4"},
    rim={"b": "ebony_4"},
    sx=1.2,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: CLUB.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: CLUB.render(ctx, piece, col, "classic"))
