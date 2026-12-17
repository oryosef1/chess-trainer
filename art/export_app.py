"""Turn the built art into the app's files (run from the artgen2 checkout's venv after a build):

    cd ~/ag2-chess && uv run python ~/ct-wt/art/art/export_app.py ~/ct-wt/art

- lib/cm-assets/pieces/<set>.svg: a cm-chessboard piece sprite (40 x 40, a <g id="wk"> ... per piece,
  each an embedded WebP), for the sets club, arcade and study;
- img/boards/<look>.webp: the textured boards (1024 px);
- img/marks/<label>.webp: the move-label badges (96 px).
The PNGs come from art/games/<game>/build/<id>/<id>.png; build them first."""
import base64
import io
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else Path.cwd()
ART = ROOT / "art" / "games"
SETS = {"club": "chess-club", "arcade": "chess-arcade", "study": "chess-study"}
BOARDS = {"club": "chess-club", "arcade": "chess-arcade"}
LABELS = ["brilliant", "great", "best", "excellent", "good", "book", "forced", "inaccuracy", "mistake", "miss", "blunder"]
PIECES = [c + p for c in "wb" for p in "kqrbnp"]


def webp(img: Image.Image, quality=88) -> bytes:
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=quality, method=6, alpha_quality=100)
    return buf.getvalue()


def png(game, aid):
    return Image.open(ART / game / "build" / aid / f"{aid}.png").convert("RGBA")


def sprite(name, game):
    groups = []
    for pid in PIECES:
        data = base64.b64encode(webp(png(game, pid))).decode()
        # the piece drawn 38/40 of the square, centred, a little margin under its foot
        groups.append(f'  <g id="{pid}"><image x="1" y="0.6" width="38" height="38" href="data:image/webp;base64,{data}"/></g>')
    svg = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           f'<!-- Chess trainer "{name}" pieces, drawn in code with artgen2 (art/games/{game}); our own work. -->\n'
           '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="40" height="40" viewBox="0 0 40 40">\n'
           + "\n".join(groups) + "\n</svg>\n")
    out = ROOT / "lib" / "cm-assets" / "pieces" / f"{name}.svg"
    out.write_text(svg)
    return out


def main():
    made = []
    for name, game in SETS.items():
        made.append(sprite(name, game))
    (ROOT / "img" / "boards").mkdir(parents=True, exist_ok=True)
    for name, game in BOARDS.items():
        out = ROOT / "img" / "boards" / f"{name}.webp"
        out.write_bytes(webp(png(game, "board").convert("RGB"), 85))
        made.append(out)
    (ROOT / "img" / "marks").mkdir(parents=True, exist_ok=True)
    for label in LABELS:
        out = ROOT / "img" / "marks" / f"{label}.webp"
        out.write_bytes(webp(png("chess-marks", label), 92))
        made.append(out)
    for p in made:
        print(f"{p.stat().st_size // 1024:5d} KB  {p.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
