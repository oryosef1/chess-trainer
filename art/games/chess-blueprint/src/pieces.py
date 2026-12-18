"""Blueprint pieces: technical drawings. White is hollow (a faint white wash under white lines),
Black is filled navy; every line white and even. Shared geometry (art/shared/_chess.py)."""
from lib import asset

from dataclasses import replace

from _chess import Style

BP = Style(
    body={"w": ("bp", 0.6, 0.9), "b": ("navy", 0.2, 1.0)},
    flat=True, shine=None,
    outline={"w": "line", "b": "line"},
    eye="ink",
    sx=1.22,
)

BP_C = replace(BP, body={"w": ("bp", 0.6, 0.9), "b": ("navy", 0.0, 0.5)}, detail_w=6.5)     # the classic silhouettes: Black a deeper navy, so it stands off the blue squares


def render(ctx, piece, col, family="studio"):
    st = BP_C if family == "classic" else BP
    st.opacity = 0.6 if col == "w" else 1.0              # White: drawn film, solid enough not to look ghostly
    return st.render(ctx, piece, col, family)


for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: render(ctx, piece, col, "classic"))
