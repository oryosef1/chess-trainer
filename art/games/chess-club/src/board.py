"""Club Night's board: billiard felt, light and dark squares of the same cloth, a fine nap of
fibres and a soft cloud in the dye; no lines between squares (a tournament board)."""
from lib import asset
from lib.paint import Flat, Mottle, Path

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    cloth = c.layer("cloth")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            base = Flat("felt_4" if light else "felt_2")
            cloud = Mottle(base, "felt_3", scale=70.0, threshold=0.5, strength=0.07, seed=r * 8 + f)
            nap = Mottle(cloud, "felt_5" if light else "felt_1", scale=1.3, threshold=0.5, strength=0.3, seed=100 + r * 8 + f)
            cloth.fill(sq, nap)
    return c
