"""What the generator, the trainer and the test makers share: the sets, the boards, the drawing."""
import math
import os

import cv2
import numpy as np

# 13 classes: empty, then white K Q R B N P, then black k q r b n p (the app's order, js/photonet.js CLASSES)
PIECES = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp']
CELL = 28   # one square in the warped board
EDGE = 2    # context kept around the board (and so around each square)
SIDE = 8 * CELL + 2 * EDGE

# Whole shape families the model never sees: they measure how it does on a new set.
HELD_SETS = ['li-chessnut', 'li-rhosgfx', 'li-spatial', 'li-mpchess']
HELD_BOARDS = ['candy', 'jade', 'ocean', 'steam']
# Shape families used for training, with how often each is drawn.
TRAIN_FAMILIES = {
    'studio': 0.20,     # the app's own sets, one outline in many materials
    'classic': 0.24,    # the cburnett outlines (the app's classic sets and standard)
    'li-merida': 0.16, 'li-celtic': 0.07, 'li-fantasy': 0.09, 'li-totoy': 0.09, 'li-papercut': 0.10, 'li-firi': 0.05,
    'li-kiwen-suwi': 0.08,
    'drawn': 0.45,      # sets made up on the spot (drawn_set): a king is what carries a cross, whatever its body
}


def family_sets(folder, family):
    names = sorted(os.listdir(folder))
    if family == 'studio':
        return [n for n in names if n.startswith('app-') and not n.endswith('-classic') and n != 'app-standard']
    if family == 'classic':
        return [n for n in names if n.startswith('app-') and (n.endswith('-classic') or n == 'app-standard')]
    return [family]


def load_set(folder, name):
    out = []
    for p in PIECES:
        im = cv2.imread(os.path.join(folder, name, p + '.png'), cv2.IMREAD_UNCHANGED)
        out.append(im.astype(np.float32))
    return out


