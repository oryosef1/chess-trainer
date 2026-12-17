"""Candy's board: pink and mint squares, each with soft diagonal cream stripes (a candy cane)."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    top = c.layer("candy")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            x, y = f * SQ, r * SQ
            sq = Path.rect(x, y, x + SQ, y + SQ)
            top.fill(sq, Flat("pink_1" if light else "mint_0"))
            for k in range(-2, 6):
                stripe = Path.poly([(x + k * 32, y + SQ), (x + k * 32 + 14, y + SQ), (x + k * 32 + 14 + SQ, y), (x + k * 32 + SQ, y)])
                top.fill(stripe.intersect(sq), Flat("van_3" if light else "mint_1"), 0.45)
    return c
