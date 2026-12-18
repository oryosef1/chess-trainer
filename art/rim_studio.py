"""Give the studio sprites (lib/cm-assets/pieces/<set>.svg) the same readability ring as the classic ones (art/rim.py), where an outline is under
3.3:1 from a square: the shipped tiles are decoded, measured, ringed and written back (no rebuild); the edge colours go to sets.json "edge"."studio".
A marker in the header makes a second run do nothing.

    cd ~/ag2-chess && uv run python ~/ct-wt/shapes/art/rim_studio.py ~/ct-wt/shapes"""
import base64
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pixelate import PIXEL, palette  # noqa: E402
from rim import apply_rim, edge_of, rim_for, tohex, hexrgb  # noqa: E402

ROOT = Path(sys.argv[1]).expanduser()
MARK = "Readability ring added (art/rim_studio.py)."
f = ROOT / "img" / "sets" / "sets.json"
sets = json.loads(f.read_text())
for s in sets:
    p = ROOT / "lib" / "cm-assets" / "pieces" / f"{s['id']}.svg"
    txt = p.read_text()
    tiles = {}
    for pid in [c + k for c in "wb" for k in "kqrbnp"]:
        m = re.search(r'(<g id="%s"><image[^>]*href="data:image/webp;base64,)([^"]+)"' % pid, txt)
        tiles[pid] = Image.open(io.BytesIO(base64.b64decode(m.group(2)))).convert("RGBA")
    rec = {}
    for c in "wb":
        mine = {k: v for k, v in tiles.items() if k[0] == c}
        e = tohex(edge_of(mine.values()))
        rings = [] if MARK in txt else rim_for(e, s["light"], s["dark"])
        if MARK in txt:
            rec[c] = s["edge"]["studio"][c]
            continue
        snap = None
        cell = None
        if s["id"] in PIXEL:
            pal = palette(ROOT / "art" / "themes" / f"ct-{s['id']}")
            snap = lambda h: tohex(pal[((pal - np.array(hexrgb(h))) ** 2).sum(1).argmin()])
            cell = round(272 / round(PIXEL[s["id"]] * 40 / 38))
            rings = [snap(r) for r in rings]
        for pid, img in mine.items():
            tiles[pid] = apply_rim(img, rings, img.width, cell, snap)
        rec[c] = [e] + rings
    if MARK not in txt:
        pix = s["id"] in PIXEL
        for pid, img in tiles.items():
            buf = io.BytesIO()
            img.save(buf, "WEBP", quality=100 if pix else 88, method=6, alpha_quality=100)
            b64 = base64.b64encode(buf.getvalue()).decode()
            txt = re.sub(r'(<g id="%s"><image[^>]*href="data:image/webp;base64,)[^"]+"' % pid, lambda m: m.group(1) + b64 + '"', txt)
        txt = txt.replace(" -->\n", f" {MARK} -->\n", 1)
        p.write_text(txt)
    s["edge"]["studio"] = rec
    print(s["id"], rec)
f.write_text(json.dumps(sets, indent=1) + "\n")
