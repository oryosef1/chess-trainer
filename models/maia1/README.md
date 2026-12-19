# Maia-1 nets (the "Human" opponent)

The nine lc0 weight files of Maia-1 (CSSLab, University of Toronto), one per rating 1100 to 1900, **exactly as published**:
<https://github.com/CSSLab/maia-chess/tree/master/maia_weights>. Licence GPL-3.0 (see `LICENSES.md`). `SHA256SUMS` lists them; `tests/human.test.mjs` checks.

Read by `js/maia.js` (our own protobuf reader and forward pass, no onnxruntime). 1.2 to 1.3 MB each; the app fetches one when a Human level is chosen and the
service worker keeps it (`models-ct` cache). Ratings are Lichess's scale.

To refresh: download the same folder, `shasum -a 256 *.gz > SHA256SUMS`. Never open these with anything but the app's reader or lc0.
