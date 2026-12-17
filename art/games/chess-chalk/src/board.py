"""Chalk's board: two slates, each with a soft cloud of chalk dust where it was wiped."""
from lib import asset
from lib.paint import Flat, Mottle, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    slate = c.layer("slate")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            slate.fill(sq, Mottle(Flat("slate_3" if light else "slate_1"), "chalk_0", scale=90.0, threshold=0.55,
                                  strength=0.07, seed=r * 8 + f))
    return c
