"""Comic's board: cream and cyan squares printed in a halftone dot screen."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    ink = c.layer("print")
    dots_l = dots_d = None
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            ink.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("cream_1" if light else "cyan_1"))
    for yy in range(0, 1024, 16):
        for xx in range(0, 1024, 16):
            x, y = xx + (8 if (yy // 16) % 2 else 0), yy + 8
            light = ((y // SQ) + (x // SQ)) % 2 == 0
            d = Path.ellipse((x, y), 2.6, 2.6)
            if light:
                dots_l = d if dots_l is None else dots_l.union(d)
            else:
                dots_d = d if dots_d is None else dots_d.union(d)
    ink.fill(dots_l, Flat("cream_0"))
    ink.fill(dots_d, Flat("cyan_0"))
    return c
