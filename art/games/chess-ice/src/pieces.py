"""Ice pieces: White is clear faceted ice (see-through, three hard steps, white glints); Black is
deep frozen blue under frost, split by white cracks. Shared geometry (art/shared/_chess.py)."""
from lib import asset
from lib.paint import Mottle

from _chess import Style, veins


def frost(role, form, color, p):
    if color == "b":
        return Mottle(p, "ice_2", scale=2.2, threshold=0.62, strength=0.35, seed=3)
    return p


def cracks(c, body, parts, outline, color, rng):
    veins(body, outline, "frost" if color == "b" else "ice_0", rng, n=2, width=(1.6, 0.4),
          opacity=0.8 if color == "b" else 0.5, branch=0.9)


ICE = Style(
    body={"w": ("ice", 0.0, 1.0), "b": ("deep", 0.0, 0.62)},
    steps=3, soft=0.03,
    shine="gloss", shine_col={"ice": "frost", "deep": "ice_2"},
    rim={"w": "frost", "b": "deep_4"},
    texture=frost, extras=cracks,
    sx=1.22,
)
ICE_W_OPACITY = 0.9
# the classic silhouettes: White drawn in deep blue (outline, rim and detail lines), the weight of Black's, so it holds on the pale squares too
ICE_C = replace(ICE, rim={"w": "deep_3", "b": "deep_4"}, outline={"w": "deep_2", "b": "deep_4"}, outline_w=7.0, detail_w=7.0)


def render(ctx, piece, col, family="studio"):
    st = ICE_C if family == "classic" else ICE
    st.opacity = ICE_W_OPACITY if col == "w" else 1.0
    return st.render(ctx, piece, col, family)


for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}")(lambda ctx, col=col, piece=piece: render(ctx, piece, col))

# the same set painted on the classic family's silhouettes (pieces/<set>-classic.svg)
for col in "wb":
    for piece in "kqrbnp":
        asset(f"{col}{piece}_c")(lambda ctx, col=col, piece=piece: render(ctx, piece, col, "classic"))
