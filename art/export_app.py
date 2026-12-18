"""Turn the built art into the app's files (run from the artgen2 checkout's venv after a build):

    cd ~/ag2-chess && uv run python ~/ct-wt/art/art/export_app.py ~/ct-wt/art
    (the classic family only, after `uv run artgen2 --root <art> build chess-<set>` for each set: add --classic-only)

- lib/cm-assets/pieces/<set>.svg: a cm-chessboard piece sprite per set (40 x 40, a <g id="wk"> ... per
  piece, each an embedded WebP of the whole tile: the set fitted to the square by fit.py, the king
  about 88% high, a common baseline); pixel sets are cut to their grid after the fit (pixelate.py);
- img/boards/<set>.webp: the set's board (1024 px), for every set that has one;
- img/sets/<set>.webp: a 160 px preview tile (a corner of the board with pieces), for the gallery;
- img/sets/sets.json: the list the app reads: id, name, whether it has a board, and the colours of
  its light and dark squares (for the coordinates and the square fallback);
- img/marks/<label>.webp: the move-label badges (96 px).
The PNGs come from art/games/<game>/build/<id>/<id>.png; build them first."""
import base64
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

CLASSIC_ONLY = "--classic-only" in sys.argv       # only the classic-family sprites (pieces/<set>-classic.svg); the studio files, boards, tiles and sets.json stay as they are
ONLY = next((a[7:].split(",") for a in sys.argv if a.startswith("--only=")), None)   # --classic-only --only=chalk,candy: just those sets
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
ROOT = Path(ARGS[0]).expanduser() if ARGS else Path.cwd()
ART = ROOT / "art"
sys.path.insert(0, str(ART))
from fit import classic_params, params, place  # noqa: E402
from pixelate import PIXEL, palette, pixelate  # noqa: E402
from rim import apply_rim, contrast, edge_of, hexrgb, rim_for, tohex  # noqa: E402

# id: (game, name), in gallery order: the three looks' own sets first
SETS = {
    "club": ("chess-club", "Club Night"), "arcade": ("chess-arcade", "Arcade"), "study": ("chess-study", "Study"),
    "neon": ("chess-neon", "Neon"), "marble": ("chess-marble", "Marble"), "lava": ("chess-lava", "Lava"),
    "metal": ("chess-metal", "Gold & Silver"), "ice": ("chess-ice", "Ice"), "glass": ("chess-glass", "Glass"),
    "candy": ("chess-candy", "Candy"), "pixel": ("chess-pixel", "Pixel"), "gameboy": ("chess-gameboy", "Game Boy"),
    "blueprint": ("chess-blueprint", "Blueprint"), "chalk": ("chess-chalk", "Chalkboard"), "comic": ("chess-comic", "Comic"),
    "bauhaus": ("chess-bauhaus", "Bauhaus"), "jade": ("chess-jade", "Jade & Coral"), "steam": ("chess-steam", "Steampunk"),
    "space": ("chess-space", "Space"), "ink": ("chess-ink", "Ink Wash"), "cyber": ("chess-cyber", "Cyber"),
    "spooky": ("chess-spooky", "Halloween"), "ocean": ("chess-ocean", "Ocean"),
}
FLAT = {"study": ("#e4e7eb", "#a7b1bc")}          # sets without a board image: their square colours
LABELS = ["brilliant", "great", "best", "excellent", "good", "book", "forced", "inaccuracy", "mistake", "miss", "blunder"]
CLASSIC_NOTE = " The outlines are the cburnett pieces (Wikimedia Commons, CC BY-SA 3.0, https://creativecommons.org/licenses/by-sa/3.0/; authors Colin M.L. Burnett and Rfc1394): this sprite is a derivative and stays CC BY-SA 3.0."
SQUARES = {}                                           # set id -> (light, dark) hex, from sets.json (classic-only runs) or the boards
PIECES = [c + p for c in "wb" for p in "kqrbnp"]
START = ["rnbq", "pppp", "....", "...."]          # the preview tile: a corner of the start position, Black on top


def webp(img: Image.Image, quality=88) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=quality, method=6, alpha_quality=100)
    return buf.getvalue()


def built(game, aid):
    p = ART / "games" / game / "build" / aid / f"{aid}.png"
    return Image.open(p).convert("RGBA") if p.exists() else None


def load(sid, aid):
    game = SETS[sid][0]
    img = built(game, aid)
    if img is not None and sid in PIXEL:
        img = pixelate(img, PIXEL[sid] * (4 if aid == "board" else 1), palette(ART / "themes" / f"ct-{sid}"))
    return img


FAMILIES = {"studio": "", "classic": "_c"}   # family -> the suffix of its built ids (wk, wk_c); the studio file is <set>.svg, the classic <set>-classic.svg


