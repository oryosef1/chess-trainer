"""Steampunk's board: iron plates, light and dark, each bevelled with a small flush rivet in every
corner (low and soft, so the plates stay quiet under the pieces and the arrows)."""
from lib import asset
from lib.paint import Flat, Mottle, Path, Shaded

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    plate = c.layer("plate")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            x, y = f * SQ, r * SQ
            sq = Path.rect(x, y, x + SQ, y + SQ)
            plate.fill(sq, Mottle(Flat("iron_3" if light else "iron_1"), "iron_2" if light else "iron_0", scale=6.0,
                                  threshold=0.6, strength=0.25, seed=r * 8 + f))
            plate.fill(sq.cut(sq.moved(4, 4)), Flat("iron_4" if light else "iron_2"), 0.7)
            plate.fill(sq.cut(sq.moved(-4, -4)), Flat("iron_0"), 0.7)
            for dx, dy in ((12, 12), (SQ - 12, 12), (12, SQ - 12), (SQ - 12, SQ - 12)):
                plate.fill(Path.ellipse((x + dx, y + dy), 4, 4), Shaded("iron", "dome", t0=0.35, t1=0.8) if light
                           else Shaded("iron", "dome", t0=0.1, t1=0.55))
    return c
