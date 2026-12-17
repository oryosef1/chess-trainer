"""Marble's board: Carrara and verde antico slabs, each with its own veins and a faint cloud."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for, veins

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    slab = c.layer("slab")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            base = Flat("carr_3" if light else "verde_1")
            slab.fill(sq, Mottle(base, "carr_2" if light else "verde_2", scale=70.0, threshold=0.5, strength=0.14, seed=r * 8 + f))
            veins(slab, sq, "carr_1" if light else "carr_3", rng_for("board", r, f), n=1, width=(1.6, 0.4),
                  opacity=0.28 if light else 0.22)
    return c
