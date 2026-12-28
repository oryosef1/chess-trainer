# The board reader of "From a photo": how to repeat the training

The app's half is `js/photogrid.js` (finds and straightens the board), `js/photonet.js` (the network, plain JS),
`js/photoread.js` and the weight file `models/photo/squares-v1.bin`. Spec: `docs/specs/2026-12-28-position-from-photo.md`.
No training or test picture is committed; only `tests/fixtures/photo/` (a few pictures of the app's own art).

## Steps

    python3 -m venv /tmp/pv && /tmp/pv/bin/pip install numpy opencv-python-headless torch
    # piece sets of lichess-org/lila (public/piece/<name>/wK.svg ...) in a folder of their own, then draw every set to PNG
    node tools/photo-train/render.mjs <pieces> <lila-piece-dir>
    py=/tmp/pv/bin/python
    $py tools/photo-train/data.py <pieces> img/boards <data>/train --n 40000 --seed 1
    $py tools/photo-train/data.py <pieces> img/boards <data>/more --n 20000 --seed 2
    $py tools/photo-train/data.py <pieces> img/boards <data>/val --n 1500 --seed 3
    $py tools/photo-train/train.py <data>/train <first.pt> --val <data>/val --epochs 12
    $py tools/photo-train/train.py <data>/train,<data>/more <model.pt> --val <data>/val --epochs 10 --from <first.pt> --lr 2.5e-3
    $py tools/photo-train/export.py <model.pt> models/photo/squares-v1.bin --calib <data>/val --check tests/fixtures/photo/check.json
    $py tools/photo-train/maketests.py <pieces> img/boards <tests>
    node tools/photo-train/eval.mjs <tests> --wrong
    $py tools/photo-train/fixtures.py <pieces> img/boards tests/fixtures/photo

The shipped weights also had one round before these two (12 epochs of an earlier form of the network, without the\nlook across the board; `--from` carried its convolutions over). The drawn boards take about 20 GB of disk; a training round is about half an hour on an Apple GPU. Run the Python with
`-I` when its inputs are downloaded files. The app keeps a fetched weight file for good (`models-ct` in `sw.js`): a
new one gets a new name (`squares-v2.bin`, and `WEIGHTS` in `js/photoview.js`).

**The network** (`train.py`, 176,000 parameters): each 32x32 square through a small CNN to 96 numbers, then one look
across the 64 squares (attention, 32 numbers a head), because whether a piece is White's or Black's, and which of two
crowns is the king, shows best beside the other pieces of the same picture. About a third of the training boards use
sets made up on the spot (`drawn_set` in `common.py`: random bodies, the sign that names the piece), so that it learns
the signs and not particular drawings.

## Piece sets and their licences

The lila list is its `COPYING.md`. Sets are drawn to pictures for training or testing only; none is shipped.

| Set | Licence | Used for |
|---|---|---|
| the app's studio sets and boards | our own | training (boards candy, jade, ocean, steam: test only) |
| the app's classic sets, standard (cburnett shapes) | CC BY-SA 3.0 (`LICENSES.md`) | training |
| merida | GPLv2+ | training |
| kiwen-suwi (neverRare) | CC BY 4.0 | training |
| celtic, fantasy (Maurizio Monge) | MIT | training |
| firi, totoy, papercut | CC BY 4.0 | training |
| chessnut | Apache 2.0 | test only |
| rhosgfx | CC0 1.0 | test only |
| spatial (Maurizio Monge) | MIT | test only |
| mpchess | GPLv3+ | test only |

A family listed in `HELD_SETS` or `HELD_BOARDS` (`common.py`) is never trained on: the test numbers are about art the
model has not seen. No Chess.com artwork, nothing scraped.
