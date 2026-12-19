# The opening explorer ("what people play here")

Or, 2026-12-19: a lichess-style explorer. He is about 1500; the panel tells him what players of his level actually play from a position, and how those games went.
Static files only (GitHub Pages, no server). Find code by name, not line number.

## Data

- One month of the lichess.org open database (CC0): **December 2017**, standard rated games (no 2018-2019 month is under the 5 GB Or approved: the smallest, February 2018, is 5.28 GB; December 2017
  is 4.95 GB and 16,232,215 games). File checked against the site's `sha256sums.txt`.
- Kept: rated Blitz, Rapid, Classical; both players 1000-2300; a result; 4 plies or more; the first 24 plies. Counted per position (`posKey` of js/cards.js: placement, side to move,
  castling) and per move: white wins, draws, black wins, in three bands by the mean of the two ratings (1000-1400, 1400-1800, 1800-2300; "all" is their sum) and the mean rating of the move's games.
- Pruned to fit the size aim (20-40 MB): positions under N games, moves under 3 games unless the position has 3 moves or fewer. The thresholds used are in `data/explorer/manifest.json`.
- Built by `tools/explorer/` (README there): a streaming two-pass count (a hash table of positions seen often enough, then the aggregate of those), checked against an independent
  replay with lib/chess.js (`recount.mjs`).
- 1024 shards `data/explorer/s<hex>.json`, a position in shard `cyrb53(key) mod 1024`, under id `cyrb53(key)` in base 36. Format in the header of js/explorer.js.

## App

- `js/explorer.js`: `lookup(fen, { band })` -> `{ n, moves: [{ san, n, share, w, d, l, wn, dn, ln, avg }], all }`, one lazy fetch per shard, cached; `decode`, `bandFor`, `explorerPanel(el, opts)`.
- The service worker keeps shards cache-first in their own cache `explorer-ct` (not SHELL, kept across versions): a position seen once works offline.
- The panel (`#expl`) is on the analysis board (below the engine lines), in the game review's step-through (`#rv-exp`, not while a Retry or Fix asks for his move: the popular move would be a hint)
  and on the opening line screen (his tree's move is marked, with how popular it is). A tap on a move plays it on the analysis board; in the review it opens as a line; on the line screen it
  opens the analysis board with it.
- Nothing is fetched until the panel is on screen (IntersectionObserver); the module itself is imported only then, so the first load is unchanged.
- The band chips default to the band around his rating (`myLevel()`), all ratings when it is unknown; his pick is kept until the app reloads. Past the data: "Not enough games here"
  (under 30 games in the position). English and Hebrew; SAN in `<bdi dir="ltr">`.

## Acceptance

Unit `tests/explorer.test.mjs` (key, shard, decoder, bands, known positions against the build's raw aggregate, 1.e4 c5 -> Nf3). E2E `e2e/explorer.mjs` (phone and 3440, English and Hebrew: panel after
1.e4, tap plays, band switch, past the data, offline after the first fetch, no request at app start, the line screen). Shots `explorer-{phone,3440}-{en,he}`.
