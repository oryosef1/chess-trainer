"""The weekly roast's stickers: die-cut vinyl, a thick white border around the whole drawing, a
dark ink line, two-step cel colour. Each is a few bold shapes; the border is the union of the
shapes, stroked white and filled white underneath, so the sticker reads as one cut-out."""
import math

from lib import asset
from lib.paint import Flat, Path, Shaded

from _chess import GEOM, union

C = 128.0


def cel(ramp, t0=0.2, t1=1.0, form="dome"):
    return Shaded(ramp, form, steps=2, soft=0.04, t0=t0, t1=t1)


def seg(a, b):
    return Path.smooth([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b], closed=False)


def sticker(ctx, shapes, lines=()):
    """shapes: [(path, paint)] bottom to top; lines: open paths inked as details."""
    c = ctx.canvas()
    back = c.layer("backing")
    cut = union([p for p, _ in shapes])
    back.stroke(cut, 22.0, "paper")
    back.fill(cut, Flat("paper"))
    art = c.layer("art")
    for p, paint in shapes:
        art.fill(p, paint)
    for p, _ in shapes:
        art.ink(p, inner=True)
    for ln in lines:
        art.ink(ln, inner=True)
    art.ink(cut)
    return c


def flame(cx, base, w, h, lean=0.0):
    """A flame: a teardrop with three licking tips."""
    pts = [(cx - w, base - h * 0.25), (cx - w * 0.9, base - h * 0.6), (cx - w * 0.45 + lean, base - h * 0.78),
           (cx - w * 0.3 + lean, base - h * 0.62), (cx + lean, base - h), (cx + w * 0.3 + lean, base - h * 0.6),
           (cx + w * 0.55 + lean, base - h * 0.85), (cx + w * 0.95, base - h * 0.45), (cx + w, base - h * 0.2),
           (cx + w * 0.6, base), (cx - w * 0.6, base)]
    return Path.smooth(pts, closed=True, tension=0.45)


def simple(kind):
    """A bold sticker silhouette of a pawn or a king (no turned grooves: they read as teeth)."""
    if kind == "p":
        return union([Path.ellipse((100, 60), 34, 34), Path.rect(62, 92, 138, 108, radius=8),
                      Path.poly([(78, 104), (122, 104), (142, 196), (58, 196)]), Path.rect(40, 190, 160, 222, radius=10)])
    cross = Path.rect(92, 4, 108, 52, radius=3).union(Path.rect(76, 18, 124, 34, radius=3))
    return union([cross, Path.smooth([(56, 52), (144, 52), (128, 96), (72, 96)], closed=True, tension=0.2),
                  Path.rect(64, 92, 136, 106, radius=6), Path.poly([(76, 104), (124, 104), (140, 196), (60, 196)]),
                  Path.rect(40, 190, 160, 222, radius=10)])


def piece_shape(kind, height, cx, bottom):
    u = simple(kind)
    x0, y0, x1, y1 = u.bounds
    s = height / (y1 - y0)
    return u.scaled(s, s, about=((x0 + x1) / 2, y1)).moved(cx - (x0 + x1) / 2, bottom - y1)


