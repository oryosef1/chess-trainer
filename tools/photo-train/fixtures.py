"""The few pictures tests/photo.test.mjs and e2e/photo.mjs read, drawn from the app's own art only, with their answers.
  python fixtures.py <pieces-dir> <boards-dir> tests/fixtures/photo"""
import json
import os
import sys

import cv2
import numpy as np

import common as C

LIGHT, DARK = (181, 217, 240), (99, 136, 181)   # B G R
# pictured in the board's own reading order, White at the bottom
FEN = 'r1bq1rk1/pp2bppp/2n2n2/3p4/3P4/2NB1N2/PP3PPP/R1BQ1RK1'
LETTER = dict(zip('KQRBNPkqrbnp', range(1, 13)))


def cells(fen):
    out = []
    for row in fen.split('/'):
        for ch in row:
            out += [0] * int(ch) if ch.isdigit() else [LETTER[ch]]
    return np.array(out, np.uint8)


def pieces_of(labels, black):
    out = {}
    for i, k in enumerate(labels):
        if k:
            f, r = i % 8, 7 - i // 8
            if black:
                f, r = 7 - f, 7 - r
            out['abcdefgh'[f] + str(r + 1)] = C.PIECES[k - 1]
    return out


def board(sets, labels, s, last=()):
    n = 8 * s
    yy, xx = np.mgrid[0:n, 0:n]
    m = (((xx // s) + (yy // s)) % 2)[..., None]
    img = (np.array(LIGHT, np.float32) * (1 - m) + np.array(DARK, np.float32) * m).astype(np.float32)
    for i in last:
        C.tint(img, (i % 8) * s, (i // 8) * s, (i % 8 + 1) * s, (i // 8 + 1) * s, (80, 235, 247), 0.45)
    for i, k in enumerate(labels):
        if k:
            pm = C.piece_image(np.random.default_rng(1), sets[k - 1], s, 0.95, 0.95)
            C.paste(img, pm, round((i % 8 + 0.5) * s - pm.shape[1] / 2), round((i // 8 + 0.5) * s - pm.shape[0] / 2))
    return img


def page(b, w, h, x, y):
    img = np.tile(np.array((43, 41, 38), np.float32), (h, w, 1))
    n = b.shape[0]
    img[y:y + n, x:x + n] = b
    C.write(img, 'Analysis', (x, y - 14), 0.7, (230, 230, 230), 1)
    C.write(img, '8. O-O O-O   9. a3', (x, y + n + 30), 0.55, (200, 200, 200), 1)
    cv2.rectangle(img, (x, y + n + 46), (x + 110, y + n + 74), (90, 160, 100), -1)
    return np.clip(img, 0, 255).astype(np.uint8), [[x, y], [x + n, y], [x + n, y + n], [x, y + n]]


def main():
    pieces_dir, _, out = sys.argv[1:4]
    os.makedirs(out, exist_ok=True)
    sets = C.load_set(pieces_dir, 'app-standard')
    labels = cells(FEN)
    truth = {}

    def save(name, img, corners=None, seen=None, black=False):
        cv2.imwrite(os.path.join(out, name + '.png'), img, [cv2.IMWRITE_PNG_COMPRESSION, 9])
        truth[name] = dict(corners=corners, pieces=pieces_of(seen, black) if seen is not None else {}, black=black)

    img, corners = page(board(sets, labels, 40, last=(52, 36)), 360, 480, 20, 60)
    save('screen', img, corners, labels)
    turned = labels[::-1].copy()
    img, corners = page(board(sets, turned, 44), 390, 500, 19, 64)
    save('black', img, corners, turned, True)

    # a hand-held picture of a screen: tilted, unevenly lit, soft
    s, pad = 48, 60
    flat = C.surround(np.random.default_rng(2), board(sets, labels, s), s, False, pad)
    n = 8 * s
    src = np.float32([[pad, pad], [pad + n, pad], [pad + n, pad + n], [pad, pad + n]])
    dst = np.float32([[62, 128], [398, 104], [430, 470], [40, 452]])
    H = cv2.getPerspectiveTransform(src, dst)
    W, Hh = 480, 600
    warped = cv2.warpPerspective(flat, H, (W, Hh), flags=cv2.INTER_LINEAR, borderValue=(-1, -1, -1))
    bg = np.tile(np.array((70, 80, 90), np.float32), (Hh, W, 1))
    img = np.where(warped >= 0, warped, bg).astype(np.float32)
    yy, xx = np.mgrid[0:Hh, 0:W].astype(np.float32)
    img *= (0.7 + 0.45 * (xx + yy) / (W + Hh))[..., None]
    img = cv2.GaussianBlur(np.clip(img, 0, 255).astype(np.uint8), (0, 0), 0.9)
    save('photo', img, dst.tolist(), labels)

    # the screenshot again with a note lying over three squares' pieces: what the reader cannot be sure of
    b = board(sets, labels, 40, last=(52, 36))
    for i in (10, 21, 42):
        x, y = (i % 8) * 40, (i // 8) * 40
        cv2.rectangle(b, (x + 2, y + 14), (x + 37, y + 39), (245, 240, 236), -1)
        C.write(b, '...', (x + 9, y + 30), 0.6, (40, 40, 40), 2)
    img, corners = page(b, 360, 480, 20, 60)
    save('doubt', img, corners, labels)

    text = np.full((480, 360, 3), 245, np.uint8)
    for y in range(40, 470, 26):
        C.write(text, 'the knight came to f3 and the game went on', (16, y), 0.45, (30, 30, 30), 1)
    save('text', text)
    img, corners = page(board(sets, np.zeros(64, np.uint8), 40), 360, 480, 20, 60)
    save('empty', img, corners)
    json.dump(truth, open(os.path.join(out, 'truth.json'), 'w'), separators=(',', ':'))


if __name__ == '__main__':
    main()
