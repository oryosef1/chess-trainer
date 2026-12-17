"""Cut a smooth render to a pixel grid with the theme's palette only: box-average down to `grid`
px, alpha to 0 or 255, every colour snapped to the nearest theme colour, scaled back up with
nearest-neighbour. Used by export_app.py for the pixel sets and by the preview boards."""
import tomllib
from pathlib import Path

import numpy as np
from PIL import Image

PIXEL = {"pixel": 32, "gameboy": 32}        # set id -> grid of a 256 px piece (the board: grid * 4)


def palette(theme_dir: Path) -> np.ndarray:
    t = tomllib.loads((theme_dir / "theme.toml").read_text())
    return np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in t["colors"].values()], float)


def pixelate(img: Image.Image, grid: int, pal: np.ndarray) -> Image.Image:
    w, h = img.size
    small = np.asarray(img.convert("RGBA").resize((grid, grid * h // w), Image.BOX), float)
    a = small[..., 3]
    rgb = small[..., :3] / np.maximum(a[..., None] / 255, 1e-6)
    d = ((rgb[..., None, :] - pal[None, None]) ** 2).sum(-1)
    rgb = pal[d.argmin(-1)]
    out = np.dstack([rgb, np.where(a >= 128, 255, 0)]).astype(np.uint8)
    return Image.fromarray(out, "RGBA").resize((w, h), Image.NEAREST)
