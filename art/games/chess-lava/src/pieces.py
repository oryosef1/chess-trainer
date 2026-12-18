"""Lava pieces: White is molten magma, glowing, a few charred flakes low on it; Black is obsidian split by
cracks of light. The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
import numpy as np

from lib import asset
from lib.paint import Flat, Path

from _chess import Style, union, veins

FLAKES = 9                   # White's crust flakes per piece, on its lower body and base only


def crust(body, parts, outline, rng):
    """White's crust: a few small charred flakes on the turned lower half (the body and the foot), never
    on a head, a ball, a crown or the knight's head."""
    turned = [p for p, role, form in parts if form == "turn" and role != "accent"]
    if not turned:
        return
    x0, y0, x1, y1 = outline.bounds
    low = union(turned).intersect(Path.rect(x0, y0 + (y1 - y0) * 0.5, x1, y1))
    lx0, ly0, lx1, ly1 = low.bounds
    for _ in range(FLAKES):
        x, y = rng.uniform(lx0, lx1), rng.uniform(ly0, ly1)
        r = float(rng.uniform(1.6, 3.2))
        flake = Path.blob((x, y), r * 1.3, r, rng, lumpiness=0.3, lobes=4).intersect(low)
        body.fill(flake, Flat("char"), 0.85)


def cracks(c, body, parts, outline, color, rng):
    if color == "w":
        crust(body, parts, outline, rng)
        return
    seed = int(rng.integers(1 << 30))
    branch = 0.0 if any(form == "ball" for _, _, form in parts) else 1.0      # the pawn: one crack, never a Y
    glow = c.layer("crackglow")
    veins(glow, outline, "magma_2", np.random.default_rng(seed), n=1, width=(7.0, 3.0), opacity=0.8, branch=branch)
    glow.blur(4.0)
    veins(body, outline, "magma_4", np.random.default_rng(seed), n=1, width=(2.4, 0.8), opacity=1.0, branch=branch)


LAVA = Style(
    body={"w": ("magma", 0.3, 1.0), "b": ("obs", 0.0, 0.8)},
    accent={"w": ("magma", 0.5, 1.0), "b": ("magma", 0.2, 0.8)},
    shine="lacquer", shine_col={"obs": "obs_4", "magma": "magma_5"},
    glow={"w": ("magma_2", 2.0, 7.0), "b": ("magma_2", 1.4, 5.0)},
    outline={"b": "magma_2"},            # obsidian edged in lava light: Black reads on both basalt squares
    mane_ink={"b": "magma_0"},           # the mane's edge low, not a bright stripe
    extras=cracks,
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: LAVA.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: LAVA.render(ctx, piece, col, "classic"))
