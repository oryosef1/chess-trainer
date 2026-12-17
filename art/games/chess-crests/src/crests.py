"""Opening crests: a heater shield in a gold rim, an enamel field, the opening's emblem on it.
Each emblem is a few bold shapes that read at 48 px: a dragon's head breathing fire (Accelerated
Dragon), a pawn before crossed swords (1.e4), a bishop on its diagonal over a green field
(Grünfeld), a fortress tower (Slav), a brick wall (Caro-Kann), a horned helmet (Scandinavian)."""
import math

from lib import asset
from lib.paint import Flat, Path, Shaded

from _chess import GEOM, union

C = 96.0


def shield(w, top, bottom):
    pts = [(C - w, top), (C + w, top), (C + w, top + (bottom - top) * 0.45), (C + w * 0.55, bottom - (bottom - top) * 0.16),
           (C, bottom), (C - w * 0.55, bottom - (bottom - top) * 0.16), (C - w, top + (bottom - top) * 0.45)]
    return Path.smooth(pts, closed=True, tension=0.3)


def seg(a, b):
    return Path.smooth([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], closed=False)


def piece(kind, height, cx, bottom):
    g = GEOM[kind]()
    u = union([p.scaled(1.2 if g.wide else 1.0, 1.0, about=(128, 246)) for p, _, _ in g.parts])
    x0, y0, x1, y1 = u.bounds
    s = height / (y1 - y0)
    return u.scaled(s, s, about=((x0 + x1) / 2, y1)).moved(cx - (x0 + x1) / 2, bottom - y1)


def crest(ctx, field, shapes, lines=()):
    """field: the enamel ramp; shapes: [(path, paint)] drawn on the field, clipped to it."""
    c = ctx.canvas()
    L = c.layer("crest")
    outer, inner = shield(78, 12, 184), shield(64, 26, 168)
    L.fill(outer, Shaded("gold", "dome", t0=0.05, t1=1.0))
    L.fill(inner, Shaded(field, "dome", t0=0.0, t1=1.0))
    for p, paint in shapes:                                  # each shape filled and inked in turn: later ones sit on top
        q = p.intersect(inner)
        L.fill(q, paint)
        L.ink(q, inner=True)
    for ln in lines:
        L.ink(ln, inner=True)
    L.ink(inner, inner=True)
    L.ink(outer)
    return c


@asset("dragon")
def dragon(ctx):
    head = Path.smooth([(156, 62), (132, 50), (104, 52), (86, 60), (66, 70), (50, 82), (44, 94), (58, 98), (74, 94),
                        (66, 106), (84, 110), (102, 104), (118, 116), (126, 140), (140, 166), (158, 168), (160, 120), (164, 90)],
                       closed=True, tension=0.42)
    spikes = None
    for x, y in ((158, 92), (160, 116), (156, 140)):
        sp = Path.poly([(x - 2, y - 10), (x + 16, y - 2), (x - 2, y + 8)])
        spikes = sp if spikes is None else spikes.union(sp)
    horn = Path.poly([(134, 52), (160, 18), (146, 58)]).union(Path.poly([(116, 50), (126, 14), (128, 54)]))
    fire = Path.smooth([(46, 96), (34, 86), (26, 98), (30, 108), (24, 120), (38, 116), (44, 128), (52, 112), (60, 104)],
                       closed=True, tension=0.45)
    teeth = Path.poly([(54, 96), (58, 102), (62, 96)]).union(Path.poly([(64, 95), (68, 101), (72, 94)]))
    eye = Path.ellipse((104, 70), 7, 4.5)
    pupil = Path.ellipse((106, 70), 2, 4)
    nostril = Path.ellipse((58, 84), 2.5, 2)
    jaw = Path.smooth([(60, 100), (82, 98), (104, 106)], closed=False)
    return crest(ctx, "red", [(fire, Shaded("fire", "dome", t0=0.0, t1=1.0)), (spikes, Shaded("ivory", "cylinder", t0=0.2, t1=1.0)),
                              (horn, Shaded("ivory", "cylinder", t0=0.2, t1=1.0)),
                              (head, Shaded("dragon", "dome", steps=2, soft=0.05, t0=0.1, t1=1.0)), (teeth, Flat("ivory_2")),
                              (eye, Flat("fire_2")), (pupil, Flat("ink")), (nostril, Flat("ink"))], [jaw])


