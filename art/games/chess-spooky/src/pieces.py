"""Halloween pieces: White is a glowing carved pumpkin (ribbed orange, green trim), Black is witch
black with a ghost-green glow. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Flat, Path

from _chess import CX, Style


def ribs(c, body, parts, outline, color, rng):
    if color != "w":
        return
    for p, role, form in parts:
        if role == "accent" or form not in ("turn", "dome", "ball"):
            continue
        x0, y0, x1, y1 = p.bounds
        w = x1 - x0
        if w < 30:
            continue
        for k in (-0.3, 0.0, 0.3):
            x = (x0 + x1) / 2 + k * w
            rib = Path.smooth([(x, y0 + 2), (x + k * 6, (y0 + y1) / 2), (x, y1 - 2)], closed=False)
            body.ink(rib, inner=True, color="pump_1")


SPOOKY = Style(
    body={"w": ("pump", 0.15, 1.0), "b": ("witch", 0.0, 1.0)},
    accent={"w": ("stem", 0.0, 1.0), "b": ("witch", 0.5, 1.0)},
    shine="lacquer", shine_col={"pump": "pump_4", "witch": "witch_3", "stem": "stem_1"},
    glow={"w": ("pump_3", 1.6, 6.0), "b": ("ghost", 2.4, 8.0)},
    rim={"b": "witch_3"},
    extras=ribs,
    sx=1.28, sy=0.97, knight_sx=1.06,
    eye="cartoon", eye_white="ghost",
)

for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: SPOOKY.render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: SPOOKY.render(ctx, piece, col, "classic"))
