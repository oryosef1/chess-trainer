"""Turn the built art into the app's files (run from the artgen2 checkout's venv after a build):

    cd ~/ag2-chess && uv run python ~/ct-wt/art/art/export_app.py ~/ct-wt/art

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

ROOT = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else Path.cwd()
ART = ROOT / "art"
sys.path.insert(0, str(ART))
from fit import params, place  # noqa: E402
from pixelate import PIXEL, palette, pixelate  # noqa: E402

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


def fitted(sid):
    """The set's 12 pieces as whole tiles (fit.py); a pixel set cut to its grid after the fit."""
    game = SETS[sid][0]
    raw = {pid: built(game, pid) for pid in PIECES}
    if any(v is None for v in raw.values()):
        return None
    s, sx, foot = params(raw["wk"], raw["wp"], sid)
    out = {pid: place(img, s, sx, foot) for pid, img in raw.items()}
    if sid in PIXEL:                                       # cut to the grid after the fit, cells as big as before
        pal = palette(ART / "themes" / f"ct-{sid}")
        out = {pid: pixelate(img, round(PIXEL[sid] * 40 / 38), pal) for pid, img in out.items()}
    return out


def sprite(sid, pieces):
    groups = []
    for pid in PIECES:
        data = base64.b64encode(webp(pieces[pid], 100 if sid in PIXEL else 88)).decode()
        groups.append(f'  <g id="{pid}"><image x="0" y="0" width="40" height="40" href="data:image/webp;base64,{data}"'
                      f'{" style=&quot;image-rendering:pixelated&quot;" if sid in PIXEL else ""}/></g>')
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           f'<!-- Chess trainer "{SETS[sid][1]}" pieces, drawn in code with artgen2 (art/games/{SETS[sid][0]}); our own work. -->\n'
           '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">\n'
           + "\n".join(groups) + "\n</svg>\n")
    out = ROOT / "lib" / "cm-assets" / "pieces" / f"{sid}.svg"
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
    for d in ("img/boards", "img/sets", "img/marks"):
        (ROOT / d).mkdir(parents=True, exist_ok=True)
    for sid, (game, name) in SETS.items():
        pieces = fitted(sid)
        if pieces is None:
            print(f"skip {sid}: not built")
            continue
        made.append(sprite(sid, pieces))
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
