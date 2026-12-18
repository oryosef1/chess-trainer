# Licences of what the pieces are made from

## Classic shapes (the `classic` piece shape)

- Source: the cburnett chess pieces, Wikimedia Commons, <https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces/Standard>.
- Authors: Colin M.L. Burnett (en.wikipedia User:Cburnett) and Rfc1394.
- Licence: Creative Commons Attribution-ShareAlike 3.0 Unported (CC BY-SA 3.0), <https://creativecommons.org/licenses/by-sa/3.0/> (the file header of
  `lib/cm-assets/pieces/standard.svg` states it, as modified by shaack for cm-chessboard).
- Where it is used:
  - `lib/cm-assets/pieces/standard.svg`: the pieces of the old Classic set, as shipped by cm-chessboard.
  - `art/shared/_chess.py` (`_CLS`, the family "classic"): the outlines of those pieces as geometry that the sets' styles paint.
  - `lib/cm-assets/pieces/<set>-classic.svg`, 23 sprites: **derivatives** of the outlines above, painted in each set's own style. They stay under
    CC BY-SA 3.0; each file carries the notice in its header. Anyone who reuses them must keep the credit and the same licence.
- Credit in the app: Settings, Board and pieces, under "Piece shape".
- The app code and the studio pieces are not derived from these and are not under this licence.

## Studio shapes (the `studio` piece shape, `lib/cm-assets/pieces/<set>.svg`)

Our own work, drawn in code with artgen2 (`art/shared/_chess.py`, family "studio", and each set's `art/games/chess-<set>/src/pieces.py`).

## Other shape families

None. A family from another source would need a licence that allows a paid commercial app (MIT, BSD, Apache-2.0, CC0, CC BY or CC BY-SA),
checked in the primary licence text of its source repository, and a line here and in Settings. The Lichess sets are mostly CC BY-NC-SA, which does not.

## The Human opponent's nets (`models/maia1/`)

- Source: Maia-1, the University of Toronto CSSLab (McIlroy-Young, Sen, Kleinberg, Anderson, KDD 2020), <https://github.com/CSSLab/maia-chess>, folder `maia_weights/`
  (`maia-1100.pb.gz` to `maia-1900.pb.gz`, unchanged; SHA-256 in `models/maia1/SHA256SUMS`).
- Licence: **GNU GPL v3** (the repository's `LICENSE`; its README: "The software is available under the GPL License"). Same family as Stockfish, which the app already
  ships and publishes the source for. `js/maia.js` (our reader and forward pass of the lc0 net format) is written for this app and is published with it.
- Where it is used: `js/maia.js`, `js/human.js`, `js/maia-worker.js`: the "Human" opponent (docs/specs/2026-12-19-human-bot.md).
- Not used: Maia-2 (MIT, weights only on Google Drive) and Maia-3 (AGPL-3.0, weights included).
