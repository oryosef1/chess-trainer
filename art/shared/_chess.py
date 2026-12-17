"""The chess sets' shared drawing: Staunton geometry once, painted per set by a Style.

Every piece is turned work seen from the side: a stack of lathe parts, each a profile r(y) spun
around the centre line (a vertical cylinder to the light), with domes for balls and heads. The
knight's head is carved: a closed smooth path. Geometry returns parts tagged with a role (body,
accent, mane) and a form (turn, dome, flat); a Style turns roles into paint, adds its shine, rim
and ink. The piece stands on the canvas's bottom edge (y = BASE), centred on CX, drawn for a
256 x 256 canvas. Linked into each chess game's src/ as _chess.py (art/shared is the one copy)."""
from dataclasses import dataclass, field

import zlib

import numpy as np

from lib.paint import Flat, Path, Shaded

CX = 128.0
BASE = 246.0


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
    marks: list = field(default_factory=list)      # (path, "fill" | "line" | "eye")
    wide: bool = True                              # turned pieces take the style's widening


def foot(r, top):
    """The foot every piece stands on, turned in one piece: a collar, a groove, a bead, a groove,
    the plinth."""
    knots = [(top, 0.70 * r), (top + 5, 0.84 * r), (top + 11, 0.84 * r), (top + 15, 0.73 * r), (top + 19, 0.90 * r),
             (top + 27, 0.92 * r), (top + 31, 0.85 * r), (top + 35, r), (BASE - 3, r), (BASE, 0.96 * r)]
    return lathe(knots), [seam(top + 15, 0.73 * r), seam(top + 31, 0.85 * r)]


def king():
    f, seams = foot(64.0, 194.0)
    cross = Path.rect(CX - 6, 6, CX + 6, 46, radius=2).union(Path.rect(CX - 17, 15, CX + 17, 27, radius=2))
    return Shape([(f, "body", "turn"), (lathe([(92, 21), (120, 19), (160, 26), (186, 37), (198, 44)]), "body", "turn"),
                  (disc(178, 194, 44), "accent", "turn"), (lathe([(46, 30), (58, 27), (74, 20), (86, 18)]), "body", "turn"),
                  (disc(84, 98, 33), "accent", "turn"), (disc(42, 52, 32), "body", "turn"), (cross, "accent", "flat")], seams)


def queen():
    f, seams = foot(62.0, 194.0)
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
    f, seams = foot(52.0, 198.0)
    return Shape([(f, "body", "turn"), (lathe([(132, 15), (160, 19), (188, 30), (202, 37)]), "body", "turn"),
                  (disc(126, 140, 30), "body", "turn"), (Path.ellipse((CX, 104), 26, 26), "body", "dome")], seams)


# the knight's head, facing left (clockwise from the back of the neck at the foot): the arched neck
# and mane, the ear, a dished face, the muzzle, the jaw, the throat and the chest
KNIGHT_HEAD = [
    (178, 200), (188, 168), (191, 134), (185, 100), (173, 70), (162, 46), (166, 26), (156, 8),
    (140, 22), (126, 33), (106, 43), (88, 57), (70, 77), (55, 96), (47, 113), (51, 128), (65, 135),
    (87, 131), (105, 124), (118, 136), (113, 158), (101, 182), (96, 200),
]
# the mane: a ridge down the back of the neck, its inner edge cut in locks
MANE = [
    (162, 46), (173, 70), (185, 100), (191, 134), (188, 168), (178, 200), (166, 200), (171, 182),
    (164, 170), (174, 152), (167, 140), (175, 120), (167, 108), (170, 90), (161, 80), (158, 62),
]


def knight():
    f, seams = foot(60.0, 196.0)
    head = Path.smooth(KNIGHT_HEAD, closed=True, tension=0.45)
    mane = Path.smooth(MANE, closed=True, tension=0.3).intersect(head)
    marks = [(Path.smooth([(102, 61), (114, 54), (124, 60), (113, 67)], closed=True), "eye"),
             (Path.ellipse((60, 103), 4.5, 3.2).rotated(-30, (60, 103)), "fill"),
             (Path.smooth([(49, 121), (62, 124), (78, 122)], closed=False), "line"),
             (Path.smooth([(98, 84), (112, 100), (110, 122)], closed=False), "line")]
    return Shape([(head, "body", "head"), (mane, "mane", "mane"), (f, "body", "turn")], seams, marks, wide=False)


