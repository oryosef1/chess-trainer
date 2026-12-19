"""Measure each set's piece FILL tone, both families, from the shipped sprites, into img/sets/sets.json "fill": {family: {"w": "#rrggbb", "b": ...}}:
the mean colour of the interior of the six pieces of a colour (opaque pixels with no transparent or weaker pixel within 7 px: no outline, ring or glow).
tests/shapes.test.mjs checks the OKLab lightness gaps (fill to each square, white fill to black fill).

    cd ~/ag2-chess && uv run python ~/ct-wt/shapes/art/fillcheck.py ~/ct-wt/shapes"""
import base64
import io
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rim import tohex  # noqa: E402

ROOT = Path(sys.argv[1]).expanduser()


def hexrgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def interior(txt, colour, bg):
    """the mean interior colour; a see-through piece (Glass, Ice) is composited over `bg`, the mean of its two squares, as it is seen on a board"""
    px = []
    for p in "kqrbnp":
        m = re.search(r'<g id="%s%s"><image[^>]*href="data:image/webp;base64,([^"]+)"' % (colour, p), txt)
        a = np.asarray(Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA"), float)
        al = a[..., 3]
        n = a.shape[0]
        rad = round(7 * n / 272) if n > 100 else 3         # 7 px of a 272 px tile; a pixel set's sprite is one px a cell: the ring, the contour and a cell of antialiasing: 3
        solid = al >= 0.6 * al.max()
        weak = ~solid
        near = np.zeros(al.shape, bool)
        for dy in range(-rad, rad + 1):
            for dx in range(-rad, rad + 1):
                near |= np.roll(np.roll(weak, dy, 0), dx, 1)
        sel = solid & ~near
        k = (al[sel] / 255)[:, None]
        px.append(a[sel][:, :3] * k + bg * (1 - k))
    return np.concatenate(px).mean(0)


f = ROOT / "img" / "sets" / "sets.json"
sets = json.loads(f.read_text())
for s in sets:
    s["fill"] = {}
    for fam, suffix in (("studio", ""), ("classic", "-classic")):
        txt = (ROOT / "lib" / "cm-assets" / "pieces" / f"{s['id']}{suffix}.svg").read_text()
        s["fill"][fam] = {c: tohex(interior(txt, c, (hexrgb(s["light"]) + hexrgb(s["dark"])) / 2)) for c in "wb"}
    print(s["id"], s["fill"])
f.write_text(json.dumps(sets, indent=1) + "\n")