@asset("e4")
def e4(ctx):
    blade = lambda: Path.poly([(C - 4, 150), (C + 4, 150), (C + 4, 40), (C, 30), (C - 4, 40)])
    hilt = lambda: Path.rect(C - 18, 140, C + 18, 148, radius=3).union(Path.rect(C - 4, 148, C + 4, 166, radius=2))
    s1 = blade().union(hilt()).rotated(-38, (C, 100))
    s2 = blade().union(hilt()).rotated(38, (C, 100))
    pawn = piece("p", 86, C, 150)
    return crest(ctx, "blue", [(s1, Shaded("silver", "cylinder", t0=0.2, t1=1.0)), (s2, Shaded("silver", "cylinder", t0=0.2, t1=1.0)),
                               (pawn, Shaded("ivory", "cylinder", t0=0.1, t1=1.0))])


@asset("grunfeld")
def grunfeld(ctx):
    field = Path.smooth([(10, 132), (60, 116), (110, 124), (180, 110), (190, 190), (0, 190)], closed=True, tension=0.4)
    sun = Path.ellipse((140, 62), 18, 18)
    bishop = piece("b", 92, 74, 130).rotated(-12, (74, 130))
    return crest(ctx, "blue", [(sun, Shaded("fire", "dome", t0=0.2, t1=1.0)), (field, Shaded("green", "dome", t0=0.1, t1=0.9)),
                               (bishop, Shaded("ivory", "cylinder", t0=0.1, t1=1.0))])


@asset("slav")
def slav(ctx):
    tower = Path.rect(C - 32, 70, C + 32, 160)
    top = Path.rect(C - 42, 50, C + 42, 76, radius=2)
    for x in (-28, 0, 28):
        top = top.cut(Path.rect(C + x - 7, 46, C + x + 7, 62))
    door = Path.smooth([(C - 12, 160), (C - 12, 134), (C, 122), (C + 12, 134), (C + 12, 160)], closed=True, tension=0.3)
    slit = Path.rect(C - 4, 90, C + 4, 110, radius=3)
    return crest(ctx, "purple", [(tower.union(top), Shaded("silver", "cylinder", t0=0.1, t1=1.0)), (door, Flat("ink")), (slit, Flat("ink"))])


@asset("caro")
def caro(ctx):
    bricks, lines = [], []
    for r in range(7):
        y = 18 + r * 22
        off = 0 if r % 2 else 18
        for k in range(-1, 5):
            x = 20 + off + k * 36
            bricks.append(Path.rect(x + 1.5, y + 1.5, x + 34.5, y + 20.5, radius=3))
    wall = bricks[0]
    for b in bricks[1:]:
        wall = wall.union(b)
    return crest(ctx, "green", [(b, Shaded("brick", "dome", t0=0.1, t1=1.0)) for b in bricks])


@asset("scandi")
def scandi(ctx):
    dome = Path.smooth([(52, 128), (54, 92), (72, 66), (96, 58), (120, 66), (138, 92), (140, 128)], closed=True, tension=0.4)
    band = Path.rect(48, 120, 144, 138, radius=4)
    nose = Path.rect(C - 6, 120, C + 6, 162, radius=3)
    hl = Path.smooth([(56, 96), (34, 84), (24, 56), (30, 40), (40, 64), (54, 80)], closed=True, tension=0.4)
    hr = Path.smooth([(136, 96), (158, 84), (168, 56), (162, 40), (152, 64), (138, 80)], closed=True, tension=0.4)
    return crest(ctx, "blue", [(hl, Shaded("ivory", "cylinder", t0=0.1, t1=1.0)), (hr, Shaded("ivory", "cylinder", t0=0.1, t1=1.0)),
                               (dome, Shaded("silver", "dome", t0=0.1, t1=1.0)), (band, Shaded("gold", "cylinder", t0=0.1, t1=1.0)),
                               (nose, Shaded("silver", "cylinder", t0=0.2, t1=1.0))])
