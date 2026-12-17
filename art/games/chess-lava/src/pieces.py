"""Lava pieces: White is molten magma under a broken dark crust, glowing; Black is obsidian split by
cracks of light. The geometry is shared (art/shared/_chess.py); this file is the set's paint."""
import numpy as np

from lib import asset
from lib.paint import Mottle

from _chess import Style, veins


def crust(role, form, color, p):
    if color == "w" and role != "accent":
        return Mottle(p, "obs_2", scale=22.0, threshold=0.68, strength=0.8, seed=7)
    return p


def cracks(c, body, parts, outline, color, rng):
    if color != "b":
        return
    seed = int(rng.integers(1 << 30))
    glow = c.layer("crackglow")
    veins(glow, outline, "magma_2", np.random.default_rng(seed), n=1, width=(7.0, 3.0), opacity=0.8, branch=1.0)
    glow.blur(4.0)
    veins(body, outline, "magma_4", np.random.default_rng(seed), n=1, width=(2.4, 0.8), opacity=1.0, branch=1.0)


LAVA = Style(
    body={"w": ("magma", 0.3, 1.0), "b": ("obs", 0.0, 0.8)},
    accent={"w": ("magma", 0.5, 1.0), "b": ("magma", 0.2, 0.8)},
    shine="lacquer", shine_col={"obs": "obs_4", "magma": "magma_5"},
    glow={"w": ("magma_2", 2.0, 7.0), "b": ("magma_2", 1.4, 5.0)},
    outline={"b": "magma_2"},            # obsidian edged in lava light: Black reads on both basalt squares
    texture=crust, extras=cracks,
    sx=1.22,
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: LAVA.render(ctx, piece, col))
