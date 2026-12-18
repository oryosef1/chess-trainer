"""Can you read the board at a glance? A measured check of every set as the app shows it (run after
export_app.py, from the artgen2 checkout's venv):

    cd ~/ag2-chess && uv run python ~/ct-wt/art-pn/art/readcheck.py ~/ct-wt/art-pn [--built] [set ...]

It reads the exported files: img/boards/<set>.webp (Study: its flat colours from img/sets/sets.json),
the piece sprites lib/cm-assets/pieces/<set>.svg and the overlay colours in css/. --built reads the
builds instead (art/games/chess-<set>/build/, cut to the grid for the pixel sets, as export_app.py
does), to try a change before exporting it. Squares are taken at the board image's own 128 px; a
piece is drawn at 38/40 of its square, as cm-chessboard does.
Lightness is CIE L* (0-100); colour distance is CIE76 delta E.

1. squares: the median L* over each square's centre (its middle half); light minus dark, each the
   median over its 32 squares.
2. edge: each piece colour on each square colour: how far the piece's outer 3 px ring stands from the
   square behind it (the bare square, blurred 3 px). Along the silhouette, the ring's mean |L*
   difference| within 2 px (a hairline counts by its width); its 10th percentile (90% of the outline
   reaches it); the median over the 32 squares; the weakest of the six pieces.
3. noise: the decoration's lines inside a square, away from the pieces (outside every piece's
   footprint; the board image's outer FRAME px are its frame, not a square): L* minus its 2 px blur
   (fine lines: cracks, veins, seams) and its 2 px blur minus its 8 px blur (glows); per square, the
   98th percentile of the larger; the worst square.
4. coords: the board's coordinates (small, 8 of the 40 units, in the corners): their colours as
   js/looks.js coordColours picks them (the other square's colour at 4.5:1, else near-white or near-black),
   against every square's corner where they sit (its median colour); WCAG contrast, the weakest square.
5. overlays (the last-move tint, dots, arrows): no longer here. Since the board marks became each set's
   own (css: [data-marks=<id>]), tools/markcheck.mjs checks them against every board (tests/marks.test.mjs).

The floors and the ceiling (FLOOR) come from the sets that read well (Club Night, Study, Marble),
measured before this check existed:
- squares >= 13: two thirds of Study's 19.8, the closest pair of the three (Club 28.7, Marble 65.9);
- edge >= 10: Club Night's weakest outline, 11.3 (its black pawn on the dark felt), is the faintest
  that reads clearly at a glance (Study's weakest is 16.5); Marble's black on its green squares
  measured 5.9, its one weak spot (now darker Nero with a grey edge);
- noise <= 12: about twice the busiest of the three (Marble's veins, 5.6);
Prints a table; exits 1 if a set fails. Then a size table: each piece's ink (its alpha, summed) against
the king's, the pawn against the bishop, and how far under the king's top the knight's ear stops
(targets, marked "!" when missed, not failed: knight 1.10-1.16 x the king, pawn 0.82-0.88 x the
bishop, the ear at least 3.5% of the square under the king's top), and a fit table: each piece's ink
box as a share of the square and the feet's height above its bottom edge (targets: king 86-90% high
x 64-68% wide, pawn 64-70% x 50-54%, feet 5-7%; see fit.py; the coordinates are small, in the
corners, under the pieces)."""
import base64
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
ROOT = Path(ARGS[0]).expanduser() if ARGS else Path.cwd()
ONLY = ARGS[1:]
BUILT = "--built" in sys.argv
S = 128                                   # a square, px (the board image is 1024)
FLOOR = {"squares": 13.0, "edge": 10.0, "noise": 12.0, "coords": 4.5}   # noise: a ceiling
PIECES = [c + p for c in "wb" for p in "kqrbnp"]
OWN_GEOMETRY = {"bauhaus"}               # sets that draw their own pieces: no knight-size target (Bauhaus's was 1.01 before)
FRAME = 8                                 # px at the board image's edge: its frame (Lava's molten rim), not a square


# ---- colour ----------------------------------------------------------------------------------------

def _lin(rgb):
    c = np.asarray(rgb, float) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def _f(t):
    return np.where(t > 216 / 24389, np.cbrt(t), (24389 / 27 * t + 16) / 116)


def lstar(rgb):
    return 116 * _f(_lin(rgb) @ np.array([0.2126, 0.7152, 0.0722])) - 16


def lab(rgb):
    xyz = _lin(rgb) @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]])
    fx, fy, fz = (_f(xyz[..., i] / w) for i, w in enumerate((0.95047, 1.0, 1.08883)))
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)


def hexrgba(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float), (int(h[6:8], 16) / 255 if len(h) == 8 else 1.0)


