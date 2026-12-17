"""Arcade's board: glossy tiles on a grout grid, each a rounded square with a hard bevel (a lit
top-left rim, a shaded bottom-right), like a toy set's play mat."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128
GAP = 3.0
BEVEL = 6.0


@asset("board")
def board(ctx):
    c = ctx.canvas()
    mat = c.layer("mat")
    mat.fill(Path.rect(0, 0, 8 * SQ, 8 * SQ), Flat("sky_2"))
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            x, y = f * SQ, r * SQ
            tile = Path.rect(x + GAP, y + GAP, x + SQ - GAP, y + SQ - GAP, radius=14)
            mat.fill(tile, Flat("sky_3" if light else "sky_1"))
            mat.fill(tile.cut(tile.moved(BEVEL, BEVEL)), Flat("snow_4" if light else "sky_2"), 0.9)
            mat.fill(tile.cut(tile.moved(-BEVEL, -BEVEL)), Flat("sky_2" if light else "sky_0"), 0.9)
    return c
