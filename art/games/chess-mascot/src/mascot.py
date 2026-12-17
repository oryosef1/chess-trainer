"""The coach: a friendly knight bust facing left, ivory coat, chestnut mane, a teal scarf. The head
and body are the same in every face; the eyes, brows and mouth carry the feeling."""
from lib import asset
from lib.paint import Flat, Path, Shaded


def seg(*pts):
    return Path.smooth(list(pts), closed=False, tension=0.5)


HEAD = [(150, 150), (158, 120), (156, 88), (146, 60), (132, 42), (124, 24), (112, 34), (98, 36), (76, 44),
        (56, 58), (40, 76), (30, 96), (32, 112), (46, 120), (66, 120), (84, 116), (96, 126), (100, 150)]
MANE = [(132, 42), (146, 60), (156, 88), (158, 120), (150, 150), (140, 150), (146, 124), (138, 104), (144, 86),
        (134, 70), (128, 54)]
EAR = [(112, 34), (114, 6), (128, 28)]


def body(c):
    L = c.layer("body")
    scarf = Path.smooth([(84, 146), (118, 138), (160, 146), (164, 168), (120, 172), (80, 166)], closed=True, tension=0.4)
    tail = Path.smooth([(150, 156), (172, 168), (176, 190), (160, 188), (150, 172)], closed=True, tension=0.4)
    chest = Path.smooth([(74, 192), (82, 150), (120, 140), (164, 150), (172, 192)], closed=True, tension=0.4)
    head = Path.smooth(HEAD, closed=True, tension=0.42)
    mane = Path.smooth(MANE, closed=True, tension=0.4).intersect(head)
    ear = Path.poly(EAR)
    for p, paint in ((chest, Shaded("coat", "dome", steps=2, soft=0.05, t0=0.2, t1=1.0)),
                     (ear, Shaded("coat", "dome", steps=2, soft=0.05, t0=0.2, t1=1.0)),
                     (head, Shaded("coat", "dome", steps=2, soft=0.05, t0=0.25, t1=1.0)),
                     (mane, Shaded("mane", "dome", steps=2, soft=0.05, t0=0.1, t1=1.0)),
                     (tail, Shaded("scarf", "dome", steps=2, soft=0.05, t0=0.1, t1=1.0)),
                     (scarf, Shaded("scarf", "dome", steps=2, soft=0.05, t0=0.2, t1=1.0))):
        L.fill(p, paint)
        L.ink(p, inner=True)
    L.fill(Path.ellipse((40, 96), 3.5, 2.5), Flat("ink"))                       # nostril
    L.ink(head.union(ear).union(chest).union(scarf).union(tail))
    return L


def eyes(L, kind):
    cx, cy = 92, 72
    if kind == "happy":
        L.ink(seg((cx - 16, cy + 3), (cx, cy - 10), (cx + 16, cy + 3)), inner=True)
        return
    if kind == "sad":
        w = Path.ellipse((cx, cy + 2), 15, 13.5)
        L.fill(w, Flat("eye")); L.ink(w, inner=True)
        L.fill(Path.ellipse((cx - 2, cy + 6), 6.5, 7.5), Flat("iris"))
        L.ink(seg((cx - 14, cy - 12), (cx, cy - 15), (cx + 12, cy - 20)), inner=True)
        return
    r = 18 if kind == "shocked" else 16
    w = Path.ellipse((cx, cy), r, r + 1)
    L.fill(w, Flat("eye")); L.ink(w, inner=True)
    if kind == "shocked":
        L.fill(Path.ellipse((cx - 1, cy), 3.2, 3.2), Flat("iris"))
    elif kind == "thinking":
        L.fill(Path.ellipse((cx + 5, cy - 6), 7.5, 8.5), Flat("iris"))
        L.fill(Path.ellipse((cx + 2, cy - 8), 2, 2), Flat("eye"))
    else:
        L.fill(Path.ellipse((cx - 3, cy + 1), 8, 9.5), Flat("iris"))
        L.fill(Path.ellipse((cx - 6, cy - 3), 2.8, 2.8), Flat("eye"))
    if kind == "proud":
        L.ink(seg((cx - 14, cy - 22), (cx, cy - 28), (cx + 14, cy - 24)), inner=True)
    elif kind == "shocked":
        L.ink(seg((cx - 14, cy - 24), (cx, cy - 30), (cx + 14, cy - 26)), inner=True)
    elif kind == "thinking":
        L.ink(seg((cx - 12, cy - 18), (cx, cy - 20), (cx + 13, cy - 17)), inner=True)


def mouth(L, kind):
    if kind in ("neutral", "thinking"):
        L.ink(seg((38, 108), (50, 110), (60, 106)) if kind == "neutral" else seg((40, 108), (52, 108), (62, 108)), inner=True)
    elif kind in ("happy", "proud"):
        m = Path.smooth([(36, 104), (62, 104), (56, 116), (44, 116)], closed=True, tension=0.4)
        L.fill(m, Flat("mouth")); L.ink(m, inner=True)
    elif kind == "shocked":
        m = Path.ellipse((50, 110), 7, 8)
        L.fill(m, Flat("mouth")); L.ink(m, inner=True)
    elif kind == "sad":
        L.ink(seg((38, 112), (50, 106), (62, 110)), inner=True)


def extras(c, kind):
    L = c.layer("extras")
    if kind in ("happy", "proud"):
        L.fill(Path.ellipse((70, 92), 8, 5), Flat("blush"), 0.6)
    if kind == "proud":
        for x, y, r in ((24, 34, 10), (44, 18, 6)):
            st = Path.poly([(x, y - r), (x + r * 0.3, y - r * 0.3), (x + r, y), (x + r * 0.3, y + r * 0.3),
                            (x, y + r), (x - r * 0.3, y + r * 0.3), (x - r, y), (x - r * 0.3, y - r * 0.3)])
            L.fill(st, Flat("spark")); L.ink(st, inner=True)
    if kind == "shocked":
        d = Path.smooth([(124, 46), (130, 58), (126, 66), (118, 62), (120, 54)], closed=True, tension=0.5)
        L.fill(d, Flat("sweat")); L.ink(d, inner=True)


def face(ctx, kind):
    c = ctx.canvas()
    L = body(c)
    eyes(L, kind)
    mouth(L, kind)
    extras(c, kind)
    return c


for _k in ("neutral", "happy", "proud", "shocked", "thinking", "sad"):
    asset(_k)(lambda ctx, k=_k: face(ctx, k))
