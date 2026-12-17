"""Cyber's board: a dark circuit board, two greens, traces running square to square with pads."""
from lib import asset
from lib.paint import Flat, Path

from _chess import rng_for, ribbon

SQ = 128


@asset("board")
def board(ctx):
    c = ctx.canvas()
    pcb = c.layer("pcb")
    for r in range(8):
        for f in range(8):
            pcb.fill(Path.rect(f * SQ, r * SQ, (f + 1) * SQ, (r + 1) * SQ), Flat("pcb_2" if (r + f) % 2 == 0 else "pcb_0"))
    rng = rng_for("traces")
    for _ in range(46):
        x, y = rng.integers(0, 32) * 32 + 16, rng.integers(0, 32) * 32 + 16
        pts = [(x, y)]
        for _ in range(3):
            if rng.random() < 0.5:
                x += int(rng.choice([-1, 1]) * rng.integers(1, 4) * 32)
            else:
                y += int(rng.choice([-1, 1]) * rng.integers(1, 4) * 32)
            pts.append((x, y))
        for a, b in zip(pts, pts[1:]):
            seg = Path.smooth([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], closed=False)
            band = ribbon(seg, 3.0)
            if band is not None:
                pcb.fill(band, Flat("trace"), 0.55)
        for p in (pts[0], pts[-1]):
            pcb.fill(Path.ellipse(p, 6, 6), Flat("trace"), 0.7)
            pcb.fill(Path.ellipse(p, 2.4, 2.4), Flat("pcb_0"))
    return c