GEOM = {"k": king, "q": queen, "r": rook, "b": bishop, "n": knight, "p": pawn}


# ---- styles ---------------------------------------------------------------------------------------

@dataclass
class Style:
    """How one set paints the shared geometry.
    body: colour -> (ramp, t0, t1); accent: (ramp, t0, t1) or None (the body's own);
    steps/soft: Shaded banding (0 = smooth); shine: "lacquer" | "gloss" | None;
    rim: colour -> a colour name on the dark piece's lit edge (or None);
    sx, sy: widening and squash of turned pieces about the foot; seams: ink the grooves;
    eye: the knight's eye, "ink" or "cartoon" (white with a pupil); flat: every form flat."""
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
    seams: bool = True
    inner: bool = True
    eye: str = "ink"
    eye_white: str | None = None
    flat: bool = False
    opacity: float = 1.0                 # body fill opacity (glass, ice: the square shows through)
    texture: object = None               # (role, form, color, paint) -> paint: marble, lava, galaxy fills
    outline: dict = field(default_factory=dict)   # colour -> the contour's colour (default the theme ink)
    glow: dict = field(default_factory=dict)      # colour -> (colour name, width, blur): a neon edge
    ink_lines: bool = True               # False: no contour at all (chalk, ink wash draw their own)
    extras: object = None                # (canvas, body, parts, outline, color) -> None: cracks, sprinkles, rivets

    def paint(self, role, form, color):
        acc = self.accent[color] if isinstance(self.accent, dict) else self.accent
        ramp, a, b = self.body[color] if role != "accent" or acc is None else acc
        if role == "mane":
            b = a + (b - a) * 0.45
        if self.flat:
            p = Shaded(ramp, "flat", t0=a, t1=b)
        else:
            kind = {"turn": "cylinder", "flat": "flat", "dome": "dome", "head": "dome", "mane": "cylinder"}[form]
            axis = (0.3, 1.0) if form == "mane" else (0.0, 1.0)
            p = Shaded(ramp, kind, steps=self.steps, soft=self.soft, t0=a, t1=b, axis=axis)
        return self.texture(role, form, color, p) if self.texture else p

    def render(self, ctx, piece, color):
        g = GEOM[piece]()
        c = ctx.canvas()
        sx, sy = (self.sx, self.sy) if g.wide else (self.knight_sx, self.sy)

        def xf(p):
            return p.scaled(sx, sy, about=(CX, BASE))

        parts = [(xf(p), role, form) for p, role, form in g.parts]
        outline = union([p for p, _, _ in parts])
        if self.glow.get(color):                                        # a neon edge: blurred under, crisp over
            gname, gw, gblur = self.glow[color]
            halo = c.layer("halo")
            halo.stroke(outline, gw * 2.2, gname)
            halo.blur(gblur)
        body = c.layer("body")
        for p, role, form in parts:
            body.fill(p, self.paint(role, form, color), self.opacity)
        self._shine(body, parts, color)
        if self.rim.get(color):
            body.rim(outline, 2.5, self.rim[color], 0.85)
        line_col = self.outline.get(color)
        if self.inner and self.ink_lines:
            for p, _, _ in parts:
                body.ink(p, inner=True, color=line_col)
        if self.seams and self.ink_lines:
            for s in g.seams:
                body.ink(xf(s), inner=True, color=line_col)
        line_col = self.outline.get(color)
        for m, kind in g.marks:
            m = xf(m)
            if kind == "line":
                body.ink(m, inner=True, color=line_col)
            elif kind == "eye" and self.eye == "cartoon":
                x0, y0, x1, y1 = m.bounds
                white = Path.ellipse(((x0 + x1) / 2, (y0 + y1) / 2), (x1 - x0) * 0.75, (y1 - y0) * 1.05)
                body.fill(white, Flat(self.eye_white))
                body.ink(white, inner=True)
                body.fill(Path.ellipse(((x0 + x1) / 2 - 2, (y0 + y1) / 2), (x1 - x0) * 0.28, (y1 - y0) * 0.5), Flat("ink"))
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
            elif form == "dome":
                cx, cy = x0 + w * 0.34, y0 + h * 0.3
                big = 1.5 if self.shine == "gloss" else 1.0
                body.fill(p.intersect(Path.ellipse((cx, cy), w * 0.1 * big, h * 0.07 * big)), Flat(col),
                          0.9 if self.shine == "gloss" else 0.5)