def fitted(sid, family="studio"):
    """The set's 12 pieces as whole tiles (fit.py); a pixel set cut to its grid after the fit."""
    game = SETS[sid][0]
    raw = {pid: built(game, pid + FAMILIES[family]) for pid in PIECES}
    if any(v is None for v in raw.values()):
        return None
    s, sx, foot = params(raw["wk"], raw["wp"], sid) if family == "studio" else classic_params(raw)
    out = {pid: place(img, s, sx, foot) for pid, img in raw.items()}
    if sid in PIXEL:                                       # cut to the grid after the fit, cells as big as before
        pal = palette(ART / "themes" / f"ct-{sid}")
        out = {pid: pixelate(img, round(PIXEL[sid] * 40 / 38), pal) for pid, img in out.items()}
    if family == "classic":
        out = rimmed(sid, out)
    return out


EDGE = {}                                              # set id -> {"w": [outline, rings...], "b": [...]} of the classic family, written to sets.json


def rimmed(sid, pieces):
    """The classic pieces with the rings each colour needs to stand out from both of the set's squares (art/rim.py)."""
    light, dark = SQUARES[sid]
    res, rec = {}, {}
    for c in "wb":
        mine = {pid: img for pid, img in pieces.items() if pid[0] == c}
        e = edge_of(mine.values())
        rings = rim_for(tohex(e), light, dark)
        snap = None
        if sid in PIXEL:
            pal = palette(ART / "themes" / f"ct-{sid}")
            snap = lambda h: tohex(pal[((pal - np.array(hexrgb(h))) ** 2).sum(1).argmin()])
            rings = [snap(r) for r in rings][:1] if len(rings) > 1 and contrast(hexrgb(rings[0]), hexrgb(rings[-1])) < 1.3 else [snap(r) for r in rings]
        for pid, img in mine.items():
            if sid in PIXEL:                               # the ring is one cell wide: drawn on the cell grid itself, then scaled up with it
                n = round(PIXEL[sid] * 40 / 38)
                res[pid] = apply_rim(img.resize((n, n), Image.NEAREST), rings, n, 1, snap).resize((img.width, img.width), Image.NEAREST)
            else:
                res[pid] = apply_rim(img, rings, img.width, None, snap)
        rec[c] = [tohex(e)] + rings
    EDGE[sid] = rec
    return res


def crisp(img, sid):
    """A pixel set's tile at its own cell resolution (one pixel a cell, the file small and sharp): the sprite shows it pixelated, so no scaling blurs the cells."""
    n = round(PIXEL[sid] * 40 / 38)
    return img.resize((n, n), Image.NEAREST) if img.width % n == 0 else img.resize((n, n), Image.NEAREST)


def sprite(sid, pieces, family="studio"):
    groups = []
    for pid in PIECES:
        im = crisp(pieces[pid], sid) if sid in PIXEL else pieces[pid]
        data = base64.b64encode(webp(im, 100 if sid in PIXEL else 88)).decode()
        groups.append(f'  <g id="{pid}"><image x="0" y="0" width="40" height="40" href="data:image/webp;base64,{data}"'
                      f'{" style=&quot;image-rendering:pixelated&quot;" if sid in PIXEL else ""}/></g>')
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           f'<!-- Chess trainer "{SETS[sid][1]}" pieces, drawn in code with artgen2 (art/games/{SETS[sid][0]}); our own work.{CLASSIC_NOTE if family == "classic" else ""} -->\n'
           '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">\n'
           + "\n".join(groups) + "\n</svg>\n")
    out = ROOT / "lib" / "cm-assets" / "pieces" / (f"{sid}.svg" if family == "studio" else f"{sid}-classic.svg")
    out.write_text(svg.replace("&quot;", '"'))
    return out


