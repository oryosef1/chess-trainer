"""Test pictures with known answers, made from sets and boards the model never saw, for eval.mjs.
  python maketests.py <pieces-dir> <boards-dir> <out-dir> [--clean 400] [--photo 300] [--seed 5]
Each picture is raw RGBA (no PNG reader needed in Node); tests.json says where the board is and what stands on it."""
import argparse
import json
import math
import os

import cv2
import numpy as np

import common as C

# common two-colour boards of apps and sites, as B G R; drawn here, no site's artwork
FLAT = [((181, 217, 240), (99, 136, 181)), ((208, 236, 235), (82, 149, 115)), ((230, 227, 222), (173, 162, 140)),
        ((236, 236, 236), (189, 140, 90)), ((204, 210, 214), (120, 112, 104))]


def position(rng):
    """64 codes in White-at-the-bottom reading order: a game part-played, pawns only ever forward."""
    board = [[0] * 8 for _ in range(8)]
    back = [3, 5, 4, 2, 1, 4, 5, 3]   # R N B Q K B N R in class numbers
    gone = rng.uniform(0, 0.75)
    for c in range(8):
        for colour, home, pawn, d in ((0, 7, 6, -1), (6, 0, 1, 1)):
            if rng.random() > gone * 0.8:
                r = pawn + d * int(rng.choice([0, 1, 2, 3, 4], p=[0.45, 0.22, 0.2, 0.09, 0.04]))
                if not board[r][c]:
                    board[r][c] = 6 + colour
            piece = back[c]
            if piece != 1 and rng.random() < gone:
                continue
            r, f = home, c
            if rng.random() < (0.55 if piece != 1 else 0.2):
                for _ in range(20):
                    r2 = int(np.clip(home + d * int(rng.integers(0, 6 if piece != 1 else 2)), 0, 7))
                    f2 = int(rng.integers(0, 8)) if piece != 1 else int(np.clip(c + rng.integers(-3, 4), 0, 7))
                    if not board[r2][f2]:
                        r, f = r2, f2
                        break
            if not board[r][f]:
                board[r][f] = piece + colour
    return np.array(sum(board, []), np.uint8)


def held(pieces):
    return [(n, C.load_set(pieces, n)) for n in C.HELD_SETS]


def board_picture(rng, sets, boards, labels, s, deco, flipped, style=None):
    style = style or ('theme' if rng.random() < 0.4 else 'flat')
    if style == 'flat':
        light, dark = (np.array(c, np.float32) for c in FLAT[rng.integers(len(FLAT))])
        n = 8 * s
        yy, xx = np.mgrid[0:n, 0:n]
        m = (((xx // s) + (yy // s)) % 2)[..., None]
        base = (light * (1 - m) + dark * m).astype(np.uint8)
        return C.draw_board(rng, sets, {'flat': base}, labels, s, 'theme', deco, flipped)
    return C.draw_board(rng, sets, boards, labels, s, style, deco, flipped)


def screenshot(rng, board, s):
    """A page or an app around the board, as a screen shows it."""
    n = 8 * s
    w = int(n * rng.uniform(1.0, 1.7)) + 2
    h = int(n * rng.uniform(1.0, 2.0)) + 2
    bg = np.array([(36, 33, 32), (250, 250, 250), (43, 43, 40), (60, 40, 25), (238, 240, 242)][rng.integers(5)], np.float32)
    img = np.tile(bg, (h, w, 1)).astype(np.float32)
    ink = (230, 230, 230) if C.lum(bg) < 128 else (30, 30, 30)
    x0, y0 = int(rng.integers(0, w - n + 1)), int(rng.integers(0, h - n + 1))
    for _ in range(30):
        x, y = int(rng.integers(0, w)), int(rng.integers(12, h))
        if rng.random() < 0.3:
            cv2.rectangle(img, (x, y), (x + int(rng.integers(20, 200)), y + int(rng.integers(10, 50))), C.rand_color(rng, 30, 220).tolist(), -1)
        else:
            C.write(img, ['1. e4 e5 2. Nf3 Nc6', 'Analysis', 'White to move', '10:00', 'Rematch   New game'][rng.integers(5)],
                    (x, y), rng.uniform(0.4, 1.0), ink, 1)
    img[y0:y0 + n, x0:x0 + n] = board
    img = np.clip(img, 0, 255).astype(np.uint8)
    return img, np.array([[x0, y0], [x0 + n, y0], [x0 + n, y0 + n], [x0, y0 + n]], np.float32)


def photo(rng, board, s, printed):
    """A hand-held picture of a screen or a page: tilt, perspective, lens softness, light, noise, JPEG."""
    pad = int(s * 1.5)
    flat = C.surround(rng, board, s, printed, pad)
    n = 8 * s
    src = np.array([[pad, pad], [pad + n, pad], [pad + n, pad + n], [pad, pad + n]], np.float32)
    W, H = (1600, 1200) if rng.random() < 0.5 else (1200, 1600)
    side = min(W, H) * rng.uniform(0.45, 0.85)
    ang = math.radians(rng.uniform(-12, 12))
    rot = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
    dst = (np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]]) * side / 2) @ rot.T
    dst = dst + rng.uniform(-0.09, 0.09, (4, 2)) * side + [W / 2 + rng.uniform(-0.5, 0.5) * (W - side) * 0.6,
                                                         H / 2 + rng.uniform(-0.5, 0.5) * (H - side) * 0.6]
    # the whole board is in the picture, as a person holds the phone
    dst = dst + np.clip(8 - dst.min(0), 0, None) - np.clip(dst.max(0) - [W - 8, H - 8], 0, None)
    dst = dst.astype(np.float32)
    M = cv2.getPerspectiveTransform(src, dst)
    bg = np.tile(C.rand_color(rng, 20, 200), (H, W, 1)).astype(np.float32)
    bg += cv2.resize(rng.standard_normal((24, 24)).astype(np.float32), (W, H))[..., None] * 14
    warped = cv2.warpPerspective(flat, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(-1, -1, -1))
    img = np.where(warped >= 0, warped, bg).astype(np.float32)
    img = C.camera(rng, img)
    img = C.soften(rng, img, rng.uniform(1, 6), rng.uniform(0.3, 1.6), rng.uniform(55, 95))
    return img, dst


