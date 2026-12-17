"""Jade's board: cream silk and indigo silk with a fine weave."""
from lib import asset
from lib.paint import Flat, Mottle, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    silk = c.layer("silk")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            silk.fill(sq, Mottle(Flat("silk_1" if light else "indigo_1"), "silk_0" if light else "indigo_0", scale=1.2,
                                 threshold=0.5, strength=0.4, seed=r * 8 + f))
    return c
