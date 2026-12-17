"""Ice's board: frosted pale ice and deep blue ice, a fine frost on each, a crack now and then."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for, veins

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    sheet = c.layer("sheet")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            base = Mottle(Flat("ice_2" if light else "ice_0"), "ice_3" if light else "ice_1", scale=50.0, threshold=0.5,
                          strength=0.3, seed=r * 8 + f)
            sheet.fill(sq, Mottle(base, "frost" if light else "ice_2", scale=1.8, threshold=0.6, strength=0.25, seed=50 + r * 8 + f))
            if rng_for("ice", r, f).random() < 0.3:
                veins(sheet, sq, "frost" if not light else "ice_1", rng_for("icev", r, f), n=1, width=(1.4, 0.4), opacity=0.45)
    return c
