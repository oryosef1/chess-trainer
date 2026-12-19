# The opening explorer's data build

Builds `data/explorer/` (the shards and `manifest.json` that `js/explorer.js` reads) from one month of the lichess.org open database
(<https://database.lichess.org/>, CC0). The file is untrusted data: it is streamed through `zstd -dc` and parsed as text, never run, never unpacked on disk.
Keep it outside every repo (`~/ct-explorer-data/`); every script takes its paths as arguments.

    F=~/ct-explorer-data/lichess_db_standard_rated_2017-12.pgn.zst; W=~/ct-explorer-data/work
    shasum -a 256 $F        # against https://database.lichess.org/standard/sha256sums.txt
    nice -n 19 node --max-old-space-size=8192 tools/explorer/build.mjs count $F $W    # pass 1: how often each position comes up (a hash table of counts)
    nice -n 19 node --max-old-space-size=8192 tools/explorer/build.mjs agg   $F $W    # pass 2: each move's results by rating band, for the positions seen >= 28 times
    node tools/explorer/build.mjs shard $W data/explorer --minpos N --minmove 3 --shards 1024 [--minshare P]   # pass 3: prune, SAN, shards

- Kept: rated Blitz, Rapid and Classical games (bullet and daily are out), both players 1000-2300, a result, at least 4 plies; the first 24 plies of each.
- Position key = `posKey` of js/cards.js (placement, side to move, castling). Bands by the two players' mean rating: 1000-1400, 1400-1800, 1800-2300; "all" is their sum.
- `board.mjs` is a small SAN board (no chess library: 100x faster); `verify-board.mjs` plays real games with it and with lib/chess.js and compares every position;
  `recount.mjs` replays the first N kept games with lib/chess.js and compares the counts of a dozen positions with the build's (`build.mjs agg --limit N`).
- At most 3 worker threads plus the reader; the two passes of the full month take minutes. `known.mjs` writes `tests/fixtures/explorer-known.json` from the pass-2 aggregate.
- Shard format and the lookup: the header of `js/explorer.js`; the thresholds that were used are in `data/explorer/manifest.json`.
