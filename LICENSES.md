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

## The opening explorer's data (`data/explorer/`)

- Source: the lichess.org open database, <https://database.lichess.org/>, standard rated games, December 2017 (`lichess_db_standard_rated_2017-12.pgn.zst`, 16,232,215 games,
  SHA-256 checked against the site's `sha256sums.txt`). Only counts are kept (how often each move was played from a position, with its results, by rating band): no game, no player name.
- Licence: **CC0** (public domain dedication): the site states "Database exports are released under the Creative Commons CC0 license."
- Where it is used: `js/explorer.js` and the explorer panel (analysis board, game review, opening line screen). Built by `tools/explorer/` (the build is documented in `tools/explorer/README.md`).
- Credit in the app: Settings, Credits: "Opening explorer data: lichess.org database, Dec 2017, CC0".

## The master games of Structure of the week (`data/struct-sicilian.json`, `data/struct-iqp.json`, `data/struct-caro.json`, `data/struct-chain.json`, `data/struct-sicblack.json`, `data/struct-carlsbad.json`)

- Source: the Lichess broadcast database, <https://database.lichess.org/#broadcasts>: games relayed from over-the-board events (moves, players, event, result).
- Licence: **CC BY-SA 4.0** (<https://creativecommons.org/licenses/by-sa/4.0/>), as the site states for the broadcast exports. Each data file keeps each game's players, event and a link to it.
- Where it is used: days 2, 3, 5, 6 and 7 of `#structure` (`js/structui.js`), one position on day 1 of the isolated pawn, six on day 1 of the Caro-Kann pawns, three on day 1 of the pawn chain, days 1 and 4 of the Dragon and Najdorf pawns, and days 1 and 4 of the Carlsbad pawns. The plan sentences on those positions are our own; anyone who reuses a file must keep the credit and the same licence.
- Credit in the app: the Structure of the week page and each master game.

## The annotated master games (`data/models.json`)

- The games added for the openings (from the thirteenth on) each keep their event and a `url` to the source of the moves.
- All but one are from the Lichess broadcast database, <https://database.lichess.org/#broadcasts>, **CC BY-SA 4.0** (<https://creativecommons.org/licenses/by-sa/4.0/>); anyone who reuses them must keep the credit and the same licence. Their move lists were checked against a second copy (the Lichess masters database, or The Week in Chess).
- One game (Montreal 1998) is from the Lichess masters database (<https://lichess.org/api#tag/Opening-Explorer>); only its moves, players and event are used, and no second copy was found.
- The notes and questions are our own.
- Credit in the app: the end screen of each game. A broadcast game (a `lichess.org/broadcast/` link) shows what CC BY-SA 4.0 section 3(a) asks for, as far as
  Lichess supplies it: the source, a link to the game, the licence with its link, and what we changed ("notes and questions added"); the players, event and
  year stand with it (`broadcastCredit` in `js/app.js`).
- The first twelve games link either a player page on <https://www.pgnmentor.com/> (ten games) or the Lichess masters database (two). We found no licence
  stated for either, so the app names none; only the moves, players and event are used.
- Links, checked 2026-12-26 with scripted requests: the pgnmentor and masters links answered. lichess.org refused the request (403, a browser check), so the
  broadcast links have not been opened by us since; open one by hand before relying on them.

## The board reader of "From a photo" (`models/photo/`)

- A small network trained by us (`tools/photo-train/`). No picture it learned from is shipped.
- Learned from pictures of: our own sets and boards, the cburnett shapes (above), and from lichess-org/lila's `public/piece`:
  merida (GPLv2+), celtic and fantasy (MIT), firi, totoy, papercut and kiwen-suwi (CC BY 4.0). The full table, with the sets used only
  for testing, is in `tools/photo-train/README.md`.
