"""Ink Wash's board: rice paper, the dark squares a pale grey wash, a fine fibre in both, and a few
cherry petals fallen on it."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    paper = c.layer("paper")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            base = Mottle(Flat("paper_1" if light else "wash_1"), "wash_2" if light else "wash_0", scale=36.0,
                          threshold=0.55, strength=0.25, seed=r * 8 + f)
            paper.fill(sq, Mottle(base, "paper_0" if light else "wash_0", scale=1.1, threshold=0.6, strength=0.25, seed=40 + r * 8 + f))
    rng = rng_for("petals")
    for _ in range(9):
        x, y, a = rng.uniform(20, 1004), rng.uniform(20, 1004), float(rng.uniform(0, 180))
        petal = Path.smooth([(x - 9, y), (x, y - 5), (x + 9, y), (x, y + 5)], closed=True).rotated(a, (x, y))
        paper.fill(petal, Flat("sak_1"), 0.75)
    return c
