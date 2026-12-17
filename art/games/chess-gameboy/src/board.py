"""Game Boy's board: the two light greens, plain, as the handheld drew it."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    top = c.layer("lcd")
    for r in range(8):
        for f in range(8):
            top.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("gb_3" if (r + f) % 2 == 0 else "gb_2"))
    return c
