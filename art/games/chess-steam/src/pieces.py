"""Steampunk pieces: polished brass against dark oxidised copper, banded metal, rivets around every
collar. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Path, Shaded

from dataclasses import replace

from _chess import Style


def rivets(c, body, parts, outline, color, rng):
    hi = "brass_4" if color == "w" else "cop_4"
    for p, role, form in parts:
        if role != "accent" or form != "turn":
            continue
        x0, y0, x1, y1 = p.bounds
        if x1 - x0 < 30:
            continue
        y = (y0 + y1) / 2
        for k in range(5):
            x = x0 + (x1 - x0) * (0.14 + 0.18 * k)
            dot = Path.ellipse((x, y), 2.6, 2.6)
            body.fill(dot, Shaded("iron", "dome", t0=0.3, t1=1.0))
            body.fill(Path.ellipse((x - 0.8, y - 0.8), 0.9, 0.9), Flat(hi))


STEAM = Style(
    body={"w": ("brass", 0.0, 1.0), "b": ("cop", 0.0, 0.85)},
    accent=("iron", 0.1, 1.0),
    steps=4, soft=0.05,
    shine="gloss", shine_col={"brass": "brass_4", "cop": "cop_4", "iron": "iron_4"},
    extras=rivets,
    outline={"b": "cop_4"},              # a bright copper edge: Black reads on the dark plates too
    sx=1.24,
)

STEAM_C = replace(STEAM, body={"w": ("brass", 0.35, 1.0), "b": ("cop", 0.0, 0.3)}, detail_w=6.5)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: STEAM.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: STEAM_C.render(ctx, piece, col, "classic"))
