"""The chess sets' shared drawing: Staunton geometry once, painted per set by a Style.

Every piece is turned work seen from the side: a stack of lathe parts, each a profile r(y) spun
around the centre line (a vertical cylinder to the light), with domes for balls and heads. The
knight's head is carved: a closed smooth path. Geometry returns parts tagged with a role (body,
accent, mane) and a form (turn, dome, ball, head, mane, flat); a Style turns roles into paint, adds
its shine, rim and ink. A ball (the pawn's head) is scaled uniformly, so it stays round in a widened
set. The piece stands on the canvas's bottom edge (y = BASE), centred on CX, drawn for a 256 x 256
canvas. Linked into each chess game's src/ as _chess.py (art/shared is the one copy)."""
from dataclasses import dataclass, field

import zlib

import numpy as np

from lib.paint import Flat, Path, Shaded

CX = 128.0
BASE = 246.0
MANE_SHADE = 0.22          # how much darker than the head the mane is painted (a share of the ramp's range)
KNIGHT_SCALE = 0.89        # the horse about its neck's foot: about 1.13 x the king's ink, the ear well under the cross


# ---- curves -------------------------------------------------------------------------------------

def _pchip(xs, ys, x):
    """Monotone cubic through (xs, ys) (Fritsch-Carlson): no overshoot between knots."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    h = np.diff(xs)
    d = np.diff(ys) / h
    m = np.zeros_like(ys)
    m[0], m[-1] = d[0], d[-1]
    for k in range(1, len(xs) - 1):
        if d[k - 1] * d[k] > 0:
            w1, w2 = 2 * h[k] + h[k - 1], h[k] + 2 * h[k - 1]
            m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2)
    t = (x - xs[i]) / h[i]
    h00, h10, h01, h11 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2
    return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]


def lathe(knots, step=0.5):
    """A turned part: knots (y, r) top to bottom, r the half width; the sides follow a monotone
    cubic through them and the top and bottom close straight."""
    ys = np.array([k[0] for k in knots], float)
    rs = np.array([k[1] for k in knots], float)
    yy = np.arange(ys[0], ys[-1] + 1e-6, step)
    rr = np.maximum(_pchip(ys, rs, yy), 0.0)
    right = [(CX + r, y) for y, r in zip(yy, rr)]
    left = [(CX - r, y) for y, r in zip(yy[::-1], rr[::-1])]
    return Path.poly(right + left)


def disc(y0, y1, r, round_=0.55):
    """A collar or a bead: a flattened superellipse ring between y0 and y1."""
    return Path.superellipse((CX, (y0 + y1) / 2), r, (y1 - y0) / 2, n=2.0 + 3.0 * (1 - round_))


def seam(y, r, sag=2.5):
    """A groove line across a turned part, sagging a little (the near side of a ring)."""
    return Path.smooth([(CX - r, y), (CX, y + sag), (CX + r, y)], closed=False)


def union(paths):
    u = paths[0]
    for p in paths[1:]:
        u = u.union(p)
    return u


def ribbon(path, w0, w1=None):
    """A band of width w0 (tapering to w1) along an open path: a vein, a crack, a stripe."""
    pts, normals, _ = path.sample(1.0)
    if len(pts) < 2:
        return None
    t = np.linspace(0, 1, len(pts))[:, None]
    w = (w0 + ((w0 if w1 is None else w1) - w0) * t) / 2
    left, right = pts + normals * w, pts - normals * w
    return Path.poly([tuple(p) for p in left] + [tuple(p) for p in right[::-1]])


def wander(rng, x0, y0, x1, y1, steps=6, jitter=14.0):
    """A random wandering open path from (x0, y0) to (x1, y1)."""
    pts = [(x0, y0)]
    for k in range(1, steps):
        t = k / steps
        pts.append((x0 + (x1 - x0) * t + rng.normal(0, jitter * 0.4), y0 + (y1 - y0) * t + rng.normal(0, jitter)))
    pts.append((x1, y1))
    return Path.smooth(pts, closed=False, tension=0.5)


def clipped(band, clip):
    """band inside clip; a band that crosses itself can defeat the path op: then it is filled
    unclipped (the caller's clip is the canvas or a square, where that is harmless)."""
    try:
        return band.intersect(clip)
    except RuntimeError:
        return band


def veins(layer, clip, color, rng, n=3, width=(2.4, 0.6), opacity=0.7, branch=0.5):
    """Marble veins or lava cracks: n wandering bands across the clip's bounds, a few short
    branches, each clipped to the shape."""
    x0, y0, x1, y1 = clip.bounds
    w, h = x1 - x0, y1 - y0
    for _ in range(n):
        a = (x0 - 4, y0 + h * rng.uniform(0.05, 0.95))
        b = (x1 + 4, y0 + h * rng.uniform(0.05, 0.95))
        main = wander(rng, *a, *b, steps=7, jitter=max(h, w) * 0.08)
        band = ribbon(main, *width)
        if band is not None:
            layer.fill(clipped(band, clip), Flat(color), opacity)
        if rng.random() < branch:
            pts, _, _ = main.sample(4.0)
            s = pts[rng.integers(len(pts) // 4, max(len(pts) // 4 + 1, 3 * len(pts) // 4))]
            twig = wander(rng, float(s[0]), float(s[1]), float(s[0] + rng.uniform(-0.3, 0.3) * w),
                          float(s[1] + rng.uniform(0.15, 0.4) * h * rng.choice([-1, 1])), steps=4, jitter=6.0)
            band = ribbon(twig, width[0] * 0.6, width[1])
            if band is not None:
                layer.fill(clipped(band, clip), Flat(color), opacity * 0.85)


def rng_for(*keys):
    return np.random.default_rng(zlib.crc32("|".join(map(str, keys)).encode()))


# ---- geometry: (path, role, form) parts bottom to top, seams, marks ------------------------------

@dataclass
class Shape:
    parts: list
    seams: list = field(default_factory=list)
    marks: list = field(default_factory=list)      # (path, "fill" | "line" | "eye" | "dot" | "detail"): a dot or a
                                                   # detail line is dropped by a style without fine detail
    wide: bool = True                              # turned pieces take the style's widening


def foot(r, top):
    """The foot every piece stands on, turned in one piece: a collar, a groove, a bead, a groove,
    the plinth."""
    knots = [(top, 0.70 * r), (top + 5, 0.84 * r), (top + 11, 0.84 * r), (top + 15, 0.73 * r), (top + 19, 0.90 * r),
             (top + 27, 0.92 * r), (top + 31, 0.85 * r), (top + 35, r), (BASE - 3, r), (BASE, 0.96 * r)]
    return lathe(knots), [seam(top + 15, 0.73 * r), seam(top + 31, 0.85 * r)]


def king():
    f, seams = foot(68.0, 194.0)                       # the broadest foot: the king is never the skinny piece
    cross = Path.rect(CX - 6, 6, CX + 6, 46, radius=2).union(Path.rect(CX - 17, 15, CX + 17, 27, radius=2))
    return Shape([(f, "body", "turn"), (lathe([(92, 21), (120, 19), (160, 26), (186, 37), (198, 44)]), "body", "turn"),
                  (disc(178, 194, 44), "accent", "turn"), (lathe([(46, 30), (58, 27), (74, 20), (86, 18)]), "body", "turn"),
                  (disc(84, 98, 33), "accent", "turn"), (disc(42, 52, 32), "body", "turn"), (cross, "accent", "flat")], seams)


def queen():
    f, seams = foot(66.0, 194.0)
    points = [(Path.ellipse((CX + dx, 50 - abs(dx) * 0.12), 6.5, 6.5), "accent", "dome") for dx in (-28, -14, 0, 14, 28)]
    return Shape([(f, "body", "turn"), (lathe([(96, 19), (124, 18), (162, 25), (186, 35), (198, 43)]), "body", "turn"),
                  (disc(178, 192, 42), "accent", "turn"), (lathe([(52, 31), (62, 27), (78, 19), (92, 17)]), "body", "turn"),
                  (disc(88, 100, 31), "accent", "turn"), (lathe([(36, 8), (42, 16), (50, 22), (54, 22)]), "body", "turn")]
                 + points + [(Path.ellipse((CX, 30), 9, 9), "accent", "dome")], seams)


def bishop():
    f, seams = foot(56.0, 198.0)
    mitre = Path.smooth([(CX, 34), (CX + 15, 52), (CX + 25, 76), (CX + 22, 98), (CX + 12, 112), (CX - 12, 112),
                         (CX - 22, 98), (CX - 25, 76), (CX - 15, 52)], closed=True, tension=0.5)
    mitre = mitre.cut(Path.poly([(CX + 2, 58), (CX + 26, 76), (CX + 26, 84), (CX - 2, 66)]))
    return Shape([(f, "body", "turn"), (lathe([(118, 15), (140, 15), (172, 22), (190, 32), (202, 39)]), "body", "turn"),
                  (disc(114, 128, 24), "body", "turn"), (disc(108, 122, 30), "accent", "turn"),
                  (mitre, "body", "dome"), (Path.ellipse((CX, 28), 8, 8), "accent", "dome")], seams)


def rook():
    f, seams = foot(60.0, 198.0)
    crown = Path.rect(CX - 44, 60, CX + 44, 96, radius=3)
    for x in (-26, 0, 26):                                                 # the crenels between merlons
        crown = crown.cut(Path.rect(CX + x - 7, 54, CX + x + 7, 74, radius=1.5))
    return Shape([(f, "body", "turn"), (lathe([(96, 36), (120, 33), (160, 37), (188, 44), (202, 48)]), "body", "turn"),
                  (crown, "body", "turn"), (disc(92, 104, 42), "accent", "turn")], seams)


def pawn():
    """A chunky tournament pawn, about 1.4 times as tall as it is wide: a wide plinth under two thin
    rings (about 17% of its height), a concave cone rising to a thin collar, and a big ball (about
    0.4 of the base's width) seated on it; the ball's form "ball" keeps it round in every set."""
    base = lathe([(215, 38), (217.5, 42.5), (220.5, 44.5), (223.5, 42), (225.5, 41), (227.5, 46.5), (230, 48.5),
                  (232, 46.5), (233.5, 47), (236.5, 54), (239.5, 56), (243, 56), (BASE, 53.5)])
    body = lathe([(132, 17), (147, 18.8), (165, 22.5), (185, 27.5), (200, 32.5), (210, 36.5), (217, 39)])
    return Shape([(base, "body", "turn"), (body, "body", "turn"), (disc(121, 134, 30.5, round_=0.7), "body", "turn"),
                  (Path.ellipse((CX, 99.5), 25.5, 25.5), "body", "ball")],
                 [seam(225.5, 41, sag=2.0), seam(233.5, 47, sag=2.0), seam(215.5, 36.5, sag=2.0)])


def almond(a, b, top, bottom):
    """An almond (an eye) from corner a to corner b: the upper arc bulges `top` px, the lower `bottom`."""
    (x0, y0), (x1, y1) = a, b
    dx, dy = x1 - x0, y1 - y0
    n = float(np.hypot(dx, dy))
    nx, ny = dy / n, -dx / n                                   # a's-to-b's left: up, for a left-to-right eye
    u = np.linspace(0, 1, 25)
    w = np.sin(np.pi * u) ** 0.8
    up = [(x0 + dx * t + nx * top * k, y0 + dy * t + ny * top * k) for t, k in zip(u, w)]
    lo = [(x0 + dx * t - nx * bottom * k, y0 + dy * t - ny * bottom * k) for t, k in zip(u[::-1][1:-1], w[::-1][1:-1])]
    return Path.poly(up + lo)


# the knight, facing left. Proportions measured on the classic diagram knights (cburnett, merida; for
# proportion only, the shapes are ours): the forehead-to-nose line about 55 degrees off the horizontal,
# the head (crown to chin) about two thirds of the horse's height and wider than the neck, the throat a
# little above the middle, the mane about a quarter of the neck's depth. One smooth outline, clockwise
# from the back of the neck at the foot: the arched back, the poll, the brow, the forehead and nose,
# the blunt muzzle, the rounded jaw, the throat, the chest curving forward into the foot.
KNIGHT_HEAD = [
    (186, 206), (195, 190), (203, 164), (204, 128), (197, 92), (182, 62), (163, 42), (146, 34), (128, 31),
    (112, 38), (99, 50), (82, 72), (66, 96), (53, 117), (46, 131), (44, 145), (48, 156), (58, 164), (68, 168), (84, 167),
    (101, 158), (118, 143), (131, 127), (139, 114), (135, 132), (125, 152), (111, 170), (98, 186), (91, 206),
]
KNIGHT_EAR = [(134, 38), (138, 24), (146, 12), (155, 4), (161, 16), (163, 32), (159, 46)]   # one ear, up and back
MOUTH = [(36, 153.5), (62, 157.5), (36, 161.5)]                                              # the notch between the lips
# the back of the neck from the poll to the foot: the mane's spine (its outer edge is the outline's)
MANE_SPINE = [(150, 35), (167, 46), (183, 64), (197, 92), (204, 128), (203, 164), (195, 190), (186, 208)]


def mane(head, locks=5, depth=(10.0, 19.0), lobe=8.0):
    """The mane: a band down the back of the neck whose inner edge is cut in rounded locks hanging
    down and forward, clipped to the head."""
    pts, _, _ = Path.smooth(MANE_SPINE, closed=False, tension=0.5).sample(1.0)
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    tan = np.gradient(pts, axis=0)
    tan /= np.maximum(np.hypot(*tan.T), 1e-9)[:, None]
    inward = np.stack([-tan[:, 1], tan[:, 0]], -1)              # toward the face

    def at(d, k):                                                # the point d along the spine, k px in
        i = int(np.clip(np.searchsorted(s, d), 0, len(s) - 1))
        return tuple(pts[i] + inward[i] * k)

    step = s[-1] / (locks + 0.3)
    inner = [at(0, 0)]
    for j in range(locks):
        k = depth[0] + (depth[1] - depth[0]) * j / (locks - 1)
        grow = min(1.0, 0.55 + 0.45 * j)                         # the first lock starts shallow behind the ear
        inner += [at((j + 0.15) * step, k * 0.55 * grow), at((j + 0.7) * step, (k + lobe) * grow)]
    inner += [at(s[-1], depth[1] + lobe)]
    edge = Path.smooth(inner, closed=False, tension=0.55)
    ins, _, _ = edge.sample(1.0)
    outer = [tuple(p - n * 8) for p, n in zip(pts, inward)]
    return Path.poly(outer + [tuple(p) for p in ins[::-1]]).intersect(head)


def knight():
    f, seams = foot(60.0, 196.0)
    head = Path.smooth(KNIGHT_HEAD, closed=True, tension=0.45).union(Path.smooth(KNIGHT_EAR, closed=True, tension=0.5))
    head = head.cut(Path.poly(MOUTH))
    band = mane(head)
    marks = [(almond((97, 64), (118, 55), 5.5, 3.5), "eye"),
             (Path.ellipse((55, 136), 4.8, 2.9).rotated(-60, (55, 136)), "dot"),             # the nostril
             (Path.smooth([(60, 157.5), (67, 157), (73, 154)], closed=False), "detail"),       # the mouth
             (Path.smooth([(104, 76), (95, 98), (100, 122), (116, 136)], closed=False), "detail"),   # the cheek
             (Path.smooth([(149, 36), (151, 24), (155, 13)], closed=False), "detail")]           # inside the ear
    k = lambda p: p.scaled(KNIGHT_SCALE, KNIGHT_SCALE, about=(138.0, 206.0))     # the horse, about its neck's foot
    return Shape([(k(head), "body", "head"), (k(band), "mane", "mane"), (f, "body", "turn")], seams,
                 [(k(m), kind) for m, kind in marks], wide=False)


GEOM = {"k": king, "q": queen, "r": rook, "b": bishop, "n": knight, "p": pawn}      # family "studio": our turned Staunton pieces

# ---- family "classic": the diagram pieces that read at a glance ---------------------------------------
# The outlines are the cburnett pieces (Wikimedia Commons, CC BY-SA 3.0, as lib/cm-assets/pieces/standard.svg): this family's sprites are
# derivatives and stay CC BY-SA 3.0 (LICENSES.md). Their paths (a 40-unit tile, each piece in its group's translate) become the same
# parts a Style paints: closed paths are body parts, open paths are seams. A piece stands on BASE, centred on CX, 6.6 canvas px a unit.
_CLS = {
 "k": (5.000000, 5.000000, [
   ("l", "15 4.96764706 15 0"),
   ("l", "12.8571429 1.76470588 17.1428571 1.76470588"),
   ("p", "M17.5714286,7.5 C17.5714286,7.5 16.7142857,5.29411765 15,5.29411765 C13.2857143,5.29411765 12.4285714,7.5 12.4285714,7.5 C11.1428571,10.1470588 15,16.7647059 15,16.7647059 C15,16.7647059 18.8571429,10.1470588 17.5714286,7.5 Z"),
   ("p", "M5.57142857,27.3529412 C10.2857143,30.4411765 18.8571429,30.4411765 23.5714286,27.3529412 L23.5714286,21.1764706 C23.5714286,21.1764706 31.2857143,17.2058824 28.7142857,11.9117647 C25.2857143,6.17647059 17.1428571,8.82352941 15,15.4411765 L15,18.5294118 L15,15.4411765 C12,8.82352941 3.85714286,6.17647059 1.28571429,11.9117647 C-1.28571429,17.2058824 5.57142857,20.7352941 5.57142857,20.7352941 L5.57142857,27.3529412 Z"),
   ("p", "M5.57142857,21.1764706 C10.2857143,18.5294118 18.8571429,18.5294118 23.5714286,21.1764706"),
   ("p", "M5.57142857,24.2647059 C10.2857143,21.6176471 18.8571429,21.6176471 23.5714286,24.2647059"),
   ("p", "M5.57142857,27.3529412 C10.2857143,24.7058824 18.8571429,24.7058824 23.5714286,27.3529412"),
 ]),
 "q": (4.000000, 5.000000, [
   ("p", "M3.45945946,6.2 C3.45945946,7.17833299 2.68503308,7.97142857 1.72972973,7.97142857 C0.774426379,7.97142857 0,7.17833299 0,6.2 C0,5.22166701 0.774426379,4.42857143 1.72972973,4.42857143 C2.68503308,4.42857143 3.45945946,5.22166701 3.45945946,6.2 Z"),
   ("p", "M17.7297297,2.21428571 C17.7297297,3.1926187 16.9553034,3.98571429 16,3.98571429 C15.0446966,3.98571429 14.2702703,3.1926187 14.2702703,2.21428571 C14.2702703,1.23595273 15.0446966,0.442857143 16,0.442857143 C16.9553034,0.442857143 17.7297297,1.23595273 17.7297297,2.21428571 Z"),
   ("p", "M32,6.2 C32,7.17833299 31.2255736,7.97142857 30.2702703,7.97142857 C29.3149669,7.97142857 28.5405405,7.17833299 28.5405405,6.2 C28.5405405,5.22166701 29.3149669,4.42857143 30.2702703,4.42857143 C31.2255736,4.42857143 32,5.22166701 32,6.2 Z"),
   ("p", "M10.3783784,3.1 C10.3783784,4.07833299 9.603952,4.87142857 8.64864865,4.87142857 C7.6933453,4.87142857 6.91891892,4.07833299 6.91891892,3.1 C6.91891892,2.12166701 7.6933453,1.32857143 8.64864865,1.32857143 C9.603952,1.32857143 10.3783784,2.12166701 10.3783784,3.1 Z"),
   ("p", "M25.0810811,3.54285714 C25.0810811,4.52119013 24.3066547,5.31428571 23.3513514,5.31428571 C22.396048,5.31428571 21.6216216,4.52119013 21.6216216,3.54285714 C21.6216216,2.56452416 22.396048,1.77142857 23.3513514,1.77142857 C24.3066547,1.77142857 25.0810811,2.56452416 25.0810811,3.54285714 Z"),
   ("p", "M4.32432432,18.6 C11.6756757,17.2714286 22.4864865,17.2714286 27.6756757,18.6 L29.4054054,7.97142857 L23.3513514,17.7142857 L23.3513514,5.31428571 L18.5945946,17.2714286 L16,3.98571429 L13.4054054,17.2714286 L8.64864865,4.87142857 L8.64864865,17.7142857 L2.59459459,7.97142857 L4.32432432,18.6 Z"),
   ("p", "M4.32432432,18.6 C4.32432432,20.3714286 5.62162162,20.3714286 6.48648649,22.1428571 C7.35135135,23.4714286 7.35135135,23.0285714 6.91891892,25.2428571 C5.62162162,26.1285714 5.62162162,27.4571429 5.62162162,27.4571429 C4.32432432,28.7857143 6.05405405,29.6714286 6.05405405,29.6714286 C11.6756757,30.5571429 20.3243243,30.5571429 25.9459459,29.6714286 C25.9459459,29.6714286 27.2432432,28.7857143 25.9459459,27.4571429 C25.9459459,27.4571429 26.3783784,26.1285714 25.0810811,25.2428571 C24.6486486,23.0285714 24.6486486,23.4714286 25.5135135,22.1428571 C26.3783784,20.3714286 27.6756757,20.3714286 27.6756757,18.6 C20.3243243,17.2714286 11.6756757,17.2714286 4.32432432,18.6 Z"),
   ("p", "M6.48648649,22.1428571 C9.51351351,21.2571429 22.4864865,21.2571429 25.5135135,22.1428571"),
   ("p", "M6.91891892,25.2428571 C12.1081081,24.3571429 19.8918919,24.3571429 25.0810811,25.2428571"),
 ]),
 "b": (6.000000, 5.000000, [
   ("p", "M2.54545455,27.3529412 C5.42181818,26.4970588 11.1236364,27.7323529 14,25.5882353 C16.8763636,27.7323529 22.5781818,26.4970588 25.4545455,27.3529412 C25.4545455,27.3529412 26.8545455,27.8294118 28,29.1176471 C27.4230303,29.9735294 26.6,29.9911765 25.4545455,29.5588235 C22.5781818,28.7029412 16.8763636,29.9647059 14,28.6764706 C11.1236364,29.9647059 5.42181818,28.7029412 2.54545455,29.5588235 C1.39660606,29.9911765 0.574424242,29.9735294 0,29.1176471 C1.14884848,27.4058824 2.54545455,27.3529412 2.54545455,27.3529412 Z"),
   ("p", "M7.63636364,23.8235294 C9.75757576,26.0294118 18.2424242,26.0294118 20.3636364,23.8235294 C20.7878788,22.5 20.3636364,22.0588235 20.3636364,22.0588235 C20.3636364,19.8529412 18.2424242,18.5294118 18.2424242,18.5294118 C22.9090909,17.2058824 23.3333333,8.38235294 14,4.85294118 C4.66666667,8.38235294 5.09090909,17.2058824 9.75757576,18.5294118 C9.75757576,18.5294118 7.63636364,19.8529412 7.63636364,22.0588235 C7.63636364,22.0588235 7.21212121,22.5 7.63636364,23.8235294 Z"),
   ("p", "M16.1212121,2.64705882 C16.1212121,3.86533401 15.1715131,4.85294118 14,4.85294118 C12.8284869,4.85294118 11.8787879,3.86533401 11.8787879,2.64705882 C11.8787879,1.42878364 12.8284869,0.441176471 14,0.441176471 C15.1715131,0.441176471 16.1212121,1.42878364 16.1212121,2.64705882 Z"),
   ("p", "M9.75757576,18.5294118 L18.2424242,18.5294118 M7.63636364,22.0588235 L20.3636364,22.0588235 M14,9.26470588 L14,13.6764706 M11.8787879,11.4705882 L16.1212121,11.4705882"),
 ]),
 "n": (6.000000, 6.000000, [
   ("p", "M13.5757576,2.625 C22.4848485,3.5 27.5757576,9.625 27.1515152,28 L7.63636364,28 C7.63636364,20.125 16.1212121,22.3125 14.4242424,9.625"),
   ("p", "M15.2727273,9.625 C15.5951515,12.17125 10.5636364,16.07375 8.48484848,17.5 C5.93939394,19.25 6.09212121,21.2975 4.24242424,21 C3.35830303,20.1775 5.43878788,18.34 4.24242424,18.375 C3.39393939,18.375 4.40363636,19.45125 3.39393939,20.125 C2.54545455,20.125 -0.00254545455,21 -1.90580876e-06,16.625 C-1.90580876e-06,14.875 5.09090909,6.125 5.09090909,6.125 C5.09090909,6.125 6.69454545,4.4625 6.78787879,3.0625 C6.16848485,2.19275 6.36363636,1.3125 6.36363636,0.4375 C7.21212121,-0.4375 8.90909091,2.625 8.90909091,2.625 L10.6060606,2.625 C10.6060606,2.625 11.2678788,0.882 12.7272727,0 C13.5757576,0 13.5757576,2.625 13.5757576,2.625"),
   ("p", "M2.96969697,16.1875 C2.96969697,16.4291246 2.77975717,16.625 2.54545455,16.625 C2.31115192,16.625 2.12121212,16.4291246 2.12121212,16.1875 C2.12121212,15.9458754 2.31115192,15.75 2.54545455,15.75 C2.77975717,15.75 2.96969697,15.9458754 2.96969697,16.1875 Z"),
   ("p", "M7.6363543,7.4375 C7.6363543,8.16235779 7.44641868,8.74997112 7.21212121,8.74997112 C6.97782375,8.74997112 6.78788812,8.16235779 6.78788812,7.4375 C6.78788812,6.71264221 6.97782375,6.12502888 7.21212121,6.12502888 C7.44641868,6.12502888 7.6363543,6.71264221 7.6363543,7.4375 L7.6363543,7.4375 Z"),
 ]),
 "r": (9.000000, 8.000000, [
   ("g", "0 26 22 26 22 23.4 0 23.4"),
   ("g", "2.44444444 23.4 2.44444444 19.9333333 19.5555556 19.9333333 19.5555556 23.4"),
   ("y", "1.62962963 4.33333333 1.62962963 0 4.88888889 0 4.88888889 1.73333333 8.96296296 1.73333333 8.96296296 0 13.037037 0 13.037037 1.73333333 17.1111111 1.73333333 17.1111111 0 20.3703704 0 20.3703704 4.33333333"),
   ("y", "20.3703704 4.33333333 17.9259259 6.93333333 4.07407407 6.93333333 1.62962963 4.33333333"),
   ("y", "17.9259259 6.93333333 17.9259259 17.7666667 4.07407407 17.7666667 4.07407407 6.93333333"),
   ("y", "17.9259259 17.7666667 19.1481481 19.9333333 2.85185185 19.9333333 4.07407407 17.7666667"),
   ("l", "1.62962963 4.33333333 20.3703704 4.33333333"),
 ]),
 "p": (10.000000, 9.000000, [
   ("p", "M10,0 C8.15833333,0 6.66666667,1.50129032 6.66666667,3.35483871 C6.66666667,4.10129032 6.90833333,4.78903226 7.31666667,5.35096774 C5.69166667,6.29032258 4.58333333,8.04322581 4.58333333,10.0645161 C4.58333333,11.7670968 5.36666667,13.2851613 6.59166667,14.2832258 C4.09166667,15.1722581 0.416666667,18.9380645 0.416666667,25.5806452 L19.5833333,25.5806452 C19.5833333,18.9380645 15.9083333,15.1722581 13.4083333,14.2832258 C14.6333333,13.2851613 15.4166667,11.7670968 15.4166667,10.0645161 C15.4166667,8.04322581 14.3083333,6.29032258 12.6833333,5.35096774 C13.0916667,4.78903226 13.3333333,4.10129032 13.3333333,3.35483871 C13.3333333,1.50129032 11.8416667,0 10,0 Z"),
 ]),
}
CLASSIC_S = 6.6


def _flat(d):
    """An absolute SVG path string (M L C Z) as lists of points, one per subpath (curves flattened) and whether each closes."""
    import re
    t = re.findall(r"[MLCZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?", d)
    out, cur, i, cmd, closed = [], [], 0, None, False
    while i < len(t):
        if t[i] in "MLCZ":
            cmd = t[i]
            i += 1
            if cmd == "Z":
                closed = True
                continue
            if cmd == "M" and cur:
                out.append((cur, closed))
                cur, closed = [], False
        n = {"M": 2, "L": 2, "C": 6}[cmd]
        v = [float(x) for x in t[i:i + n]]
        i += n
        if cmd in "ML":
            cur.append((v[0], v[1]))
            cmd = "L"
        else:
            (x0, y0), (x1, y1), (x2, y2), (x3, y3) = cur[-1], (v[0], v[1]), (v[2], v[3]), (v[4], v[5])
            for k in range(1, 13):
                u = k / 12
                w = 1 - u
                cur.append((w**3 * x0 + 3 * w * w * u * x1 + 3 * w * u * u * x2 + u**3 * x3, w**3 * y0 + 3 * w * w * u * y1 + 3 * w * u * u * y2 + u**3 * y3))
    out.append((cur, closed))
    return out


def _path(pts, closed):
    """A closed outline (sharp where the source is) or an open line (a curve through its points)."""
    q = [pts[0]] + [p for a, p in zip(pts, pts[1:]) if abs(p[0] - a[0]) + abs(p[1] - a[1]) > 1e-6]
    if closed:
        return Path.poly(q[:-1] if q[-1] == q[0] and len(q) > 3 else q)
    if len(q) == 2:
        q = [q[0], ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2), q[1]]
    return Path.smooth(q, closed=False, tension=0.5)


def _svg(d):
    """The first subpath of an SVG path string as a Path."""
    pts, closed = _flat(d)[0]
    return _path(pts, closed)


def _nums(s):
    v = [float(x) for x in s.replace(",", " ").split()]
    return list(zip(v[::2], v[1::2]))


def _el(kind, s):
    """One element of _CLS as a Path in its group's own units."""
    if kind == "p":
        return _svg(s)
    if kind in "gy":
        return Path.poly(_nums(s))
    if kind == "e":
        cx, cy, rx, ry = [float(x) for x in s.split()]
        return Path.ellipse((cx, cy), rx, ry)
    x0, y0, x1, y1 = [float(x) for x in s.split()]                                        # a line
    return _svg(f"M{x0},{y0} L{x1},{y1}")


def _classic(piece, parts, seams=(), marks=()):
    """parts: [(element index | a Path in the group's units, role, form)]; seams: element indexes (a path string with several M
    subpaths is split) or Paths; marks: [(index | Path, kind)]. -> a Shape on the canvas: the group's translate applied, the piece
    centred on its ink box and standing on BASE."""
    tx, ty, els = _CLS[piece]
    get = lambda x: _el(*els[x]) if isinstance(x, int) else _el(*x) if isinstance(x, tuple) else x
    pp = [(get(i), r, o) for i, r, o in parts]
    sm = []
    for s in seams:
        if isinstance(s, int) and els[s][0] == "p":
            sm += [_path(*sub) for sub in _flat(els[s][1])]
        else:
            sm.append(get(s))
    mk = [(get(i), k) for i, k in marks]
    x0 = min(p.bounds[0] for p, _, _ in pp) + tx
    x1 = max(p.bounds[2] for p, _, _ in pp) + tx
    y1 = max(p.bounds[3] for p, _, _ in pp) + ty
    dx, dy = CX - CLASSIC_S * (x0 + x1) / 2, BASE - CLASSIC_S * y1
    f = lambda p: p.moved(tx, ty).scaled(CLASSIC_S, CLASSIC_S, about=(0, 0)).moved(dx, dy)
    return Shape([(f(p), r, o) for p, r, o in pp], [f(s) for s in sm], [(f(m), k) for m, k in mk], wide=False)


def c_king():
    cross = Path.rect(13.7, -0.6, 16.3, 5.6, radius=0.3).union(Path.rect(11.9, 0.5, 18.1, 3.1, radius=0.3))
    cape = _svg("M23.1428571,20.7352941 C23.1428571,20.7352941 30.4285714,17.2058824 28.3114286,12.2205882 C24.9857143,7.05882353 "
                "17.1428571,10.5882353 15,16.3235294 L15.0085714,18.1764706 L15,16.3235294 C12.8571429,10.5882353 4.20514286,7.05882353 "
                "1.71171429,12.2205882 C-0.428571429,17.2058824 5.87142857,20.1617647 5.87142857,20.1617647")
    return _classic("k", [(3, "body", "turn"), (2, "accent", "dome"), (cross, "accent", "flat")], seams=[4, 5, 6, cape])


def c_queen():
    balls = [(i, "accent", "dome") for i in range(5)]
    return _classic("q", [(6, "body", "turn"), (5, "body", "turn")] + balls, seams=[7, 8])


def c_rook():
    return _classic("r", [(0, "body", "turn"), (1, "body", "turn"), (5, "body", "turn"), (4, "body", "turn"), (3, "body", "turn"),
                          (2, "body", "turn")], seams=[("l", "3.25925926 19.5 18.7407407 19.5")])


def c_bishop():
    return _classic("b", [(0, "body", "turn"), (1, "body", "turn"), (2, "accent", "dome")], seams=[3])


def c_knight():
    nostril, eye = 2, 3
    return _classic("n", [(0, "body", "head"), (1, "body", "head")], marks=[(nostril, "dot"), (eye, "eye")])


def c_pawn():
    return _classic("p", [(0, "body", "turn")])


GEOM_CLASSIC = {"k": c_king, "q": c_queen, "r": c_rook, "b": c_bishop, "n": c_knight, "p": c_pawn}
FAMILIES = {"studio": GEOM, "classic": GEOM_CLASSIC}


# ---- styles ---------------------------------------------------------------------------------------

@dataclass
class Style:
    """How one set paints the shared geometry.
    body: colour -> (ramp, t0, t1); accent: (ramp, t0, t1) or None (the body's own);
    steps/soft: Shaded banding (0 = smooth); shine: "lacquer" | "gloss" | None;
    rim: colour -> a colour name on the dark piece's lit edge (or None);
    sx, sy: widening and squash of turned pieces about the foot; seams: ink the grooves;
    eye: the knight's eye, "ink" (an almond) or "cartoon" (a small white oval with a pupil); flat: every
    form flat."""
    body: dict
    accent: tuple | None = None
    steps: int = 0
    soft: float | None = None
    shine: str | None = "lacquer"
    shine_col: dict = field(default_factory=dict)
    rim: dict = field(default_factory=dict)
    sx: float = 1.2
    sy: float = 1.0
    knight_sx: float = 1.0
    pawn_sx: float = 1.0                 # the pawn's own extra widening (a pixel grid's cut can leave it a cell thin)
    seams: bool = True
    inner: bool = True
    eye: str = "ink"
    eye_white: str | None = None
    detail: bool = True                  # False: no fine marks (the knight's nostril, mouth, cheek, ear lines): pixel grids
    mane_ink: dict = field(default_factory=dict)  # colour -> the mane edge's line colour (default the contour's)
    flat: bool = False
    opacity: float = 1.0                 # body fill opacity (glass, ice: the square shows through)
    texture: object = None               # (role, form, color, paint) -> paint: marble, lava, galaxy fills
    outline: dict = field(default_factory=dict)   # colour -> the contour's colour (default the theme ink)
    glow: dict = field(default_factory=dict)      # colour -> (colour name, width, blur): a neon edge
    ink_lines: bool = True               # False: no contour at all (chalk, ink wash draw their own)
    extras: object = None                # (canvas, body, parts, outline, color) -> None: cracks, sprinkles, rivets
    outline_w: float = 5.0               # classic family: a heavier contour stroked over the ink (canvas px), for sets whose pieces vanish on their squares
    detail_w: float = 6.0                # classic family: the inner detail strokes (seams, the bishop's cross, the queen's bands), canvas px: still there at 70 px a square

    def paint(self, role, form, color, bounds=None):
        """The paint of one part. The mane takes the head's own dome (`bounds`: the head's) a shade
        darker, so it reads as a shadowed ridge on the neck, never a paler band."""
        acc = self.accent[color] if isinstance(self.accent, dict) else self.accent
        ramp, a, b = self.body[color] if role != "accent" or acc is None else acc
        if role == "mane":
            a, b = max(0.0, a - MANE_SHADE * 0.5), b - (b - a) * MANE_SHADE
        if self.flat:
            p = Shaded(ramp, "flat", t0=a, t1=b)
        else:
            kind = {"turn": "cylinder", "flat": "flat", "dome": "dome", "ball": "dome", "head": "dome", "mane": "dome"}[form]
            p = Shaded(ramp, kind, steps=self.steps, soft=self.soft, t0=a, t1=b, bounds=bounds)
        return self.texture(role, form, color, p) if self.texture else p

    def render(self, ctx, piece, color, family="studio"):
        g = FAMILIES[family][piece]()
        c = ctx.canvas()
        sx, sy = (self.sx * (self.pawn_sx if piece == "p" else 1.0), self.sy) if g.wide else (self.knight_sx, self.sy)

        def xf(p, form=None):
            if form != "ball":
                return p.scaled(sx, sy, about=(CX, BASE))
            # a ball stays round: scaled uniformly about its lowest point, which follows the widening,
            # so it stays seated on its collar
            x0, _, x1, y1 = p.bounds
            cx, s = (x0 + x1) / 2, (sx * sy) ** 0.5
            return p.scaled(s, s, about=(cx, y1)).moved((cx - CX) * (sx - 1), (y1 - BASE) * (sy - 1))

        parts = [(xf(p, form), role, form) for p, role, form in g.parts]
        outline = union([p for p, _, _ in parts])
        head = next((p.bounds for p, _, form in parts if form == "head"), None)
        if self.glow.get(color):                                        # a neon edge: blurred under, crisp over
            gname, gw, gblur = self.glow[color]
            halo = c.layer("halo")
            halo.stroke(outline, gw * 2.2, gname)
            halo.blur(gblur)
        body = c.layer("body")
        for p, role, form in parts:
            body.fill(p, self.paint(role, form, color, head if role == "mane" else None), self.opacity)
        self._shine(body, parts, color)
        if self.rim.get(color):
            body.rim(outline, 2.5, self.rim[color], 0.85)
        line_col = self.outline.get(color)
        if self.ink_lines:
            for p, role, _ in parts:
                if role == "mane":                                      # the mane's edge, even in a style without inner lines
                    body.ink(p, inner=True, color=self.mane_ink.get(color, line_col))
                elif self.inner:
                    body.ink(p, inner=True, color=line_col)
        classic = family == "classic"
        if classic:                                                     # inner details as plain strokes, in the lit colour on a dark piece
            ramp_ = self.body[color][0]
            dcol = self.rim.get(color) or (self.shine_col.get(ramp_) if color == "b" else None) or line_col or "ink"
            for s in g.seams:
                body.stroke(xf(s), self.detail_w, dcol)
        elif self.seams and self.ink_lines:
            for s in g.seams:
                body.ink(xf(s), inner=True, color=line_col)
        line_col = self.outline.get(color)
        for m, kind in g.marks:
            if kind in ("dot", "detail") and not self.detail:
                continue
            kind = {"dot": "fill", "detail": "line"}.get(kind, kind)
            m = xf(m)
            if kind == "line":
                body.ink(m, inner=True, color=line_col)
            elif kind == "eye" and self.eye == "cartoon":
                # a toy's eye: a small upright white oval set high, a big pupil looking forward, a glint
                x0, y0, x1, y1 = m.bounds
                ex, ey, w = (x0 + x1) / 2, (y0 + y1) / 2 - 1.5, x1 - x0
                white = Path.ellipse((ex, ey), w * 0.36, w * 0.42)
                body.fill(white, Flat(self.eye_white))
                body.ink(white, inner=True)
                body.fill(Path.ellipse((ex - w * 0.1, ey + w * 0.04), w * 0.22, w * 0.27), Flat("ink"))
                body.fill(Path.ellipse((ex - w * 0.16, ey - w * 0.08), w * 0.075, w * 0.075), Flat(self.eye_white))
            else:
                body.fill(m, Flat(self.eye_white if kind == "eye" and self.eye == "light" else (line_col or "ink")))
        if self.extras:
            self.extras(c, body, parts, outline, color, rng_for(piece, color))
        if self.ink_lines and self.opacity < 1.0:
            # a see-through body would fade its own ink (ink recolours the layer's pixels): the lines go
            # on a layer of their own, at full strength
            lines = c.layer("lines")
            lines.stroke(outline, 2.6, line_col or "ink")
            if self.seams:
                for s_ in g.seams:
                    lines.stroke(xf(s_), 1.3, line_col or "ink")
            for p_, _, _ in parts:
                if self.inner:
                    lines.stroke(p_, 1.2, line_col or "ink")
        elif self.ink_lines:
            body.ink(outline, color=line_col)
            if classic and self.outline_w:
                body.stroke(outline, self.outline_w, line_col or "ink")
        if self.glow.get(color):
            gname, gw, _ = self.glow[color]
            c.layer("edge").stroke(outline, gw, gname)
        return c

    def _shine(self, body, parts, color):
        if not self.shine:
            return
        for p, role, form in parts:
            if form in ("head", "mane"):
                continue
            acc = self.accent[color] if isinstance(self.accent, dict) else self.accent
            ramp = (acc if role == "accent" and acc else self.body[color])[0]
            col = self.shine_col.get(ramp)
            if not col:
                continue
            x0, y0, x1, y1 = p.bounds
            w, h = x1 - x0, y1 - y0
            if form == "turn" and w > 14:
                if self.shine == "lacquer":
                    body.fill(p.intersect(Path.rect(x0 + w * 0.2, y0, x0 + w * 0.29, y1)), Flat(col), 0.55)
                else:                                                      # gloss: a hard vinyl stripe
                    body.fill(p.intersect(Path.rect(x0 + w * 0.17, y0 + h * 0.12, x0 + w * 0.27, y1 - h * 0.12, radius=w * 0.05)),
                              Flat(col), 0.9)
            elif form in ("dome", "ball"):
                cx, cy = x0 + w * 0.34, y0 + h * 0.3
                big = 1.5 if self.shine == "gloss" else 1.0
                body.fill(p.intersect(Path.ellipse((cx, cy), w * 0.1 * big, h * 0.07 * big)), Flat(col),
                          0.9 if self.shine == "gloss" else 0.5)
