"""Study pieces: flat diagram Staunton in paper and graphite, one hard shade step, no shine.
The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style

STUDY = Style(
    body={"w": ("paper", 0.25, 1.0), "b": ("graph", 0.0, 0.7)},
    accent=None,
    steps=2, soft=0.01,
    shine=None,
    sx=1.25, knight_sx=1.05,
    seams=True, inner=True,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: STUDY.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: STUDY.render(ctx, piece, col, "classic"))
