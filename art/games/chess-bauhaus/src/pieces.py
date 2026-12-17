"""Bauhaus pieces: each built from circles, triangles and squares, flat primary colours and a thick
black line. Its own geometry (not the shared Staunton): the shapes still say the piece (a cross for
the king, a coronet of circles for the queen, battlements for the rook, a slit mitre for the bishop,
a horse's head of a quarter circle and an ear for the knight, a ball for the pawn)."""
from lib import asset
from lib.paint import Flat, Path

CX, BASE = 128.0, 244.0
COL = {"w": {"body": "cream_1", "a": "yellow", "b": "red", "foot": "cream_0"},
       "b": {"body": "char_1", "a": "blue", "b": "red", "foot": "char_0"}}


def rect(x0, y0, x1, y1):
    return Path.rect(x0, y0, x1, y1)


def tri(a, b, c):
    return Path.poly([a, b, c])


def circ(x, y, r):
    return Path.ellipse((x, y), r, r)


def foot():
    return rect(CX - 62, BASE - 26, CX + 62, BASE)


def shapes(piece):
    """[(path, role)] bottom to top; role: body, a (first colour), b (second), foot."""
    if piece == "p":
        return [(foot(), "foot"), (tri((CX - 44, BASE - 26), (CX + 44, BASE - 26), (CX, 120)), "body"), (circ(CX, 110, 30), "a")]
    if piece == "r":
        top = rect(CX - 54, 62, CX + 54, 104)
        for x in (-30, 0, 30):
            top = top.cut(rect(CX + x - 9, 56, CX + x + 9, 80))
        return [(foot(), "foot"), (rect(CX - 42, 100, CX + 42, BASE - 26), "body"), (top, "b")]
    if piece == "b":
        mitre = tri((CX - 42, 150), (CX + 42, 150), (CX, 40)).cut(Path.poly([(CX + 2, 92), (CX + 40, 118), (CX + 40, 128), (CX - 2, 102)]))
        return [(foot(), "foot"), (rect(CX - 30, 146, CX + 30, BASE - 26), "body"), (mitre, "b"), (circ(CX, 34, 13), "a")]
    if piece == "n":
        neck = rect(CX - 14, 118, CX + 50, BASE - 26)
        head = circ(CX + 50, 122, 100).intersect(rect(CX - 50, 22, CX + 50, 122))       # a quarter circle: crown to muzzle
        muzzle = rect(CX - 78, 92, CX - 20, 132)
        ear = tri((CX + 18, 30), (CX + 50, 30), (CX + 46, 0))
        return [(foot(), "foot"), (neck, "body"), (head.union(muzzle), "body"), (ear, "b"), (circ(CX + 6, 70, 10), "a")]
    if piece == "q":
        return [(foot(), "foot"), (tri((CX - 50, BASE - 26), (CX + 50, BASE - 26), (CX, 82)), "body"),
                (rect(CX - 46, 70, CX + 46, 96), "b")] + [(circ(CX + dx, 56, 11), "a") for dx in (-34, 0, 34)]
    if piece == "k":
        cross = rect(CX - 9, 8, CX + 9, 66).union(rect(CX - 28, 22, CX + 28, 40))
        return [(foot(), "foot"), (rect(CX - 44, 86, CX + 44, BASE - 26), "body"), (rect(CX - 54, 66, CX + 54, 90), "b"), (cross, "a")]
    raise KeyError(piece)


def render(ctx, piece, color):
    c = ctx.canvas()
    layer = c.layer("body")
    parts = shapes(piece)
    for p, role in parts:
        layer.fill(p, Flat(COL[color][role]))
    for p, _ in parts:
        layer.ink(p, inner=True)
    outline = parts[0][0]
    for p, _ in parts[1:]:
        outline = outline.union(p)
    layer.ink(outline)
    return c


for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: render(ctx, piece, col))
