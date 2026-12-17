"""Halloween's board: violet and near-black squares, faint cobwebs in the board's corners (threads
drawn thin and see-through, so they never read as lines across a square), a faint mist."""
import math

from lib import asset
from lib.paint import Flat, Mottle, Path

from _chess import ribbon

SQ = 128
THREAD = 0.15                # a web thread's opacity


def thread(layer, path, w):
    band = ribbon(path, w)
    if band is not None:
        layer.fill(band, Flat("web"), THREAD)


def web(layer, cx, cy, ax, ay, r):
    """A corner cobweb: spokes from the corner, sagging threads between them."""
    spokes = [math.radians(a) for a in (0, 18, 36, 54, 72, 90)]
    for a in spokes:
        thread(layer, Path.smooth([(cx, cy), (cx + ax * r * 0.5 * math.cos(a), cy + ay * r * 0.5 * math.sin(a)),
                                   (cx + ax * r * math.cos(a), cy + ay * r * math.sin(a))], closed=False), 1.2)
    for k in (0.35, 0.6, 0.85):
        for a, b in zip(spokes, spokes[1:]):
            m = (a + b) / 2
            thread(layer, Path.smooth([(cx + ax * r * k * math.cos(a), cy + ay * r * k * math.sin(a)),
                                       (cx + ax * r * k * 0.9 * math.cos(m), cy + ay * r * k * 0.9 * math.sin(m)),
                                       (cx + ax * r * k * math.cos(b), cy + ay * r * k * math.sin(b))], closed=False), 1.0)


@asset("board")
def board(ctx):
    c = ctx.canvas()
    floor = c.layer("floor")
    for r in range(8):
        for f in range(8):
            light = (r + f) % 2 == 0
            floor.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ),
                       Mottle(Flat("night_2" if light else "night_0"), "witch_3" if light else "witch_1", scale=50.0,
                              threshold=0.55, strength=0.3, seed=r * 8 + f))
    webs = c.layer("webs")
    web(webs, 0, 0, 1, 1, 150)
    web(webs, 1024, 1024, -1, -1, 150)
    web(webs, 1024, 0, -1, 1, 110)
    webs.fill(Path.rect(0, 0, 1, 1), Flat("web"), 0.0)
    return c
