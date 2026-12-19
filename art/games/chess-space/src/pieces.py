"""Space pieces: pale moon rock with craters against pieces cut from a galaxy (violet, nebula clouds,
stars inside). Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Mottle, Path

from dataclasses import replace

from _chess import Style


def surface(role, form, color, p):
    if color == "b":
        return Mottle(p, "neb_0", scale=26.0, threshold=0.6, strength=0.3, seed=2)          # a calm nebula: no lumps
    return Mottle(p, "moon_1", scale=5.0, threshold=0.62, strength=0.3, seed=6)


def detail(c, body, parts, outline, color, rng):
    x0, y0, x1, y1 = outline.bounds
    area = (x1 - x0) * (y1 - y0)
    if color == "b":
        for _ in range(int(area / 260)):
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            r = 0.7 if rng.random() < 0.85 else 1.5
            body.fill(Path.ellipse((x, y), r, r).intersect(outline), Flat("star"), 0.95)
        glints = c.layer("glints")
        for _ in range(3):
            x, y = rng.uniform(x0 + 10, x1 - 10), rng.uniform(y0 + 10, y1 - 10)
            if outline.coverage((256, 256))[int(y), int(x)] > 0.5:
                glints.glow((x, y), 7, "neb_1", 0.8)
    else:
        for _ in range(int(area / 1500)):
            x, y, r = rng.uniform(x0, x1), rng.uniform(y0, y1), rng.uniform(2.0, 5.0)
            crater = Path.ellipse((x, y), r, r * 0.8)
            body.fill(crater.intersect(outline), Flat("moon_1"), 0.8)
            body.fill(Path.ellipse((x + r * 0.25, y + r * 0.2), r * 0.7, r * 0.55).intersect(outline), Flat("moon_3"), 0.7)


def surface_calm(role, form, color, p):
    if color == "b":
        return Mottle(p, "neb_0", scale=30.0, threshold=0.7, strength=0.12, seed=2)
    return Mottle(p, "moon_1", scale=5.0, threshold=0.62, strength=0.3, seed=6)


def detail_calm(c, body, parts, outline, color, rng):
    if color == "b":                                   # a few stars only: the queen's points and the king's cross stay clean
        x0, y0, x1, y1 = outline.bounds
        for _ in range(int((x1 - x0) * (y1 - y0) / 1400)):
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            body.fill(Path.ellipse((x, y), 0.9, 0.9).intersect(outline), Flat("star"), 0.9)
    else:
        detail(c, body, parts, outline, color, rng)


SPACE = Style(
    body={"w": ("moon", 0.1, 1.0), "b": ("gal", 0.0, 1.0)},
    shine="lacquer", shine_col={"moon": "moon_4", "gal": "gal_3"},
    rim={"b": "lav"},
    glow={"b": ("lav", 1.4, 5.0)},
    texture=surface, extras=detail,
    sx=1.22,
)

SPACE_C = replace(SPACE, texture=surface_calm, extras=detail_calm, body={"w": ("moon", 0.1, 1.0), "b": ("gal", 0.0, 0.3)}, detail_w=6.5)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: SPACE.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: SPACE_C.render(ctx, piece, col, "classic"))
