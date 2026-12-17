"""Lava's board: basalt squares, light and dark, seamed with glowing lava along the edges and a few
cracks of light across the dark ones."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import rng_for, veins

SQ = 128


def line(x0, y0, x1, y1):
    return Path.smooth([(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2), (x1, y1)], closed=False)


@asset("board")
def board(ctx):
    c = ctx.canvas()
    rock = c.layer("rock")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
            rock.fill(sq, Mottle(Flat("bas_2" if light else "bas_0"), "bas_3" if light else "bas_1", scale=9.0,
                                 threshold=0.55, strength=0.5, seed=r * 8 + f))
    halo = c.layer("halo")
    lines = [line(k * SQ, 0, k * SQ, 8 * SQ) for k in range(1, 8)] + [line(0, k * SQ, 8 * SQ, k * SQ) for k in range(1, 8)]
    for ln in lines:
        halo.stroke(ln, 7.0, "magma_1")
    for r in range(8):
        for f in range(8):
            if (r + f) % 2 == 1 and rng_for("crack", r, f).random() < 0.35:
                sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
                veins(halo, sq, "magma_1", rng_for("crack-path", r, f), n=1, width=(6.0, 2.0), opacity=0.8, branch=0.6)
    halo.blur(5.0)
    seam = c.layer("seam")
    for ln in lines:
        seam.stroke(ln, 1.8, "magma_3")
    for r in range(8):
        for f in range(8):
            if (r + f) % 2 == 1 and rng_for("crack", r, f).random() < 0.35:
                sq = Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ)
                veins(seam, sq, "magma_3", rng_for("crack-path", r, f), n=1, width=(2.0, 0.6), opacity=0.9, branch=0.6)
    return c
