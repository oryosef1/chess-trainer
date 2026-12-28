"""Make the training boards: warped 228 x 228 pictures and their 64 labels.
  python data.py <pieces-dir> <boards-dir> <out-prefix> [--n 40000] [--jobs 3] [--seed 1]
"""
import argparse
import os
from multiprocessing import Pool

import cv2
import numpy as np

import common as C

cv2.setNumThreads(1)
STATE = {}


def init(pieces, boards):
    fams = list(C.TRAIN_FAMILIES)
    STATE['fams'] = fams
    STATE['p'] = np.array([C.TRAIN_FAMILIES[f] for f in fams]) / sum(C.TRAIN_FAMILIES.values())
    STATE['sets'] = {f: [] if f == 'drawn' else [C.load_set(pieces, n) for n in C.family_sets(pieces, f) if n not in C.HELD_SETS]
                     for f in fams}
    STATE['boards'] = C.load_boards(boards, skip=C.HELD_BOARDS)


def one(seed):
    rng = np.random.default_rng(seed)
    fam = STATE['fams'][rng.choice(len(STATE['fams']), p=STATE['p'])]
    sets = STATE['sets'][fam]
    pieces = C.drawn_set(rng) if fam == 'drawn' else sets[rng.integers(len(sets))]
    s = int(round(np.exp(rng.uniform(np.log(16), np.log(100)))))
    r = rng.random()
    style = 'print' if r < 0.13 else 'theme' if r < 0.40 else 'flat'
    labels = C.random_labels(rng)
    board = C.draw_board(rng, pieces, STATE['boards'], labels, s, style, {}, flipped=rng.random() < 0.5)
    pad = max(8, int(s * 1.2))
    img = C.surround(rng, board, s, style == 'print', pad)
    corners = np.array([[pad, pad], [pad + 8 * s, pad], [pad + 8 * s, pad + 8 * s], [pad, pad + 8 * s]], np.float32)
    photo = rng.random() < 0.45
    if photo:
        # a tilted shot, straightened again: the resampling a real photo goes through
        j = corners + rng.uniform(-0.9, 0.9, (4, 2)).astype(np.float32) * s
        H = cv2.getPerspectiveTransform(corners, j)
        size = img.shape[1]
        img = cv2.warpPerspective(img, H, (size, size), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        corners = j
        img = C.camera(rng, img)
        img = C.soften(rng, img, rng.uniform(0, 7), rng.uniform(0, 1.3) * min(1.0, s / 30), rng.uniform(35, 100))
    else:
        blur = rng.uniform(0, 0.8) if rng.random() < 0.25 else 0
        jpeg = rng.uniform(30, 95) if rng.random() < 0.4 else 100
        img = C.soften(rng, img, rng.uniform(0, 3) if rng.random() < 0.15 else 0, blur, jpeg)
    # the grid is never found exactly: shift and stretch it by up to about 8% of a square, sometimes more
    spread = 0.08 if rng.random() < 0.9 else 0.14
    off = rng.uniform(-spread, spread, 2) * 0.6 + rng.uniform(-spread, spread, (4, 2)) * 0.6
    warped = C.warp_board(img, corners + (off * s).astype(np.float32))
    return warped, labels


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pieces')
    ap.add_argument('boards')
    ap.add_argument('out')
    ap.add_argument('--n', type=int, default=40000)
    ap.add_argument('--jobs', type=int, default=3)
    ap.add_argument('--seed', type=int, default=1)
    a = ap.parse_args()
    X = np.lib.format.open_memmap(a.out + '-x.npy', mode='w+', dtype=np.uint8, shape=(a.n, C.SIDE, C.SIDE, 3))
    Y = np.zeros((a.n, 64), np.uint8)
    seeds = range(a.seed * 10_000_000, a.seed * 10_000_000 + a.n)
    with Pool(a.jobs, init, (a.pieces, a.boards)) as pool:
        for i, (img, lab) in enumerate(pool.imap(one, seeds, chunksize=20)):
            X[i], Y[i] = img, lab
            if i % 5000 == 4999:
                print(i + 1, flush=True)
    X.flush()
    np.save(a.out + '-y.npy', Y)


if __name__ == '__main__':
    main()