# ---- filters (numpy only) ----------------------------------------------------------------------------

def blur(a, sigma):
    r = max(1, int(3 * sigma + 0.5))
    x = np.arange(-r, r + 1)
    k = np.exp(-x * x / (2 * sigma * sigma))
    k /= k.sum()
    p = np.pad(a, r, mode="reflect")
    p = np.lib.stride_tricks.sliding_window_view(p, 2 * r + 1, axis=0) @ k
    return np.lib.stride_tricks.sliding_window_view(p, 2 * r + 1, axis=1) @ k


def maxf(a, r):
    return np.lib.stride_tricks.sliding_window_view(np.pad(a, r, mode="edge"), (2 * r + 1, 2 * r + 1)).max(axis=(-1, -2))


def boxsum(a, r):
    return np.lib.stride_tricks.sliding_window_view(np.pad(a, r), (2 * r + 1, 2 * r + 1)).sum(axis=(-1, -2))


def erode(m, n=1):
    for _ in range(n):
        m = np.lib.stride_tricks.sliding_window_view(np.pad(m, 1, constant_values=False), (3, 3)).all(axis=(-1, -2))
    return m


def dilate(m, n=1):
    return ~erode(~m, n)


# ---- what the app shows -------------------------------------------------------------------------------

def built(s, aid):
    """A build's PNG as the app gets it (export_app.py: the pixel sets cut to their grid)."""
    sys.path.insert(0, str(ROOT / "art"))
    from pixelate import PIXEL, palette, pixelate
    im = Image.open(ROOT / "art" / "games" / f"chess-{s['id']}" / "build" / aid / f"{aid}.png").convert("RGBA")
    if s["id"] in PIXEL:
        im = pixelate(im, PIXEL[s["id"]] * (4 if aid == "board" else 1), palette(ROOT / "art" / "themes" / f"ct-{s['id']}"))
    return im


