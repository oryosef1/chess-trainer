"""Measure each set's STUDIO piece outlines from the shipped sprites (lib/cm-assets/pieces/<set>.svg) and write them into img/sets/sets.json as
"edge": {"studio": {"w": ["#rrggbb"], "b": [...]}}. (The classic family's entry, its outline and any rings it was given, is written by export_app.py.)
tests/shapes.test.mjs requires every square of a set to be met at >= 3:1 by one of the edge colours of each piece colour.

    cd ~/ag2-chess && uv run python ~/ct-wt/shapes/art/edgecheck.py ~/ct-wt/shapes [--write]"""
import base64
import io
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rim import contrast, edge_of, hexrgb, passes, tohex  # noqa: E402

ROOT = Path([a for a in sys.argv[1:] if not a.startswith("--")][0]).expanduser()


def pieces(txt, colour):
    out = []
    for p in "kqrbnp":
        m = re.search(r'<g id="%s%s"><image[^>]*href="data:image/webp;base64,([^"]+)"' % (colour, p), txt)
        out.append(Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA"))
    return out


def main():
    f = ROOT / "img" / "sets" / "sets.json"
    sets = json.loads(f.read_text())
    bad = 0
    for s in sets:
        s.setdefault("edge", {})["studio"] = {}
        txt = (ROOT / "lib" / "cm-assets" / "pieces" / f"{s['id']}.svg").read_text()
        for c in "wb":
            e = tohex(edge_of(pieces(txt, c)))
            s["edge"]["studio"][c] = [e]
            ok = passes([hexrgb(e)], hexrgb(s["light"]), hexrgb(s["dark"]))
            lo = min(contrast(hexrgb(e), hexrgb(s[q])) for q in ("light", "dark"))
            bad += not ok
            print(f"{s['id']:10} studio {c} edge {e} min contrast {lo:4.2f} {'' if ok else 'FAIL'}")
        for c in "wb":
            ring = s["edge"].get("classic", {}).get(c)
            if ring:
                print(f"{s['id']:10} classic {c} edge+rings {ring} {'ok' if passes([hexrgb(x) for x in ring], hexrgb(s['light']), hexrgb(s['dark'])) else 'FAIL'}")
    print("studio edges below 3:1:", bad)
    if "--write" in sys.argv:
        f.write_text(json.dumps(sets, indent=1) + "\n")


main()
