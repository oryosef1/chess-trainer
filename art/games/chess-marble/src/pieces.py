"""Marble pieces: Carrara (grey veins) and Nero Marquina (white veins), gold collars, polished.
The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
from lib import asset

from _chess import Style, veins


def veined(c, body, parts, outline, color, rng):
    for p, role, _ in parts:
        if role == "accent":
            continue
        veins(body, p, "carr_1" if color == "w" else "vein_w", rng, n=1, width=(1.6, 0.4), opacity=0.45 if color == "w" else 0.42)


MARBLE = Style(
    body={"w": ("carr", 0.1, 1.0), "b": ("nero", 0.0, 0.45)},     # Nero kept dark: it never matches the green squares
    accent=("gold", 0.05, 1.0),
    shine="lacquer", shine_col={"carr": "carr_4", "nero": "nero_4", "gold": "gold_3"},
    rim={"b": "nero_4"},
    mane_ink={"b": "nero_3"},            # the mane's edge low, not a pale stripe
    outline={"b": "carr_0"},             # a polished grey edge on Nero: it reads on the green squares too
    extras=veined,
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: MARBLE.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: MARBLE.render(ctx, piece, col, "classic"))