def squares(s):
    """The 64 squares (128 px RGB float), a8 first, row by row, and whether each is light."""
    b = ROOT / "img" / "boards" / f"{s['id']}.webp"
    if s["board"]:
        im = np.asarray((built(s, "board") if BUILT else Image.open(b)).convert("RGB").resize((8 * S, 8 * S), Image.NEAREST if s["pixel"] else Image.LANCZOS), float)
        sq = [im[r * S:(r + 1) * S, f * S:(f + 1) * S] for r in range(8) for f in range(8)]
    else:
        sq = [np.broadcast_to(hexrgba(s["light"] if (r + f) % 2 == 0 else s["dark"])[0], (S, S, 3)).copy()
              for r in range(8) for f in range(8)]
    return sq, [(i // 8 + i % 8) % 2 == 0 for i in range(64)]


def tiles(s):
    """pid -> (RGBA image, (x, y, w, h) in the square's 40 units): what the app draws, from the exported
    sprite's <image>, or with --built the builds fitted as export_app.py does (fit.py, then the grid)."""
    if BUILT:
        sys.path.insert(0, str(ROOT / "art"))
        from fit import params, place
        from pixelate import PIXEL, palette, pixelate
        raw = {pid: Image.open(ROOT / "art" / "games" / f"chess-{s['id']}" / "build" / pid / f"{pid}.png").convert("RGBA")
               for pid in PIECES}
        sc, sx, foot = params(raw["wk"], raw["wp"], s["id"])
        out = {pid: place(im, sc, sx, foot) for pid, im in raw.items()}
        if s["id"] in PIXEL:
            pal = palette(ROOT / "art" / "themes" / f"ct-{s['id']}")
            out = {pid: pixelate(im, round(PIXEL[s["id"]] * 40 / 38), pal) for pid, im in out.items()}
        return {pid: (im, (0.0, 0.0, 40.0, 40.0)) for pid, im in out.items()}
    svg = (ROOT / "lib" / "cm-assets" / "pieces" / f"{s['id']}.svg").read_text()
    out = {}
    for pid, attrs, data in re.findall(r'<g id="(\w\w)"><image ([^>]*?)href="data:image/webp;base64,([^"]+)"', svg):
        box = tuple(float(re.search(rf'\b{k}="([\d.]+)"', attrs).group(1)) for k in ("x", "y", "width", "height"))
        out[pid] = (Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA"), box)
    return out


def pieces(s):
    """pid -> (rgb, alpha) of the piece in an S px square, placed as the sprite's <image> says
    (premultiplied resampling, as a browser does; nearest for the pixel sets)."""
    out = {}
    for pid, (im, (x, y, w, h)) in tiles(s).items():
        pw, ph = round(S * w / 40), round(S * h / 40)
        im = im.resize((pw, ph), Image.NEAREST) if s["pixel"] else im.convert("RGBa").resize((pw, ph), Image.LANCZOS).convert("RGBA")
        canvas = Image.new("RGBA", (S, S))
        canvas.paste(im, (round(S * x / 40), round(S * y / 40)))
        arr = np.asarray(canvas, float)
        out[pid] = (arr[..., :3], arr[..., 3] / 255)
    return out


def fit_row(s):
    """Each piece's ink box as a share of the square: {pid: (height, width)}, and the feet's height
    above the square's bottom edge (the king's)."""
    out, base = {}, 0.0
    for pid, (im, (x, y, w, h)) in tiles(s).items():
        a = np.asarray(im)[..., 3] > 127
        ys, xs = np.nonzero(a)
        H, W = a.shape
        out[pid] = ((ys.max() - ys.min() + 1) / H * h / 40, (xs.max() - xs.min() + 1) / W * w / 40)
        if pid == "wk":
            base = 1 - (y + (ys.max() + 1) / H * h) / 40
    return out, base


def wcag(rgb):
    return float(_lin(np.asarray(rgb, float)) @ np.array([0.2126, 0.7152, 0.0722]))


def ratio(a, b):
    x, y = wcag(a), wcag(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def on_square(sq, other):
    """js/looks.js onSquare: the other square's colour when it stands out at 4.5:1, else near-white or near-black."""
    if ratio(other, sq) >= 4.5:
        return other
    white, black = hexrgba("#f4f4f0")[0], hexrgba("#16181a")[0]
    return white if ratio(white, sq) >= ratio(black, sq) else black


def coords(s, sq, light):
    """The weakest contrast of a coordinate on the corner it sits in: files bottom-right, ranks top-left."""
    if s["board"]:
        mean = lambda q: np.asarray(q[S // 4:3 * S // 4, S // 4:3 * S // 4].reshape(-1, 3).mean(0))   # as export_app.py
        lt, dk = mean(sq[0]), mean(sq[1])
    else:
        lt, dk = hexrgba(s["light"])[0], hexrgba(s["dark"])[0]
    col = {True: on_square(lt, dk), False: on_square(dk, lt)}
    c = S // 4                                                      # a corner patch, 10 of the 40 units
    worst = 99.0
    for i, q in enumerate(sq):
        r, f = divmod(i, 8)
        for patch in ([q[-c:, -c:]] if r == 7 else []) + ([q[:c, :c]] if f == 0 else []):
            worst = min(worst, ratio(col[light[i]], np.median(patch.reshape(-1, 3), axis=0)))
    return worst


def centre(a):
    return a[S // 4:3 * S // 4, S // 4:3 * S // 4]


def edge_score(sq_rgb, bg_l, rgb, a):
    mask = a >= 0.5
    if mask.sum() < 50:
        return 99.0
    comp = rgb * a[..., None] + sq_rgb * (1 - a[..., None])
    ring = mask & ~erode(mask, 3)
    c = np.where(ring, np.abs(lstar(comp) - bg_l), 0.0)
    line = mask & ~erode(mask, 1)
    near = boxsum(c, 2) / np.maximum(boxsum(ring.astype(float), 2), 1)          # the ring's mean within 2 px
    return float(np.percentile(near[line], 10))


def measure(s):
    sq, light = squares(s)
    L = [lstar(q) for q in sq]
    med = np.array([np.median(centre(l)) for l in L])
    lit, drk = np.median(med[np.array(light)]), np.median(med[~np.array(light)])
    pcs = pieces(s)
    bg = [blur(l, 3.0) for l in L]
    edge = {}
    for col in "wb":
        for kind, want in (("L", True), ("D", False)):
            idx = [i for i in range(64) if light[i] == want]
            per_piece = [np.median([edge_score(sq[i], bg[i], *pcs[col + p]) for i in idx]) for p in "kqrbnp"]
            edge[col + kind] = (min(per_piece), "kqrbnp"[int(np.argmin(per_piece))])
    foot = np.zeros((S, S), bool)
    for _, a in pcs.values():
        foot |= a > 0.1
    away = ~dilate(foot, 4)
    worst, where = 0.0, ""
    for i, l in enumerate(L):
        b2 = blur(l, 2.0)
        hf = np.maximum(np.abs(l - b2), np.abs(b2 - blur(l, 8.0)))
        inside = away.copy()
        r, f = divmod(i, 8)
        if r == 0:
            inside[:FRAME] = False
        if r == 7:
            inside[-FRAME:] = False
        if f == 0:
            inside[:, :FRAME] = False
        if f == 7:
            inside[:, -FRAME:] = False
        v = float(np.percentile(hf[inside], 98))
        if v > worst:
            worst, where = v, "abcdefgh"[i % 8] + str(8 - i // 8)
    return {"squares": float(lit - drk), "light": float(lit), "dark": float(drk), "edge": edge, "noise": worst,
            "noise_at": where, "coords": coords(s, sq, light)}


def size_row(s):
    """Ink ratios and how far under the king's top the knight's ear stops (% of the square)."""
    pcs = pieces(s)
    ink = {pid: float(a.sum()) for pid, (_, a) in pcs.items()}
    k = (ink["wk"] + ink["bk"]) / 2
    rel = {q: (ink["w" + q] + ink["b" + q]) / 2 / k for q in "qrbnp"}
    top = lambda pid: int(np.argmax(pcs[pid][1].max(axis=1) > 0.5))
    gap = (top("wn") - top("wk")) / S * 100
    return rel, (ink["wp"] + ink["bp"]) / (ink["wb"] + ink["bb"]), gap


def verdict(m):
    fails = []
    if m["squares"] < FLOOR["squares"]:
        fails.append("squares")
    fails += [f"edge {k}" for k, (v, _) in m["edge"].items() if v < FLOOR["edge"]]
    if m["noise"] > FLOOR["noise"]:
        fails.append("noise")
    if m["coords"] < FLOOR["coords"]:
        fails.append("coords")
    return fails


SETS = json.loads((ROOT / "img" / "sets" / "sets.json").read_text())


def main():
    print(f"floors: squares >= {FLOOR['squares']} L*, edge >= {FLOOR['edge']} L*, noise <= {FLOOR['noise']} L*, "
          f"coords >= {FLOOR['coords']}:1"
          f"{'  [builds]' if BUILT else ''}  (the marks: tools/markcheck.mjs)")
    head = (f"{'set':10} {'sq L/D':>11} {'dL':>5} | {'edge wL':>8} {'wD':>7} {'bL':>7} {'bD':>7} | {'noise':>9} | "
            f"{'coords':>6} | verdict")
    print(head)
    print("-" * len(head))
    bad = 0
    for s in SETS:
        if ONLY and s["id"] not in ONLY:
            continue
        m = measure(s)
        f = verdict(m)
        bad += bool(f)
        e = m["edge"]
        print(f"{s['id']:10} {m['light']:5.1f}/{m['dark']:<5.1f} {m['squares']:5.1f} | "
              + " ".join(f"{e[k][0]:5.1f}{e[k][1]:>2}" for k in ("wL", "wD", "bL", "bD"))
              + f" | {m['noise']:5.1f} {m['noise_at']:>3} | {m['coords']:5.1f}  | "
              + f"{'ok' if not f else 'FAIL: ' + ', '.join(f)}")
    print(f"{bad} set(s) fail")
    print("\nsizes: ink against the king's (Q R B N P), the pawn against the bishop, the knight's ear under the king's top "
          "(% of the square); ! = off target (N 1.10-1.16, P/B 0.82-0.88, ear >= 3.5)")
    print("fit: each piece's ink box in the square, height x width (%), the feet above the bottom edge; "
          "! = off target (K 86-90 x 64-68, P 64-70 x 50-54, feet 5-7)")
    print(f"{'set':10} {'Q':>5} {'R':>5} {'B':>5} {'N':>6} {'P':>5} {'P/B':>6} {'ear':>5} | {'K':>9} {'Q':>7} {'R':>7} {'B':>7} "
          f"{'N':>7} {'P':>9} {'feet':>5}")
    for s in SETS:
        if ONLY and s["id"] not in ONLY:
            continue
        rel, pb, gap = size_row(s)
        flag = lambda ok: " " if ok else "!"
        n_ok = s["id"] in OWN_GEOMETRY or 1.10 <= round(rel["n"], 2) <= 1.16
        box, feet = fit_row(s)
        hw = lambda pid: (round(box[pid][0] * 100), round(box[pid][1] * 100))
        k, p = hw("wk"), hw("wp")
        k_ok = 86 <= k[0] <= 90 and 64 <= k[1] <= 68
        p_ok = 64 <= p[0] <= 70 and 50 <= p[1] <= 54
        print(f"{s['id']:10} {rel['q']:5.2f} {rel['r']:5.2f} {rel['b']:5.2f} {rel['n']:5.2f}{flag(n_ok)} "
              f"{rel['p']:5.2f} {pb:5.2f}{flag(0.82 <= round(pb, 2) <= 0.88)} {gap:4.1f}{flag(gap >= 3.5)} | "
              f"{k[0]:3d}x{k[1]:3d}{flag(k_ok)} " + " ".join(f"{hw(q)[0]:3d}x{hw(q)[1]:3d}" for q in ("wq", "wr", "wb", "wn"))
              + f" {p[0]:3d}x{p[1]:3d}{flag(p_ok)} {feet * 100:4.1f}{flag(5 <= round(feet * 100, 1) <= 7)}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
