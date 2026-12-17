"""Space's board: a starfield in two depths, a few bright stars with a soft glow."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    sky = c.layer("sky")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sky.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ),
                     Mottle(Flat("sky_3" if light else "sky_0"), "gal_2" if light else "sky_1", scale=60.0, threshold=0.55,
                            strength=0.35, seed=r * 8 + f))
    rng = rng_for("stars")
    stars = c.layer("stars")
    for _ in range(420):
        x, y = rng.uniform(0, 1024), rng.uniform(0, 1024)
        r = 0.8 if rng.random() < 0.9 else 1.6
        stars.fill(Path.ellipse((x, y), r, r), Flat("star"), float(rng.uniform(0.4, 1.0)))
    for _ in range(14):
        stars.glow((rng.uniform(0, 1024), rng.uniform(0, 1024)), 10, "star", 0.5)
    return c
