"""Gold & Silver's board: deep red velvet, two tones, a soft nap."""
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
            nap = Mottle(Flat("velvet_3" if light else "velvet_1"), "velvet_2" if light else "velvet_0", scale=1.4,
                         threshold=0.5, strength=0.35, seed=r * 8 + f)
            cloth.fill(sq, Mottle(nap, "velvet_2" if light else "velvet_0", scale=60.0, threshold=0.5, strength=0.12, seed=99 + r * 8 + f))
    return c
