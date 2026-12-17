"""The move-label badges: a shape per label (a gem, a shield, a star, a stop sign...), its colour
domed a little toward the key light, a white sticker edge, a white symbol. Read at 20-40 px:
the shape must say the label before the symbol does."""
import math

from lib import asset
from lib.paint import Flat, Path, Shaded, text_paths

C = 48.0
FACE = "alegreya-sans-medium"


def poly_round(points, tension=0.18):
    """A polygon with softened corners: each corner cut by a short smooth turn."""
    out = []
    n = len(points)
    for i in range(n):
        (x0, y0), (x1, y1), (x2, y2) = points[i - 1], points[i], points[(i + 1) % n]
        out += [(x1 + (x0 - x1) * tension, y1 + (y0 - y1) * tension), (x1, y1), (x1 + (x2 - x1) * tension, y1 + (y2 - y1) * tension)]
    return Path.smooth(out, closed=True, tension=0.5)


def regular(n, r, rot=0.0, cx=C, cy=C):
    return [(cx + r * math.cos(rot + 2 * math.pi * k / n), cy + r * math.sin(rot + 2 * math.pi * k / n)) for k in range(n)]


def star(r_out=44, r_in=20):
    pts = []
    for k in range(10):
        r = r_out if k % 2 == 0 else r_in
        a = -math.pi / 2 + math.pi * k / 5
        pts.append((C + r * math.cos(a), C + 3 + r * math.sin(a)))
    return poly_round(pts, 0.12)


SHAPES = {
    "brilliant": lambda: poly_round([(26, 10), (70, 10), (90, 36), (48, 90), (6, 36)], 0.14),
    "great": lambda: poly_round([(48, 5), (86, 17), (82, 56), (48, 91), (14, 56), (10, 17)], 0.16),
    "best": star,
    "excellent": lambda: Path.ellipse((C, C), 42, 42),
    "good": lambda: Path.ellipse((C, C), 42, 42),
    "book": lambda: Path.superellipse((C, C), 42, 42, n=4.5),
    "forced": lambda: Path.ellipse((C, C), 42, 42),
    "inaccuracy": lambda: Path.superellipse((C, C), 42, 42, n=4.5),
    "mistake": lambda: poly_round([(48, 5), (92, 86), (4, 86)], 0.2),
    "miss": lambda: poly_round(regular(6, 44, math.pi / 6), 0.14),
    "blunder": lambda: poly_round(regular(8, 45, math.pi / 8), 0.1),
}

TEXT = {"brilliant": ("!!", 54, -4), "great": ("!", 58, 0), "inaccuracy": ("?!", 56, 0), "mistake": ("?", 54, 14),
        "blunder": ("??", 56, 0)}


def glyphs(text, size, dy=0.0):
    """The text as one path, centred on the badge (dy moves it down)."""
    parts = [p.moved(x, 0) for p, x in text_paths(FACE, text, size)]
    u = parts[0]
    for p in parts[1:]:
        u = u.union(p)
    x0, y0, x1, y1 = u.bounds
    return u.moved(C - (x0 + x1) / 2, C - (y0 + y1) / 2 + dy)


def seg(a, b):
    """A straight open line (smooth paths need three points)."""
    return Path.smooth([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], closed=False)


def strokes(kind):
    """Drawn symbols: open paths stroked in white."""
    if kind == "excellent":
        return [Path.smooth([(28, 50), (42, 63), (68, 33)], closed=False, tension=0.1)]
    if kind == "good":
        return [seg((C, 28), (C, 68)), seg((28, C), (68, C))]
    if kind == "forced":
        return [seg((26, C), (66, C)),
                Path.smooth([(52, 33), (68, C), (52, 63)], closed=False, tension=0.05)]
    if kind == "miss":
        return [seg((32, 32), (62, 62)), seg((62, 32), (32, 62))]
    return []


def book():
    """An open book: two pages meeting at the spine."""
    left = Path.poly([(22, 34), (46, 40), (46, 70), (22, 64)])
    right = Path.poly([(50, 40), (74, 34), (74, 64), (50, 70)])
    return left.union(right)


def badge(ctx, label):
    c = ctx.canvas()
    b = c.layer("badge")
    shape = SHAPES[label]()
    b.fill(shape, Shaded(label if label != "forced" else "good", "dome", t0=0.25, t1=0.95))
    if label == "brilliant":                                   # the gem's girdle
        b.ink(Path.smooth([(8, 36), (48, 40), (88, 36)], closed=False), inner=True, color="brilliant_0")
    sym = c.layer("symbol")
    if label in TEXT:
        text, size, dy = TEXT[label]
        g = glyphs(text, size, dy)
        shade = (label if label != "forced" else "good") + "_0"
        sym.fill(g.moved(1.6, 2.0), Flat(shade), 0.7)             # a drop shadow keeps it crisp on the light top
        for dx in (-0.8, 0.0, 0.8):                                # a little weight: the face is a medium
            sym.fill(g.moved(dx, 0), Flat("ring"))
    elif label == "book":
        sym.fill(book(), Flat("ring"))
    elif label == "best":
        sym.fill(Path.ellipse((C - 9, C - 6), 6, 5), Flat("best_2"), 0.8)  # a glint on the star
    for s in strokes(label):
        sym.stroke(s, 8.0, "ring")
    b.ink(shape)
    return c


for _label in SHAPES:
    asset(_label)(lambda ctx, label=_label: badge(ctx, label))
