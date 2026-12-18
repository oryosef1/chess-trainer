"""Blueprint's board: two blues under a fine drafting grid (quarters of each square) and stronger
square lines, like drafting film."""
from lib import asset
from lib.paint import Flat, Path

from _chess import ribbon

SQ = 128


def line(x0, y0, x1, y1):
    return Path.smooth([(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2), (x1, y1)], closed=False)


@asset("board")
def board(ctx):
    c = ctx.canvas()
    paper = c.layer("paper")
    for r in range(8):
        for f in range(8):
            paper.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("bp_sq" if (r + f) % 2 == 0 else "bp_0"))
    grid = c.layer("grid")
    for k in range(1, 32):
        w, op = (1.6, 0.6) if k % 4 == 0 else (0.8, 0.32)          # square lines, then the fine quarters
        for ln in (line(k * 32, 0, k * 32, 1024), line(0, k * 32, 1024, k * 32)):
            grid.fill(ribbon(ln, w), Flat("line"), op)
    return c
