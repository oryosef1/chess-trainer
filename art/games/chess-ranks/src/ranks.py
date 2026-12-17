"""Rank emblems: a medal per rank, the rank's piece in the tier's metal on the rank's enamel.

The frame grows with the rank, so the ladder reads at a glance:
pawn a round medal; knight a round medal in a beaded ring; bishop a shield; rook a shield with
battlements; queen a shield in a laurel wreath; king a shield, the wreath and a crown with a gem;
grandmaster a twelve-point star, the wreath, the crown and a big gem. The tier is the metal
(I bronze, II silver, III gold) and as many small stars under the piece. The pieces are the sets'
own Staunton geometry (art/shared/_chess.py), scaled onto the medal."""
import math

from lib import asset
from lib.paint import Flat, Path, Shaded

from _chess import BASE, CX, GEOM, union

C = 96.0
METAL = {1: "bronze", 2: "silver", 3: "gold", 0: "gold"}
PIECE = {"pawn": "p", "knight": "n", "bishop": "b", "rook": "r", "queen": "q", "king": "k", "grandmaster": "k"}


def shield(w=64, top=26, bottom=176, flat=False):
    """A heater shield: straight top, sides curving into a point."""
    pts = [(C - w, top), (C + w, top), (C + w, top + 70), (C + w * 0.55, bottom - 26), (C, bottom), (C - w * 0.55, bottom - 26), (C - w, top + 70)]
    return Path.smooth(pts, closed=True, tension=0.3) if not flat else Path.poly(pts)


def battlements(base):
    """Three merlons standing on the shield's top edge."""
    x0, y0, x1, y1 = base.bounds
    w = (x1 - x0)
    return [Path.rect(x0 + w * f - 13, y0 - 16, x0 + w * f + 13, y0 + 8, radius=2) for f in (0.14, 0.5, 0.86)]


def star(cx, cy, r_out, r_in, n=5, rot=-math.pi / 2):
    pts = []
    for k in range(2 * n):
        r = r_out if k % 2 == 0 else r_in
        a = rot + math.pi * k / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return Path.poly(pts)


def wreath(side):
    """A laurel branch on one side: seven leaves along an arc from the bottom up the side, each
    along the arc and tilted outward. Returns the leaves (separate paths, inked one by one)."""
    leaves = []
    for k in range(10):
        t = k / 9
        th = math.radians(100 + 115 * t) if side < 0 else math.radians(80 - 115 * t)
        x, y = C + 84 * math.cos(th), C + 6 + 84 * math.sin(th)
        tangent = math.degrees(th) + 90
        tilt = tangent + (28 if side < 0 else -28)
        leaves.append(Path.ellipse((x, y), 14, 6.5).rotated(tilt, (x, y)))
    return leaves


def crown():
    band = Path.rect(C - 30, 18, C + 30, 30, radius=3)
    points = Path.poly([(C - 30, 20), (C - 34, -2), (C - 16, 12), (C, -8), (C + 16, 12), (C + 34, -2), (C + 30, 20)])
    return band.union(points)


def piece(kind, height):
    """The rank's piece, scaled to `height`, standing so its middle sits a little above the centre."""
    g = GEOM[kind]()
    parts = [p.scaled(1.2 if g.wide else 1.0, 1.0, about=(CX, BASE)) for p, _, _ in g.parts]
    u = union(parts)
    x0, y0, x1, y1 = u.bounds
    s = height / (y1 - y0)
    return [p.scaled(s, s, about=((x0 + x1) / 2, (y0 + y1) / 2)).moved(C - (x0 + x1) / 2, C - 6 - (y0 + y1) / 2) for p in parts]


def emblem(ctx, rank, tier):
    c = ctx.canvas()
    L = c.layer("medal")
    metal, enamel = METAL[tier], ("gm" if rank == "grandmaster" else rank)
    hi = f"{metal}_3"
    if rank in ("pawn", "knight"):
        outer = Path.ellipse((C, C), 74, 74) if rank == "pawn" else Path.ellipse((C, C), 80, 80)
        inner = Path.ellipse((C, C), 62, 62) if rank == "pawn" else Path.ellipse((C, C), 64, 64)
    elif rank == "grandmaster":
        outer = star(C, C + 4, 90, 70, 12)
        inner = Path.ellipse((C, C + 4), 58, 58)
    else:
        outer = shield(70, 24, 182)
        inner = shield(56, 38, 164)
    extras = []
    if rank in ("queen", "king", "grandmaster"):
        extras += wreath(-1) + wreath(1)
    for e in extras:
        L.fill(e, Shaded(metal, "dome", t0=0.1, t1=1.0))
        L.ink(e)
    if rank == "rook":
        for m in battlements(outer):
            L.fill(m, Shaded(metal, "cylinder", t0=0.1, t1=1.0))
            L.ink(m)
    L.fill(outer, Shaded(metal, "dome", t0=0.05, t1=1.0))
    if rank == "knight":                                            # the beaded ring
        for k in range(24):
            a = 2 * math.pi * k / 24
            L.fill(Path.ellipse((C + 72 * math.cos(a), C + 72 * math.sin(a)), 3.2, 3.2), Shaded(metal, "dome", t0=0.3, t1=1.0))
    L.fill(inner, Shaded(enamel, "dome", t0=0.0, t1=1.0))
    L.ink(inner, inner=True)
    parts = piece(PIECE[rank], 96 if rank != "grandmaster" else 90)
    for p in parts:
        L.fill(p, Shaded(metal, "cylinder", t0=0.15, t1=1.0))
    for p in parts:
        L.ink(p, inner=True)
    n = tier if tier else 0
    for k in range(n):
        x = C + (k - (n - 1) / 2) * 16
        s = star(x, 150 if rank in ("pawn", "knight", "grandmaster") else 146, 7, 3)
        L.fill(s, Flat(hi))
        L.ink(s, inner=True)
    if rank == "grandmaster":
        gem = Path.ellipse((C, 160), 11, 11)
        L.fill(gem, Shaded("gem", "dome", t0=0.0, t1=1.0))
        L.ink(gem, inner=True)
    L.ink(outer)                      # each shape inked on its own: a multi-part path would draw lines between parts
    if rank in ("king", "grandmaster"):                            # the crown sits on the top edge, over it
        cr = crown().moved(0, 4 if rank == "king" else -2)
        L.fill(cr, Shaded(metal, "dome", t0=0.1, t1=1.0))
        L.ink(cr)
        if rank == "king":
            gem = Path.ellipse((C, 24), 5, 5)
            L.fill(gem, Shaded("gem", "dome", t0=0.0, t1=1.0))
            L.ink(gem, inner=True)
    return c


for _rank in ("pawn", "knight", "bishop", "rook", "queen", "king"):
    for _tier in (1, 2, 3):
        asset(f"{_rank}{_tier}")(lambda ctx, r=_rank, t=_tier: emblem(ctx, r, t))
asset("grandmaster")(lambda ctx: emblem(ctx, "grandmaster", 0))
