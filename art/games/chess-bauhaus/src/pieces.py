"""Bauhaus pieces: each built from circles, triangles and squares, flat primary colours and a thick
black line. Its own geometry (not the shared Staunton): the shapes still say the piece (a cross for
the king, a coronet of circles for the queen, battlements for the rook, a slit mitre for the bishop,
a horse's head thrust forward from a quarter-disc neck, with an ear and a mane, for the knight, a ball
for the pawn)."""
from lib import asset
from lib.paint import Flat, Path

from _chess import FAMILIES

CX, BASE = 128.0, 244.0
COL = {"w": {"body": "cream_1", "a": "yellow", "b": "red", "foot": "cream_0"},
       "b": {"body": "char_1", "a": "blue", "b": "red", "foot": "char_0"}}


def rect(x0, y0, x1, y1):
    return Path.rect(x0, y0, x1, y1)


def tri(a, b, c):
    return Path.poly([a, b, c])


def circ(x, y, r):
    return Path.ellipse((x, y), r, r)


def foot(w=62):
    return rect(CX - w, BASE - 26, CX + w, BASE)


def shapes(piece):
    """[(path, role)] bottom to top; role: body, a (first colour), b (second), foot."""
    if piece == "p":
        return [(foot(), "foot"), (tri((CX - 44, BASE - 26), (CX + 44, BASE - 26), (CX, 108)), "body"), (circ(CX, 100, 28), "a")]
    if piece == "r":
        top = rect(CX - 54, 62, CX + 54, 104)
        for x in (-30, 0, 30):
            top = top.cut(rect(CX + x - 9, 56, CX + x + 9, 80))
        return [(foot(), "foot"), (rect(CX - 42, 100, CX + 42, BASE - 26), "body"), (top, "b")]
    if piece == "b":
        mitre = tri((CX - 42, 150), (CX + 42, 150), (CX, 40)).cut(Path.poly([(CX + 2, 92), (CX + 40, 118), (CX + 40, 128), (CX - 2, 102)]))
        return [(foot(), "foot"), (rect(CX - 30, 146, CX + 30, BASE - 26), "body"), (mitre, "b"), (circ(CX, 34, 13), "a")]
    if piece == "n":
        # a horse from flat shapes: a quarter disc for the arched neck, a wedge of a head thrust forward
        # to a square muzzle, a triangle ear up and back, a red quarter ring for the mane, a round eye
        top = BASE - 26
        neck = circ(CX - 30, top, 94).intersect(rect(CX - 30, top - 94, CX + 64, top))
        head = Path.poly([(CX + 20, 60), (CX - 24, 48), (CX - 82, 106), (CX - 78, 134), (CX + 14, 138)])
        head = head.cut(tri((CX - 84, 121), (CX - 58, 124), (CX - 84, 128)))                       # the mouth
        mane = circ(CX - 30, top, 94).cut(circ(CX - 30, top, 78)).intersect(rect(CX - 6, top - 94, CX + 64, top))
        ear = tri((CX - 2, 56), (CX + 22, 64), (CX + 16, 26))
        return [(foot(), "foot"), (neck.union(head), "body"), (mane, "b"), (ear, "b"), (circ(CX - 20, 78, 9), "a")]
    if piece == "q":
        return [(foot(74), "foot"), (tri((CX - 54, BASE - 26), (CX + 54, BASE - 26), (CX, 82)), "body"),
                (rect(CX - 46, 70, CX + 46, 96), "b")] + [(circ(CX + dx, 56, 11), "a") for dx in (-34, 0, 34)]
    if piece == "k":
        cross = rect(CX - 9, 8, CX + 9, 66).union(rect(CX - 28, 22, CX + 28, 40))
        return [(foot(78), "foot"), (rect(CX - 48, 86, CX + 48, BASE - 26), "body"), (rect(CX - 60, 66, CX + 60, 90), "b"), (cross, "a")]
    raise KeyError(piece)


def render(ctx, piece, color, family="studio"):
    c = ctx.canvas()
    layer = c.layer("body")
    if family == "classic":                              # the classic silhouettes, flat in the set's colours
        g = FAMILIES["classic"][piece]()
        parts = [(p, {"body": "body", "accent": "a", "mane": "b"}[role]) for p, role, _ in g.parts]
        seams = g.seams
    else:
        parts, seams = shapes(piece), []
    for p, role in parts:
        layer.fill(p, Flat(COL[color][role]))
    for p, _ in parts:
        layer.ink(p, inner=True)
    for s_ in seams:
        layer.ink(s_, inner=True)
    outline = parts[0][0]
    for p, _ in parts[1:]:
        outline = outline.union(p)
    layer.ink(outline)
    if family == "classic":                              # a heavier contour: the cream pieces stay on the cream squares
        layer.stroke(outline, 5.0, "ink")
    return c


for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: render(ctx, piece, col, "classic"))
