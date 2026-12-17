"""Glass's board: warm sand, light and dark, crossed by soft bright caustics."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for, veins

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    sand = c.layer("sand")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            sand.fill(sq, Mottle(Flat("sand_2" if light else "sand_0"), "sand_1" if light else "smoke_3", scale=1.5,
                                 threshold=0.55, strength=0.25, seed=r * 8 + f))
    light_ = c.layer("caustics")
    full = Path.rect(0, 0, 8 * SQ, 8 * SQ)
    light_.fill(full, Mottle(Flat("sand_3"), "clear_3", scale=26.0, threshold=0.64, strength=1.0, seed=11), 0.22)
    light_.blur(3.0)
    return c