def square_colours(board):
    a = np.asarray(board.convert("RGB"), float)
    q = a.shape[0] // 8
    light = a[q // 4: q - q // 4, q // 4: q - q // 4].reshape(-1, 3).mean(0)          # a8 is light
    dark = a[q // 4: q - q // 4, q + q // 4: 2 * q - q // 4].reshape(-1, 3).mean(0)   # b8 is dark
    return ["#%02x%02x%02x" % tuple(int(round(v)) for v in c) for c in (light, dark)]


def tile(sid, pieces, board, light, dark, size=160):
    sq = size // 4
    if board is not None:
        base = board.convert("RGB").crop((0, 0, board.width // 2, board.height // 2)).resize((size, size), Image.LANCZOS)
    else:
        base = Image.new("RGB", (size, size))
        for r in range(4):
            for f in range(4):
                base.paste(Image.new("RGB", (sq, sq), light if (r + f) % 2 == 0 else dark), (f * sq, r * sq))
    for r, row in enumerate(START):
        for f, ch in enumerate(row):
            if ch != ".":
                p = pieces["b" + ch].resize((sq, sq), Image.NEAREST if sid in PIXEL else Image.LANCZOS)
                base.paste(p, (f * sq, r * sq), p)
    for f, ch in enumerate("PPPP"):                                      # White's pawns on the bottom row
        p = pieces["wp"].resize((sq, sq), Image.NEAREST if sid in PIXEL else Image.LANCZOS)
        base.paste(p, (f * sq, 3 * sq), p)
    return base


def main():
    made, listing = [], []
    SQUARES.update({s["id"]: (s["light"], s["dark"]) for s in json.loads((ROOT / "img" / "sets" / "sets.json").read_text())})
    for d in ("img/boards", "img/sets", "img/marks"):
        (ROOT / d).mkdir(parents=True, exist_ok=True)
    for sid, (game, name) in SETS.items():
        if CLASSIC_ONLY and ONLY and sid not in ONLY:
            continue
        if CLASSIC_ONLY:
            cl = fitted(sid, "classic")
            if cl is None:
                print(f"skip {sid}: classic not built")
            else:
                made.append(sprite(sid, cl, "classic"))
            continue
        pieces = fitted(sid)
        if pieces is None:
            print(f"skip {sid}: not built")
            continue
        made.append(sprite(sid, pieces))
        cl = fitted(sid, "classic")
        if cl is not None:
            made.append(sprite(sid, cl, "classic"))
        board = load(sid, "board")
        if board is not None:
            out = ROOT / "img" / "boards" / f"{sid}.webp"
            out.write_bytes(webp(board.convert("RGB"), 100 if sid in PIXEL else 85))
            made.append(out)
            light, dark = square_colours(board)
        else:
            light, dark = FLAT[sid]
        out = ROOT / "img" / "sets" / f"{sid}.webp"
        out.write_bytes(webp(tile(sid, pieces, board, light, dark), 85))
        made.append(out)
        listing.append({"id": sid, "name": name, "board": board is not None, "light": light, "dark": dark,
                        "pixel": sid in PIXEL})
    if CLASSIC_ONLY:
        f = ROOT / "img" / "sets" / "sets.json"
        sets = json.loads(f.read_text())
        for s in sets:
            if s["id"] in EDGE:
                s.setdefault("edge", {})["classic"] = EDGE[s["id"]]
        f.write_text(json.dumps(sets, indent=1) + "\n")
        print(f"{len(made)} files, {sum(p.stat().st_size for p in made) // 1024} KB (classic only)")
        return
    (ROOT / "img" / "sets" / "sets.json").write_text(json.dumps(listing, indent=1) + "\n")
    for label in LABELS:
        out = ROOT / "img" / "marks" / f"{label}.webp"
        out.write_bytes(webp(built("chess-marks", label), 92))
        made.append(out)
    # the rank emblems (192 px) and the sound packs (16-bit mono WAV, a few KB each)
    (ROOT / "img" / "ranks").mkdir(parents=True, exist_ok=True)
    ranks = [f"{p}{t}" for p in ("pawn", "knight", "bishop", "rook", "queen", "king") for t in (1, 2, 3)] + ["grandmaster"]
    for rid in ranks:
        img = built("chess-ranks", rid)
        if img is not None:
            out = ROOT / "img" / "ranks" / f"{rid}.webp"
            out.write_bytes(webp(img, 90))
            made.append(out)
    (ROOT / "img" / "stickers").mkdir(parents=True, exist_ok=True)
    for sid in ("cover", "worst", "fast", "thrown", "miss", "tilt", "opening", "good", "trend", "fix"):
        img = built("chess-stickers", sid)
        if img is not None:
            out = ROOT / "img" / "stickers" / f"{sid}.webp"
            out.write_bytes(webp(img, 90))
            made.append(out)
    (ROOT / "img" / "crests").mkdir(parents=True, exist_ok=True)
    for cid in ("dragon", "e4", "grunfeld", "slav", "caro", "scandi"):
        img = built("chess-crests", cid)
        if img is not None:
            out = ROOT / "img" / "crests" / f"{cid}.webp"
            out.write_bytes(webp(img, 90))
            made.append(out)
    (ROOT / "img" / "mascot").mkdir(parents=True, exist_ok=True)
    for mid in ("neutral", "happy", "proud", "shocked", "thinking", "sad"):
        img = built("chess-mascot", mid)
        if img is not None:
            out = ROOT / "img" / "mascot" / f"{mid}.webp"
            out.write_bytes(webp(img, 90))
            made.append(out)
    for pack in ("club", "arcade", "study"):
        (ROOT / "sounds" / pack).mkdir(parents=True, exist_ok=True)
        for cue in ("move", "capture", "check", "good", "bad"):
            src = ART / "games" / "chess-sounds" / "build" / f"{pack}_{cue}" / f"{pack}_{cue}.wav"
            if src.exists():
                out = ROOT / "sounds" / pack / f"{cue}.wav"
                out.write_bytes(src.read_bytes())
                made.append(out)
    total = sum(p.stat().st_size for p in made)
    print(f"{len(made)} files, {total // 1024} KB; sets: {len(listing)}")


if __name__ == "__main__":
    main()
