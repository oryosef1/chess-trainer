"""Ocean's board: shallow and deep water, soft caustic light over both, a few bubbles."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    water = c.layer("water")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            water.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ),
                       Mottle(Flat("sea_2" if light else "sea_1"), "sea_3" if light else "sea_2", scale=44.0,
                              threshold=0.6, strength=0.22, seed=r * 8 + f))
    rng = rng_for("bubbles")
    for _ in range(26):
        x, y, rr = rng.uniform(0, 1024), rng.uniform(0, 1024), rng.uniform(3, 8)
        water.fill(Path.ellipse((x, y), rr, rr).cut(Path.ellipse((x + 1, y + 1), rr - 1.4, rr - 1.4)), Flat("sea_3"), 0.7)
    return c
