"""Pixel's board: light and dark wood squares with a two-tone pixel grain, cut to a grid at export."""
from lib import asset
from lib.paint import Flat, Mottle, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    top = c.layer("wood")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            top.fill(sq, Mottle(Flat("wood_3" if light else "wood_1"), "wood_2" if light else "wood_0", scale=14.0,
                                threshold=0.68, strength=1.0, seed=r * 8 + f))
    return c