def drawn_set(rng, size=160):
    """Twelve pieces nobody designed: random bodies, and on each the sign that says which piece it is."""
    big = size * 2
    u = big / 100                                   # everything below is in hundredths of a square
    R = rng.uniform
    body_kind = [int(rng.integers(4)) for _ in range(6)]
    line = R(1.6, 4.2)                              # outline
    light = np.array([R(225, 255)] * 3, np.float32) - np.array([R(0, 45), R(0, 20), 0], np.float32)
    dark = np.array([R(0, 75)] * 3, np.float32)
    if rng.random() < 0.3:                          # coloured sides
        dark = rand_color(rng, 0, 190)
        while lum(dark) > 115:
            dark *= 0.85
    ink = np.array([R(0, 45)] * 3, np.float32)
    band = rng.random() < 0.4                       # a second tone along the lower part
    grad = R(0, 45) if rng.random() < 0.35 else 0

    def pts(*xy):
        return (np.array(xy, np.float32).reshape(-1, 2) * u).round().astype(np.int32)

    def disc(m, x, y, r):
        cv2.circle(m, (round(x * u), round(y * u)), max(1, round(r * u)), 255, -1, cv2.LINE_AA)

    def box(m, x0, y0, x1, y1):
        cv2.fillPoly(m, [pts(x0, y0, x1, y0, x1, y1, x0, y1)], 255, cv2.LINE_AA)

    def oval(m, x, y, a, b):
        cv2.ellipse(m, (round(x * u), round(y * u)), (round(a * u), round(b * u)), 0, 0, 360, 255, -1, cv2.LINE_AA)

    def poly(m, *xy):
        cv2.fillPoly(m, [pts(*xy)], 255, cv2.LINE_AA)

    def body(m, kind, top, w):
        """From `top` down to the base, `w` half-wide at its widest."""
        if kind == 0:                                # a flared trunk
            poly(m, 50 - w * 0.55, top, 50 + w * 0.55, top, 50 + w * 0.8, 80, 50 - w * 0.8, 80)
        elif kind == 1:                              # a bulb on a neck
            oval(m, 50, top + (80 - top) * 0.38, w, (80 - top) * 0.4)
            poly(m, 50 - w * 0.4, top + 20, 50 + w * 0.4, top + 20, 50 + w * 0.7, 80, 50 - w * 0.7, 80)
        elif kind == 2:                              # an open crown shape
            poly(m, 50 - w, top, 50 - w * 0.4, top + 9, 50, top, 50 + w * 0.4, top + 9, 50 + w, top, 50 + w * 0.65, 80, 50 - w * 0.65, 80)
        else:                                        # two shoulders
            oval(m, 50 - w * 0.42, top + 11, w * 0.6, 12)
            oval(m, 50 + w * 0.42, top + 11, w * 0.6, 12)
            poly(m, 50 - w * 0.9, top + 14, 50 + w * 0.9, top + 14, 50 + w * 0.6, 80, 50 - w * 0.6, 80)

    base_w, base_y = R(22, 34), R(77, 82)

    def shape(k):
        """The filled outline of piece k (0 K, 1 Q, 2 R, 3 B, 4 N, 5 P) and the lines drawn inside it."""
        m = np.zeros((big, big), np.uint8)
        marks = []
        if k == 0:
            top = R(30, 40)
            body(m, body_kind[0], top, R(19, 33))
            t, h = R(2.4, 5.5), R(13, 24)
            arm, at = R(6, 12), R(0.3, 0.55)
            box(m, 50 - t, top - h, 50 + t, top + 6)
            box(m, 50 - arm, top - h + h * at - t, 50 + arm, top - h + h * at + t)
        elif k == 1:
            if rng.random() < 0.7:                   # points, each with or without its bead
                n = int(rng.integers(3, 8))
                w, top, deep = R(27, 40), R(16, 30), R(46, 58)
                bead = R(2.6, 5.5) if rng.random() < 0.75 else 0
                xs = np.linspace(50 - w, 50 + w, n)
                ys = [top + abs(x - 50) / w * R(0, 9) for x in xs]
                zig = [50 - w * 0.55, 80]
                for i, (x, y) in enumerate(zip(xs, ys)):
                    zig += [x, y]
                    if i < n - 1:
                        zig += [(x + xs[i + 1]) / 2, deep]
                zig += [50 + w * 0.55, 80]
                poly(m, *zig)
                if bead:
                    for x, y in zip(xs, ys):
                        disc(m, x, y, bead)
            else:                                    # one bead over a round crown
                top = R(32, 42)
                body(m, int(rng.integers(1, 4)), top, R(24, 36))
                disc(m, 50, top - R(3, 8), R(6, 11))
        elif k == 2:
            w, top = R(17, 27), R(24, 36)
            box(m, 50 - w * 0.8, top + 12, 50 + w * 0.8, 80)
            box(m, 50 - w, top + 8, 50 + w, top + 18)
            n = int(rng.integers(3, 5))
            step = 2 * w / (2 * n - 1)
            for i in range(n):
                box(m, 50 - w + 2 * i * step, top - 2, 50 - w + (2 * i + 1) * step, top + 9)
        elif k == 3:
            w, top = R(13, 22), R(22, 34)
            poly(m, 50, top, 50 + w * 0.8, top + 14, 50 + w, top + 28, 50 + w * 0.45, 66, 50 + w * 0.7, 80,
                 50 - w * 0.7, 80, 50 - w * 0.45, 66, 50 - w, top + 28, 50 - w * 0.8, top + 14)
            oval(m, 50, top + 26, w, R(17, 24))
            disc(m, 50, top - 2, R(3.5, 6))
            if rng.random() < 0.7:
                marks.append((50 + w * 0.55, top + 14, 50 - w * 0.2, top + 30) if rng.random() < 0.5 else (50, top + 16, 50, top + 32))
                if len(marks) and marks[-1][0] == 50:
                    marks.append((43, top + 23, 57, top + 23))
        elif k == 4:
            jit = lambda x, y: (x + R(-3, 3), y + R(-3, 3))
            head = [jit(*q) for q in ((28, 80), (33, 63), (48, 50), (36, 53), (27, 60), (17, 55), (19, 46), (32, 30), (38, 25),
                                      (40, 14), (48, 22), (56, 15), (58, 24), (72, 36), (78, 56), (76, 80))]
            flip = rng.random() < 0.5
            poly(m, *[c for x, y in head for c in (100 - x if flip else x, y)])
            eye = (38, 34) if not flip else (62, 34)
            marks.append((eye[0] - 1.5, eye[1], eye[0] + 1.5, eye[1]))
        else:
            r, y = R(10, 16), R(34, 46)
            disc(m, 50, y, r)
            oval(m, 50, y + r + 2, r * R(0.9, 1.3), 4)
            w = R(14, 24)
            poly(m, 50 - r * 0.55, y + r, 50 + r * 0.55, y + r, 50 + w, 80, 50 - w, 80)
        bw = base_w * (0.82 if k == 5 else 1)
        box(m, 50 - bw, base_y - R(0, 2), 50 + bw, base_y + R(5, 11))
        return m, marks

    shapes = [shape(k) for k in range(6)]
    ring = max(1, round(line * u))
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * ring + 1, 2 * ring + 1))
    yy = np.linspace(-1, 1, big, dtype=np.float32)[:, None, None]
    out = []
    for fill in (light, dark):
        is_dark = fill is dark
        for m, marks in shapes:
            outer = cv2.dilate(m, kernel)
            rgb = np.tile(ink, (big, big, 1)).astype(np.float32)
            inner = np.clip(fill - yy * grad, 0, 255) + np.zeros((big, big, 3), np.float32)
            if band:
                inner[round(66 * u):] = np.clip(inner[round(66 * u):] * (0.75 if not is_dark else 0.7), 0, 255)
            a = (m.astype(np.float32) / 255)[..., None]
            rgb = rgb * (1 - a) + inner * a
            detail = ink if not is_dark else np.clip(fill * 1.5 + 90, 0, 255)
            col = tuple(float(c) for c in detail)
            for x0, y0, x1, y1 in marks:
                mask = np.zeros((big, big), np.uint8)
                cv2.line(mask, tuple(pts(x0, y0)[0]), tuple(pts(x1, y1)[0]), 255, max(1, round(u * 2.6)), cv2.LINE_AA)
                t = (mask.astype(np.float32) / 255)[..., None]
                rgb = rgb * (1 - t) + np.array(col, np.float32) * t
            if is_dark and grad == 0 and not band and lum(dark) < 70:    # the white rim some black sets have
                thin = cv2.dilate(outer, np.ones((3, 3), np.uint8), iterations=1) if line < 2.4 else outer
                if line < 2.4:
                    t = (np.clip(thin.astype(np.float32) - outer, 0, 255) / 255)[..., None]
                    rgb = rgb * (1 - t) + 235 * t
                    outer = thin
            im = np.concatenate([rgb, outer[..., None].astype(np.float32)], axis=2)
            out.append(cv2.resize(im.astype(np.float32), (size, size), interpolation=cv2.INTER_AREA))
    return out


