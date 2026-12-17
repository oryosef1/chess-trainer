"""Lava's board: basalt squares, warm ash and near-black, far enough apart to read at a glance. No
glowing grid: the lava shows only as a few thin cracks, each kept inside its dark square and low,
a dim ember line under a faint warmth, so nothing on the board competes with the pieces or a move
arrow (art/readcheck.py)."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for, veins

SQ = 128
CRACKS = 0.3                 # the share of dark squares with a crack


@asset("board")
def board(ctx):
    c = ctx.canvas()
    rock = c.layer("rock")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            rock.fill(sq, Mottle(Flat("bas_3" if light else "bas_0"), "bas_4" if light else "bas_1", scale=9.0,
                                 threshold=0.55, strength=0.45, seed=r * 8 + f))
    cracked = [(r, f) for r in range(8) for f in range(8) if (r + f) % 2 == 1 and rng_for("crack", r, f).random() < CRACKS]
    warmth = c.layer("warmth")
    for r, f in cracked:
        inner = Path.rect(f * SQ + 14, r * SQ + 14, (f + 1) * SQ - 14, (r + 1) * SQ - 14)
        veins(warmth, inner, "magma_1", rng_for("crack-path", r, f), n=1, width=(7.0, 3.0), opacity=0.35, branch=0.5)
    warmth.blur(5.0)
    ember = c.layer("ember")
    for r, f in cracked:
        inner = Path.rect(f * SQ + 14, r * SQ + 14, (f + 1) * SQ - 14, (r + 1) * SQ - 14)
        veins(ember, inner, "magma_1", rng_for("crack-path", r, f), n=1, width=(1.6, 0.5), opacity=0.55, branch=0.5)
    return c
