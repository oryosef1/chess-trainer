"""The readability rim of the classic family (docs/specs/2026-12-19-shapes.md).

A piece must stand out from BOTH square colours of its set by 3:1 or more (WCAG contrast), on its edge: the outline, or a rim just outside it.
`edge_of` measures a colour's outline (the median of the strongest pixels on the silhouette's edge); `rim_for` says which rings the piece needs
(none when the outline passes on both squares; a light ring when only dark squares fail, a dark ring when only light ones do, both, dark
inside and light outside, when the two squares are too far apart for one colour, as Marble's); `apply_rim` paints them outside the silhouette.
Used by export_app.py (the classic sprites) and read by art/edgecheck.py and tests/shapes.test.mjs through sets.json "edge"."""
import numpy as np
from PIL import Image

GOAL = 3.3                      # aimed at, so the measured colour keeps clear of 3.0
RING_DARK = 0.021               # a ring's width, a share of the tile (a dark ring outside a light piece)
RING_LIGHT = 0.015              # a light ring looks wider than a dark one of the same width, so it is drawn thinner: equal weight on both sides
SOFT = 1                        # the ring's outer edge is softened by a box blur of this radius (px of the tile)


def lum(rgb):
    if isinstance(rgb, str):
        rgb = hexrgb(rgb)
    f = lambda v: v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = [f(v / 255) for v in rgb]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b):
    x, y = lum(a), lum(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def hexrgb(h):
    return [int(h[i:i + 2], 16) for i in (1, 3, 5)]


def tohex(c):
    return "#%02x%02x%02x" % tuple(int(round(v)) for v in c)


def edge_of(images):
    """The outline colour of a set of RGBA images (the six pieces of one colour): the median of the strongest pixels beside a clearly weaker one."""
    px = []
    for img in images:
        a = np.asarray(img.convert("RGBA"), float)
        al = a[..., 3]
        top = al.max()
        near = np.zeros(al.shape, bool)
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                near |= np.roll(np.roll(al, dy, 0), dx, 1) < 0.8 * top
        px.append(a[(al >= 0.95 * top) & near][:, :3])
    return [float(v) for v in np.median(np.concatenate(px), axis=0)]


def passes(colours, light, dark, goal=3.0):
    """Every square is met by at least one of the edge colours at `goal`."""
    return all(any(contrast(c, sq) >= goal for c in colours) for sq in (light, dark))


def _tint(base_hex, l, sat=0.35):
    """A colour of the square's hue at lightness l (HSL), the set's own mood."""
    import colorsys
    r, g, b = [v / 255 for v in hexrgb(base_hex)]
    h, _, s = colorsys.rgb_to_hls(r, g, b)
    return tohex([v * 255 for v in colorsys.hls_to_rgb(h, l, min(s, sat))])


def rim_for(edge, light, dark):
    """-> the rings to paint, inside first, as hex colours ([] when the outline passes on both squares)."""
    e = [edge]
    if passes(e, light, dark, GOAL):
        return []
    fail = [sq for sq in (light, dark) if contrast(edge, sq) < GOAL]
    dk, lt = _tint(light, 0.07), _tint(dark if lum(hexrgb(dark)) > 0.02 else light, 0.95, 0.5)
    for l in np.arange(0.95, 0.5, -0.02):                       # the darkest light ring that still clears every failing square
        c = _tint(light if lum(hexrgb(light)) > lum(hexrgb(dark)) else dark, float(l), 0.4)
        if all(contrast(hexrgb(c), hexrgb(sq)) >= GOAL + 0.1 for sq in fail):
            lt = c
            break
    lighter = lambda sq: lum(sq) > lum(edge)
    if all(not lighter(sq) for sq in fail):                      # only squares darker than the outline fail: a light ring
        return [lt]
    if all(lighter(sq) for sq in fail) and all(contrast(hexrgb(dk), hexrgb(sq)) >= GOAL + 0.1 for sq in fail):
        return [dk]
    return [dk, lt]


def _grow(alpha, r, binary):
    out = alpha.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dx * dx + dy * dy <= r * r + r:
                out = np.maximum(out, np.roll(np.roll(alpha, dy, 0), dx, 1))
    return np.where(out >= 0.5, 1.0, 0.0) if binary else out


def apply_rim(img, rings, tile, pixel_cell=None, snap=None):
    """img (RGBA, tile x tile) with the rings painted outside its silhouette, the first ring next to it. A pixel set's rings are one cell wide and
    snapped to its palette (`snap`: a function hex -> hex)."""
    if not rings:
        return img
    a = np.asarray(img.convert("RGBA"), float) / 255
    cols = [snap(c) if snap else c for c in rings]
    out = np.zeros(a.shape)
    alpha_in = a[..., 3]
    reach = 0
    widths = []
    for c in cols:                                                  # each ring's own width: light ones thinner
        w = pixel_cell or max(2, round((RING_LIGHT if lum(c) > 0.2 else RING_DARK) * tile))
        reach += w
        widths.append(reach)
    for i in range(len(cols) - 1, -1, -1):                       # outer ring first, then the ones inside it
        g = _grow(alpha_in, widths[i], bool(pixel_cell))
        if not pixel_cell and SOFT:
            k = np.pad(g, SOFT, mode="edge")
            g = sum(k[SOFT + dy: SOFT + dy + g.shape[0], SOFT + dx: SOFT + dx + g.shape[1]] for dy in range(-SOFT, SOFT + 1) for dx in range(-SOFT, SOFT + 1)) / (2 * SOFT + 1) ** 2
            g = np.minimum(1.0, g * 1.25)
        rgb = np.array(hexrgb(cols[i])) / 255
        out[..., :3] = out[..., :3] * (1 - g[..., None]) + rgb * g[..., None]
        out[..., 3] = np.maximum(out[..., 3], g)
    # the piece over the rings
    k = a[..., 3:4]
    rgb = np.where(k > 0, a[..., :3], 0)
    res = np.zeros(a.shape)
    res[..., :3] = rgb * k + out[..., :3] * (1 - k)
    res[..., 3] = k[..., 0] + out[..., 3] * (1 - k[..., 0])
    res[..., :3] = np.where(res[..., 3:4] > 0, res[..., :3], 0)
    return Image.fromarray((np.clip(res, 0, 1) * 255).astype(np.uint8), "RGBA")
