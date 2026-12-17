"""Neon's board: violet and near-black squares (far enough apart to read at a glance) and a faint
glowing grid between them (a synthwave floor)."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


def line(x0, y0, x1, y1):
    return Path.smooth([(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2), (x1, y1)], closed=False)


@asset("board")
def board(ctx):
    c = ctx.canvas()
    floor = c.layer("floor")
    for r in range(8):
        for f in range(8):
            floor.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("grid_2" if (r + f) % 2 == 0 else "grid_0"))
    halo = c.layer("halo")
    lines = [line(k * SQ, 0, k * SQ, 8 * SQ) for k in range(1, 8)] + [line(0, k * SQ, 8 * SQ, k * SQ) for k in range(1, 8)]
    for ln in lines:
        halo.stroke(ln, 6.0, "pink_0")
    halo.blur(5.0)
    grid = c.layer("grid")
    for ln in lines:
        grid.stroke(ln, 1.6, "pink_1")
    grid.fill(Path.rect(0, 0, 1, 1), Flat("pink_1"), 0.0)
    return c