def load_boards(folder, names=None, skip=()):
    out = {}
    for f in sorted(os.listdir(folder)):
        n = f.rsplit('.', 1)[0]
        if n in skip or (names and n not in names):
            continue
        out[n] = cv2.imread(os.path.join(folder, f))
    return out


def rand_color(rng, lo=0, hi=255):
    return np.array([rng.uniform(lo, hi) for _ in range(3)], np.float32)


def lum(c):
    return 0.114 * c[0] + 0.587 * c[1] + 0.299 * c[2]


def flat_board(rng, s):
    """A plain two-colour board of the kind most apps draw, sometimes with grain, gradient or a grid line."""
    known = [((181, 217, 240), (99, 136, 181)), ((208, 236, 235), (82, 149, 115)), ((238, 238, 238), (150, 150, 150)),
             ((229, 222, 221), (175, 134, 140)), ((221, 255, 255), (102, 166, 134))]
    if rng.random() < 0.3:
        light, dark = (np.array(c, np.float32) for c in known[rng.integers(len(known))])
    else:
        while True:
            light, dark = rand_color(rng, 90, 255), rand_color(rng, 10, 210)
            if lum(light) - lum(dark) > 28:
                break
    n = 8 * s
    yy, xx = np.mgrid[0:n, 0:n]
    mask = (((xx // s) + (yy // s)) % 2).astype(np.float32)[..., None]
    img = light * (1 - mask) + dark * mask
    if rng.random() < 0.25:  # wood-like or stone-like grain
        small = rng.standard_normal((rng.integers(3, 40), rng.integers(3, 40))).astype(np.float32)
        img = img + cv2.resize(small, (n, n), interpolation=cv2.INTER_CUBIC)[..., None] * rng.uniform(3, 14)
    if rng.random() < 0.08:
        col = rand_color(rng)
        for i in range(9):
            cv2.line(img, (i * s, 0), (i * s, n), col.tolist(), max(1, s // 40))
            cv2.line(img, (0, i * s), (n, i * s), col.tolist(), max(1, s // 40))
    return np.clip(img, 0, 255).astype(np.float32), light, dark


def print_board(rng, s):
    """A printed diagram: white light squares; dark squares hatched, dotted or grey."""
    n = 8 * s
    paper = np.array([rng.uniform(225, 255)] * 3, np.float32) - np.array([rng.uniform(0, 14), rng.uniform(0, 5), 0], np.float32)
    ink = rng.uniform(0, 70)
    dark = np.tile(paper, (n, n, 1))
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    kind = rng.integers(4)
    period = max(2.5, s / rng.uniform(5, 13))
    if kind == 0 or kind == 1:  # diagonal hatching, either way
        t = (xx + yy if kind == 0 else xx - yy) / math.sqrt(2)
        dist = np.abs((t / period) % 1 - 0.5)
        width = rng.uniform(0.12, 0.28)
        a = np.clip((width - dist) * period + 0.5, 0, 1)[..., None]
        dark = dark * (1 - a) + ink * a
    elif kind == 2:  # dots
        d = np.hypot((xx % period) - period / 2, (yy % period) - period / 2)
        a = np.clip(period * rng.uniform(0.2, 0.34) - d + 0.5, 0, 1)[..., None]
        dark = dark * (1 - a) + ink * a
    else:
        dark = dark * rng.uniform(0.55, 0.82)
    mask = (((xx // s) + (yy // s)) % 2)[..., None]
    img = paper * (1 - mask) + dark * mask
    return img.astype(np.float32), paper, paper * 0.6


def piece_image(rng, src, size, sx, sy, ramp=None, gray=False, weight=0):
    w, h = max(4, round(size * sx)), max(4, round(size * sy))
    q = src.copy()
    a = q[..., 3:4] / 255
    rgb = q[..., :3]
    if ramp is not None:  # recolour: luminance picks between two colours
        t = ((0.114 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.299 * rgb[..., 2]) / 255)[..., None]
        rgb = ramp[0] * (1 - t) + ramp[1] * t
    if gray:
        g = 0.114 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.299 * rgb[..., 2]
        rgb = np.repeat(g[..., None], 3, axis=2)
    pm = np.concatenate([rgb * a, a * 255], axis=2).astype(np.float32)
    if weight:
        k = np.ones((3, 3), np.uint8)
        pm = cv2.dilate(pm, k, iterations=1) if weight > 0 else cv2.erode(pm, k, iterations=1)
    return cv2.resize(pm, (w, h), interpolation=cv2.INTER_AREA if w < pm.shape[1] else cv2.INTER_LINEAR)


def paste(dst, pm, x, y, alpha=1.0, color=None):
    """Premultiplied paste with its top-left at (x, y)."""
    h, w = pm.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(dst.shape[1], x + w), min(dst.shape[0], y + h)
    if x1 <= x0 or y1 <= y0:
        return
    s = pm[y0 - y:y1 - y, x0 - x:x1 - x]
    a = s[..., 3:4] / 255 * alpha
    top = s[..., :3] * alpha if color is None else color * a
    dst[y0:y1, x0:x1] = dst[y0:y1, x0:x1] * (1 - a) + top


def tint(img, x0, y0, x1, y1, color, a):
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + np.asarray(color, np.float32) * a


def overlay(img, draw, color, a):
    """Draw a shape with `draw(mask)` and lay it over the image half see-through."""
    mask = np.zeros(img.shape[:2], np.uint8)
    draw(mask)
    m = (mask.astype(np.float32) / 255 * a)[..., None]
    img[:] = img * (1 - m) + np.asarray(color, np.float32) * m


HILITE = [(80, 235, 247), (90, 220, 190), (210, 170, 80), (70, 80, 235), (60, 150, 245), (200, 90, 180)]
BADGE = [(50, 60, 220), (30, 140, 240), (60, 200, 240), (180, 150, 40), (90, 170, 90), (170, 90, 60)]


def decorate_under(rng, img, s, labels, p):
    """What lies under the pieces: highlighted squares and the check glow."""
    def sq(r, c, col, a):
        tint(img, c * s, r * s, (c + 1) * s, (r + 1) * s, col, a)
    if rng.random() < p.get('last', 0.45):
        col = HILITE[rng.integers(len(HILITE))] if rng.random() < 0.8 else rand_color(rng)
        a = rng.uniform(0.25, 0.7)
        for _ in range(2):
            sq(rng.integers(8), rng.integers(8), col, a)
    if rng.random() < p.get('extra', 0.12):
        col, a = HILITE[rng.integers(len(HILITE))], rng.uniform(0.3, 0.8)
        for _ in range(rng.integers(1, 4)):
            sq(rng.integers(8), rng.integers(8), col, a)
    kings = [i for i in range(64) if labels[i] in (1, 7)]
    if kings and rng.random() < p.get('glow', 0.1):
        i = kings[rng.integers(len(kings))]
        cx, cy = (i % 8 + 0.5) * s, (i // 8 + 0.5) * s
        yy, xx = np.mgrid[0:img.shape[0], 0:img.shape[1]].astype(np.float32)
        a = np.clip(1.15 - np.hypot(xx - cx, yy - cy) / (0.55 * s), 0, 1)[..., None] * 0.9
        img[:] = img * (1 - a) + np.array((40, 30, 235), np.float32) * a


def write(img, text, org, scale, color, thick, font=cv2.FONT_HERSHEY_SIMPLEX):
    """cv2.putText for a float picture (it only draws on bytes)."""
    mask = np.zeros(img.shape[:2], np.uint8)
    cv2.putText(mask, text, org, font, scale, 255, thick, cv2.LINE_AA)
    m = (mask.astype(np.float32) / 255)[..., None]
    img[:] = img * (1 - m) + np.asarray(color, np.float32) * m


def coords(rng, img, s, light, dark, flipped):
    """File letters and rank numbers inside the edge squares."""
    scale = s * rng.uniform(0.17, 0.27) / 22
    th = max(1, round(s / 45))
    files, ranks = 'abcdefgh', '87654321'
    if flipped:
        files, ranks = files[::-1], ranks[::-1]
    for i in range(8):
        for text, c, r, dx, dy in ((files[i], i, 7, 0.76, 0.93), (ranks[i], 0, i, 0.05, 0.25)):
            col = dark if (r + c) % 2 == 0 else light
            write(img, text, (round((c + dx) * s), round((r + dy) * s)), scale, col, th)


def decorate_over(rng, img, s, labels, p):
    """What lies over the pieces: move dots, arrows, badges, a pointer."""
    def centre(i):
        return ((i % 8 + 0.5) * s, (i // 8 + 0.5) * s)
    if rng.random() < p.get('dots', 0.12):
        col = (30, 30, 30) if rng.random() < 0.6 else HILITE[rng.integers(len(HILITE))]
        a = rng.uniform(0.2, 0.55)
        for _ in range(rng.integers(1, 12)):
            i = rng.integers(64)
            x, y = (round(v) for v in centre(i))
            if labels[i]:
                overlay(img, lambda m: cv2.circle(m, (x, y), round(s * 0.46), 255, max(1, round(s * 0.08)), cv2.LINE_AA), col, a)
            else:
                overlay(img, lambda m: cv2.circle(m, (x, y), round(s * rng.uniform(0.12, 0.19)), 255, -1, cv2.LINE_AA), col, a)
    if rng.random() < p.get('arrow', 0.18):
        col = HILITE[rng.integers(len(HILITE))] if rng.random() < 0.8 else rand_color(rng)
        for _ in range(rng.integers(1, 4)):
            i, j = rng.integers(64), rng.integers(64)
            if i == j:
                continue
            (x0, y0), (x1, y1) = centre(i), centre(j)
            th = max(1, round(s * rng.uniform(0.1, 0.24)))

            def draw(m):
                dx, dy = x1 - x0, y1 - y0
                n = math.hypot(dx, dy)
                ux, uy = dx / n, dy / n
                h = s * rng.uniform(0.34, 0.5)
                bx, by = x1 - ux * h, y1 - uy * h
                cv2.line(m, (round(x0), round(y0)), (round(bx), round(by)), 255, th, cv2.LINE_AA)
                tri = np.array([[x1, y1], [bx - uy * h * 0.6, by + ux * h * 0.6], [bx + uy * h * 0.6, by - ux * h * 0.6]])
                cv2.fillPoly(m, [tri.round().astype(np.int32)], 255, cv2.LINE_AA)
            overlay(img, draw, col, rng.uniform(0.4, 0.85))
    if rng.random() < p.get('badge', 0.14):
        for _ in range(rng.integers(1, 3)):
            i = rng.integers(64)
            x, y = centre(i)
            r = s * rng.uniform(0.15, 0.23)
            x, y = round(x + s * rng.uniform(0.25, 0.45)), round(y - s * rng.uniform(0.25, 0.45))
            col = BADGE[rng.integers(len(BADGE))]
            cv2.circle(img, (x, y), round(r), col, -1, cv2.LINE_AA)
            text = ['??', '!', '?!', '?', '!!', '*'][rng.integers(6)]
            fs = r / 20
            (tw, th), _ = cv2.getTextSize(text, cv2.FONT_HERSHEY_DUPLEX, fs, max(1, round(r / 6)))
            write(img, text, (x - tw // 2, y + th // 2), fs, (255, 255, 255), max(1, round(r / 6)), cv2.FONT_HERSHEY_DUPLEX)
    if rng.random() < p.get('pointer', 0.07):
        x, y = rng.uniform(0, 8 * s), rng.uniform(0, 8 * s)
        u = s * rng.uniform(0.25, 0.7)
        if rng.random() < 0.6:  # a mouse arrow
            pts = np.array([[0, 0], [0, 1], [0.24, 0.78], [0.42, 1.15], [0.58, 1.08], [0.42, 0.72], [0.72, 0.72]]) * u + [x, y]
            cv2.fillPoly(img, [pts.round().astype(np.int32)], (250, 250, 250), cv2.LINE_AA)
            cv2.polylines(img, [pts.round().astype(np.int32)], True, (20, 20, 20), max(1, round(u / 20)), cv2.LINE_AA)
        else:  # a finger
            col = np.array((rng.uniform(80, 150), rng.uniform(120, 190), rng.uniform(170, 240)), np.float32)
            overlay(img, lambda m: cv2.ellipse(m, (round(x), round(y)), (round(u * 0.35), round(u * 1.1)), rng.uniform(-40, 40), 0, 360, 255, -1, cv2.LINE_AA), col, 1.0)


def random_labels(rng):
    density = rng.uniform(0.08, 0.85)
    lab = np.where(rng.random(64) < density, rng.integers(1, 13, 64), 0)
    return lab.astype(np.uint8)


def draw_board(rng, sets, boards, labels, s, style, deco, flipped=False):
    """The board alone, 8s x 8s, with `labels` in reading order of the picture. style: 'theme', 'flat' or 'print'."""
    n = 8 * s
    if style == 'theme' and boards:
        src = boards[list(boards)[rng.integers(len(boards))]]
        img = cv2.resize(src, (n, n), interpolation=cv2.INTER_AREA).astype(np.float32)
        light = img[: s // 2 + 1, : s // 2 + 1].reshape(-1, 3).mean(axis=0)
        dark = img[: s // 2 + 1, s: s + s // 2 + 1].reshape(-1, 3).mean(axis=0)
    elif style == 'print':
        img, light, dark = print_board(rng, s)
    else:
        img, light, dark = flat_board(rng, s)
    if style != 'print':
        decorate_under(rng, img, s, labels, deco)
    if rng.random() < deco.get('coords', 0.45) and s >= 22:
        coords(rng, img, s, light, dark, flipped)

    pieces = sets
    gray = style == 'print'
    ramps = [None, None]
    if rng.random() < deco.get('recolour', 0.3) and not gray:
        white = rand_color(rng, 190, 255)
        black = rand_color(rng, 0, 190)
        while lum(black) > 120:
            black *= 0.8
        ramps = [(rand_color(rng, 0, 90), white), (black * 0.6, np.clip(black * 1.9 + 45, 0, 255))]
    scale = rng.uniform(0.8, 1.1) if rng.random() < deco.get('warp', 0.75) else 1.0
    sx = scale * (rng.uniform(0.9, 1.1) if rng.random() < deco.get('warp', 0.75) * 0.5 else 1.0)
    sy = scale * (rng.uniform(0.9, 1.1) if rng.random() < deco.get('warp', 0.75) * 0.5 else 1.0)
    weight = int(rng.choice([-1, 0, 1], p=[0.08, 0.84, 0.08])) if deco.get('warp', 0.75) else 0
    oy = rng.uniform(-0.04, 0.04) if deco.get('warp', 0.75) else 0
    shadow = rng.random() < deco.get('shadow', 0.15) and not gray
    drawn = {}
    for i in range(64):
        k = int(labels[i])
        if not k:
            continue
        if k not in drawn:
            drawn[k] = piece_image(rng, pieces[k - 1], s, sx, sy, ramps[0 if k <= 6 else 1], gray, weight)
        pm = drawn[k]
        x = round((i % 8 + 0.5) * s - pm.shape[1] / 2)
        y = round((i // 8 + 0.5 + oy) * s - pm.shape[0] / 2)
        if shadow:
            paste(img, pm, x + max(1, s // 22), y + max(1, s // 22), 0.35, np.zeros(3, np.float32))
        paste(img, pm, x, y)
    decorate_over(rng, img, s, labels, deco)
    return img


def surround(rng, board, s, print_style, pad):
    """The board inside a bigger canvas: a page or an app around it."""
    n = board.shape[0]
    bg = np.array([rng.uniform(215, 255)] * 3, np.float32) if print_style or rng.random() < 0.3 else rand_color(rng, 0, 255)
    canvas = np.tile(bg, (n + 2 * pad, n + 2 * pad, 1)).astype(np.float32)
    ink = (255, 255, 255) if lum(bg) < 128 else (10, 10, 10)
    if rng.random() < 0.5:  # words and buttons around the board
        for _ in range(rng.integers(2, 14)):
            x, y = int(rng.integers(0, n + pad)), int(rng.integers(0, n + 2 * pad))
            if rng.random() < 0.5:
                cv2.rectangle(canvas, (x, y), (x + int(rng.integers(10, 2 * pad + 10)), y + int(rng.integers(4, pad + 6))), rand_color(rng).tolist(), -1)
            else:
                write(canvas, 'Qe4 12. Nf3 white to move', (x, y), max(0.25, s / 90), ink, 1)
    canvas[pad:pad + n, pad:pad + n] = board
    if rng.random() < (0.8 if print_style else 0.15):  # a frame
        t = max(1, round(s * rng.uniform(0.02, 0.1)))
        gap = int(rng.integers(0, max(1, s // 6)))
        cv2.rectangle(canvas, (pad - gap - t, pad - gap - t), (pad + n + gap + t - 1, pad + n + gap + t - 1),
                      ink if print_style else rand_color(rng).tolist(), t)
    return canvas


def camera(rng, img, strength=1.0):
    """What a phone camera does to a screen or a page."""
    h, w = img.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    if rng.random() < 0.4 * strength:  # moire: two fine gratings
        m = np.zeros((h, w), np.float32)
        for _ in range(2):
            ang, f = rng.uniform(0, math.pi), rng.uniform(0.03, 0.3)
            m += np.sin((xx * math.cos(ang) + yy * math.sin(ang)) * 2 * math.pi * f + rng.uniform(0, 6.3))
        img = img * (1 + m[..., None] * rng.uniform(0.01, 0.07))
    if rng.random() < 0.7 * strength:  # uneven light
        ang = rng.uniform(0, 2 * math.pi)
        t = (xx * math.cos(ang) + yy * math.sin(ang)) / max(h, w)
        t = (t - t.min()) / max(1e-6, t.max() - t.min())
        lo, hi = rng.uniform(0.5, 0.95), rng.uniform(1.0, 1.25)
        img = img * (lo + (hi - lo) * t)[..., None]
    if rng.random() < 0.35 * strength:  # glare
        cx, cy = rng.uniform(0, w), rng.uniform(0, h)
        r = rng.uniform(0.1, 0.5) * w
        a = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (r * r))[..., None] * rng.uniform(0.2, 0.65)
        img = img * (1 - a) + 255 * a
    if rng.random() < 0.6 * strength:  # colour cast and washed-out blacks
        img = img * np.array([rng.uniform(0.82, 1.12) for _ in range(3)], np.float32) + rng.uniform(-10, 35)
    img = np.clip(img, 0, 255)
    if rng.random() < 0.5 * strength:
        img = 255 * (img / 255) ** rng.uniform(0.7, 1.45)
    return img.astype(np.float32)


def soften(rng, img, noise, blur, jpeg):
    if blur > 0.05:
        img = cv2.GaussianBlur(img, (0, 0), blur)
    if noise > 0.2:
        img = img + rng.standard_normal(img.shape).astype(np.float32) * noise
    img = np.clip(img, 0, 255).astype(np.uint8)
    if jpeg < 100:
        _, buf = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, int(jpeg)])
        img = cv2.imdecode(buf, cv2.IMREAD_COLOR)
    return img


def warp_board(img, corners):
    """Corners (tl, tr, br, bl) of the board in `img` -> the SIDE x SIDE board the model reads.
    Twice the size then area-averaged, the same as js/photogrid.js warpBoard."""
    lo, hi = EDGE * 2.0, (EDGE + 8 * CELL) * 2.0
    dst = np.array([[lo, lo], [hi, lo], [hi, hi], [lo, hi]], np.float32)
    H = cv2.getPerspectiveTransform(dst - 0.5, np.asarray(corners, np.float32) - 0.5)
    big = cv2.warpPerspective(img, H, (SIDE * 2, SIDE * 2), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP,
                              borderMode=cv2.BORDER_REPLICATE)
    return cv2.resize(big, (SIDE, SIDE), interpolation=cv2.INTER_AREA)