def negatives(rng):
    out = []

    def add(name, img):
        out.append((name, np.clip(img, 0, 255).astype(np.uint8)))
    for k in range(6):  # a face, roughly
        img = np.full((900, 700, 3), C.rand_color(rng, 60, 220), np.float32)
        skin = (rng.uniform(100, 170), rng.uniform(140, 200), rng.uniform(190, 250))
        cv2.ellipse(img, (350, 450), (220, 300), 0, 0, 360, skin, -1, cv2.LINE_AA)
        for x in (265, 435):
            cv2.ellipse(img, (x, 380), (45, 22), 0, 0, 360, (240, 240, 240), -1, cv2.LINE_AA)
            cv2.circle(img, (x, 380), 18, (60, 40, 30), -1, cv2.LINE_AA)
        cv2.ellipse(img, (350, 590), (90, 35), 0, 0, 180, (60, 60, 180), -1, cv2.LINE_AA)
        cv2.ellipse(img, (350, 210), (240, 110), 0, 180, 360, (20, 30, 50), -1, cv2.LINE_AA)
        add('face', C.soften(rng, img, 4, 1.2, 80))
    for k in range(6):  # a page of text
        img = np.full((1200, 900, 3), 245, np.float32)
        for y in range(60, 1180, 34):
            C.write(img, 'the knight came to f3 and the game went on for a while '[: int(rng.integers(20, 55))], (50, y), 0.75, (30, 30, 30), 1)
        add('text', C.soften(rng, img, 2, 0.5, 85))
    for k in range(6):  # a crossword
        n = int(rng.integers(8, 16))
        c = 800 // n
        img = np.full((c * n + 100, c * n + 100, 3), 250, np.float32)
        for y in range(n):
            for x in range(n):
                if rng.random() < 0.25:
                    img[50 + y * c:50 + (y + 1) * c, 50 + x * c:50 + (x + 1) * c] = 20
        for i in range(n + 1):
            cv2.line(img, (50 + i * c, 50), (50 + i * c, 50 + n * c), (20, 20, 20), 2)
            cv2.line(img, (50, 50 + i * c), (50 + n * c, 50 + i * c), (20, 20, 20), 2)
        add('crossword', C.soften(rng, img, 2, 0.5, 90))
    for k in range(6):  # a spreadsheet, some with striped rows
        img = np.full((900, 1400, 3), 255, np.float32)
        if k % 2:
            for y in range(40, 900, 56):
                img[y:y + 28] = (235, 225, 210)
        for y in range(40, 900, 28):
            cv2.line(img, (0, y), (1400, y), (200, 200, 200), 1)
        for x in range(60, 1400, 110):
            cv2.line(img, (x, 0), (x, 900), (200, 200, 200), 1)
        for _ in range(120):
            C.write(img, str(int(rng.integers(0, 100000))), (int(rng.integers(0, 1300)), int(rng.integers(60, 890))), 0.5, (20, 20, 20), 1)
        add('spreadsheet', C.soften(rng, img, 0, 0, 92))
    for k in range(10):  # an empty chequered cloth, seen at an angle
        s = 90
        a, b = C.rand_color(rng, 150, 255), C.rand_color(rng, 0, 120)
        yy, xx = np.mgrid[0:s * 16, 0:s * 16]
        m = (((xx // s) + (yy // s)) % 2)[..., None]
        img = (a * (1 - m) + b * m).astype(np.float32)
        src = np.float32([[0, 0], [s * 16, 0], [s * 16, s * 16], [0, s * 16]])
        dst = (src - s * 8) * (0.9 if k % 2 else 1.4) + rng.uniform(-110, 110, (4, 2)) + [600, 600]
        img = cv2.warpPerspective(img, cv2.getPerspectiveTransform(src, dst.astype(np.float32)), (1200, 1200), borderMode=cv2.BORDER_REFLECT)
        add('cloth', C.soften(rng, C.camera(rng, img), 4, 0.8, 85))
    for k in range(4):  # nothing in particular
        img = cv2.resize(rng.uniform(0, 255, (9 + k, 12, 3)).astype(np.float32), (1200, 900), interpolation=cv2.INTER_CUBIC)
        add('blur', C.soften(rng, img, 8, 1, 80))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pieces')
    ap.add_argument('boards')
    ap.add_argument('out')
    ap.add_argument('--clean', type=int, default=400)
    ap.add_argument('--busy', type=int, default=200)
    ap.add_argument('--photo', type=int, default=400)
    ap.add_argument('--seed', type=int, default=5)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    sets = held(a.pieces)
    boards = C.load_boards(a.boards, names=C.HELD_BOARDS)
    tests = []

    def save(cat, img, **truth):
        name = f'{len(tests):05d}-{cat}.rgba'
        cv2.cvtColor(img, cv2.COLOR_BGR2RGBA).tofile(os.path.join(a.out, name))
        tests.append(dict(file=name, width=img.shape[1], height=img.shape[0], cat=cat, **truth))

    plain = dict(dots=0, arrow=0, badge=0, pointer=0, glow=0, extra=0, recolour=0, warp=0, shadow=0, last=0.5, coords=0.5)
    busy = dict(plain, dots=0.6, arrow=0.6, badge=0.6, pointer=0.3, glow=0.4, extra=0.5)
    rng = np.random.default_rng(a.seed)
    for cat, count in (('clean', a.clean), ('busy', a.busy), ('photo', a.photo)):
        for k in range(count):
            name, pieces = sets[k % len(sets)]
            lab = position(rng)
            black = bool(rng.random() < 0.4)
            seen = lab[::-1].copy() if black else lab
            printed = cat == 'photo' and rng.random() < 0.25
            s = int(rng.integers(34, 140)) if cat != 'photo' else int(rng.integers(56, 110))
            deco = dict(plain if cat == 'clean' else busy)
            if cat == 'photo':
                deco = dict(plain, dots=0.1, arrow=0.1, badge=0.05)
            board = board_picture(rng, pieces, boards, seen, s, deco, black, 'print' if printed else None)
            if cat == 'photo':
                img, corners = photo(rng, board, s, printed)
            else:
                img, corners = screenshot(rng, np.clip(board, 0, 255), s)
            save(cat, img, corners=corners.tolist(), cells=seen.tolist(), black=black, set=name, printed=bool(printed))
    for name, img in negatives(rng):
        save('no-' + name, img)
    json.dump(tests, open(os.path.join(a.out, 'tests.json'), 'w'))
    print(len(tests), 'pictures')


if __name__ == '__main__':
    main()
