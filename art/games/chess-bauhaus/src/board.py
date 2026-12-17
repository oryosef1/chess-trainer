"""Bauhaus's board: two flat paper tones, nothing else."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    top = c.layer("paper")
    for r in range(8):
        for f in range(8):
            top.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("board_1" if (r + f) % 2 == 0 else "board_0"))
    return c
