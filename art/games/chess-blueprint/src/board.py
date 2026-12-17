"""Blueprint's board: two blues under a fine drafting grid (quarters of each square) and stronger
square lines, like drafting film."""
from lib import asset
from lib.paint import Flat, Path

SQ = 128


def line(x0, y0, x1, y1):
    return Path.smooth([(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2), (x1, y1)], closed=False)


@asset("board")
def board(ctx):
    c = ctx.canvas()
    paper = c.layer("paper")
    for r in range(8):
        for f in range(8):
            paper.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("bp_2" if (r + f) % 2 == 0 else "bp_0"))
    grid = c.layer("grid")
    for k in range(1, 32):
        w, op = (1.6, 0.4) if k % 4 == 0 else (0.8, 0.16)
        grid.stroke(line(k * 32, 0, k * 32, 1024), w, "line")
        grid.stroke(line(0, k * 32, 1024, k * 32), w, "line")
    grid.fill(Path.rect(0, 0, 1024, 1024), Flat("line"), 0.0)
    return c