def star(cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for k in range(2 * n):
        r = r_out if k % 2 == 0 else r_in
        a = rot + math.pi * k / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return Path.smooth(pts, closed=True, tension=0.05)


@asset("cover")
def cover(ctx):
    outer = flame(C, 222, 78, 196)
    inner = flame(C, 222, 46, 128, lean=4)
    pawn = piece_shape("p", 88, C, 218)
    return sticker(ctx, [(outer, cel("fire", 0.1, 0.75)), (inner, cel("fire", 0.55, 1.0)), (pawn, cel("night", 0.0, 1.0))])


@asset("worst")
def worst(ctx):
    king = piece_shape("k", 180, C, 222)
    fire = flame(C, 236, 104, 224)
    core = flame(C, 236, 66, 150, lean=3)
    crack = Path.smooth([(C - 8, 86), (C + 8, 112), (C - 6, 138), (C + 10, 168)], closed=False)
    return sticker(ctx, [(fire, cel("fire", 0.1, 0.75)), (core, cel("fire", 0.55, 1.0)), (king, cel("night", 0.0, 1.0, "cylinder"))], [crack])


@asset("fast")
def fast(ctx):
    face = Path.ellipse((C, 140), 86, 86)
    dial = Path.ellipse((C, 140), 70, 70)
    stem = Path.rect(C - 14, 30, C + 14, 58, radius=4)
    knob = Path.rect(C - 26, 18, C + 26, 38, radius=8)
    bolt = Path.poly([(C + 18, 70), (C - 30, 150), (C + 2, 150), (C - 16, 214), (C + 46, 124), (C + 14, 124), (C + 34, 70)])
    hand = seg((C, 140), (C - 38, 98))
    return sticker(ctx, [(stem, cel("steel")), (knob, cel("fire", 0.1, 0.6)), (face, cel("steel", 0.2, 1.0)),
                         (dial, cel("cream", 0.4, 1.0)), (bolt, cel("fire", 0.55, 1.0, "flat"))], [hand])


@asset("thrown")
def thrown(ctx):
    bin_ = Path.poly([(C - 70, 128), (C + 70, 128), (C + 56, 232), (C - 56, 232)])
    rim = Path.rect(C - 80, 116, C + 80, 136, radius=6)
    cup = Path.smooth([(C - 46, 26), (C + 46, 26), (C + 40, 70), (C + 16, 96), (C - 16, 96), (C - 40, 70)], closed=True, tension=0.3)
    stem = Path.rect(C - 8, 92, C + 8, 116)
    handles = Path.ellipse((C - 50, 50), 16, 18).cut(Path.ellipse((C - 50, 50), 8, 10)).union(
        Path.ellipse((C + 50, 50), 16, 18).cut(Path.ellipse((C + 50, 50), 8, 10)))
    trophy = cup.union(stem).union(handles).rotated(-24, (C, 110))
    ribs = [seg((C - 36, 150), (C - 30, 220)), seg((C, 150), (C, 222)), seg((C + 36, 150), (C + 30, 220))]
    return sticker(ctx, [(trophy, cel("gold", 0.1, 1.0)), (bin_, cel("steel", 0.0, 0.9, "cylinder")), (rim, cel("steel", 0.3, 1.0))], ribs)


@asset("miss")
def miss(ctx):
    box = Path.rect(C - 76, 108, C + 76, 222, radius=6)
    lid = Path.rect(C - 86, 84, C + 86, 116, radius=6)
    ribbon_v = Path.rect(C - 12, 84, C + 12, 222)
    bow = Path.ellipse((C - 26, 70), 26, 16).rotated(-20, (C - 26, 70)).union(Path.ellipse((C + 26, 70), 26, 16).rotated(20, (C + 26, 70)))
    no = Path.ellipse((C + 58, 150), 52, 52).cut(Path.ellipse((C + 58, 150), 38, 38))
    slash = Path.rect(C + 52, 104, C + 64, 196, radius=4).rotated(45, (C + 58, 150))
    return sticker(ctx, [(box, cel("blue")), (lid, cel("blue", 0.3, 1.0)), (ribbon_v, cel("pink")), (bow, cel("pink")),
                         (no.union(slash), cel("fire", 0.2, 0.6, "flat"))])


@asset("tilt")
def tilt(ctx):
    pawn = piece_shape("p", 150, C - 6, 232).rotated(18, (C, 232))
    puffs = [Path.ellipse((C + 20 + dx, 52 - dy), r, r * 0.8) for dx, dy, r in ((0, 0, 20), (26, 14, 16), (48, 30, 12))]
    return sticker(ctx, [(pawn, cel("fire", 0.0, 0.7, "cylinder"))] + [(p, cel("steel", 0.5, 1.0)) for p in puffs])


@asset("opening")
def opening(ctx):
    left = Path.poly([(C - 96, 112), (C - 4, 128), (C - 4, 226), (C - 96, 206)])
    right = Path.poly([(C + 4, 128), (C + 96, 112), (C + 96, 206), (C + 4, 226)])
    blade = Path.poly([(C + 6, 150), (C + 22, 150), (C + 46, 40), (C + 38, 34)])
    guard = Path.rect(C - 2, 148, C + 30, 160, radius=4)
    grip = Path.rect(C + 4, 158, C + 24, 206, radius=6)
    lines = [seg((C - 82, 132 + k * 18), (C - 18, 146 + k * 18)) for k in range(4)] + \
            [seg((C + 18, 146 + k * 18), (C + 82, 132 + k * 18)) for k in range(4)]
    return sticker(ctx, [(left, cel("cream", 0.0, 1.0, "flat")), (right, cel("cream", 0.0, 1.0, "flat")),
                         (blade, cel("steel", 0.3, 1.0)), (guard, cel("gold")), (grip, cel("wood"))], lines)


@asset("good")
def good(ctx):
    big = star(C, 136, 100, 44)
    sparks = [star(C + 86, 46, 20, 6, 4, 0), star(C - 90, 60, 14, 4, 4, 0), star(C + 92, 196, 12, 4, 4, 0)]
    return sticker(ctx, [(big, cel("gold", 0.1, 1.0))] + [(s, cel("gold", 0.5, 1.0, "flat")) for s in sparks])


@asset("trend")
def trend(ctx):
    card = Path.rect(C - 96, 56, C + 96, 210, radius=14)
    pts = [(C - 74, 104), (C - 30, 168), (C + 8, 140), (C + 64, 82)]
    line = Path.smooth(pts, closed=False, tension=0.05)
    head = Path.poly([(C + 80, 64), (C + 82, 106), (C + 44, 86)])
    from _chess import ribbon
    arrow = ribbon(line, 14.0).union(head)
    grid = [seg((C - 80, 90 + k * 36), (C + 80, 90 + k * 36)) for k in range(4)]
    return sticker(ctx, [(card, cel("cream", 0.2, 1.0, "flat")), (arrow, cel("green", 0.1, 1.0, "flat"))], grid)


@asset("fix")
def fix(ctx):
    handle = Path.rect(C - 14, 70, C + 14, 230, radius=12)
    head = Path.ellipse((C, 62), 46, 46).cut(Path.rect(C - 14, 6, C + 14, 60, radius=3))
    wrench = handle.union(head).rotated(-38, (C, 140))
    pawn = piece_shape("p", 92, C + 58, 236)
    return sticker(ctx, [(wrench, cel("steel", 0.1, 1.0, "cylinder")), (pawn, cel("green", 0.0, 1.0, "cylinder"))])
