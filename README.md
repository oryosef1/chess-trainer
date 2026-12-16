# Chess trainer

A personal chess-training web app: game review with Stockfish 19, puzzles, calculation, endgames, step-by-step lessons and opening trees.

Progress is saved per Google account in Firebase. Sign-in is limited to approved accounts.

## Opening trees

Five trees, each a list of pieces (`id, name, requires, moves, from, why, quiz, plan`, optional `group` and `trap`; the header of `js/caro.js` explains the shape):
White with 1.e4 (`js/white.js`), the Caro-Kann (`js/caro.js`) and the Accelerated Dragon (`js/dragon.js`) against 1.e4,
the Slav tree (`js/dtree.js`) and the Grünfeld (`js/grunfeld.js`, built from Bini's tree in `js/rep_bini.js`) against 1.d4 and the rest.
`TREES` in `js/app.js` lists them; a game goes to the tree of its first moves (Black's reply decides between two trees for the same move).
Progress is kept per piece id, so a changed line gets a new id.

## Move cards

Opening moves are remembered one position at a time (spec: `docs/specs/2026-12-16-move-cards.md`). `js/cards.js` is pure (no DOM, no store) and holds the card ids, the registry of each tree, FSRS-4.5, the due rule, the run builder, the daily budget, "ensure cards" (moves old line progress over) and the game grader; `js/app.js` wires it to the tree page, review runs (`reviewMoves`, `pieceRun`), learning (`piece`), Today, sparring and games. A piece is still "learned" when its `k-<id>` marker exists; the schedule is in the cards, saved one document per tree in the `cards` collection (`store.putCards`, also in the backup). Hebrew for the new screens: `js/i18n-he-cards.js`. On `?dev` on localhost, `window.__ct` gives the e2e tests the state and card functions.

## Checking lines

Needs Stockfish (`brew install stockfish`) and python-chess (`python3 -m venv ~/chess-trainer-tools/.venv && ~/chess-trainer-tools/.venv/bin/pip install chess`).

    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/caro.js PIECES b          # shape, legal moves, quiz answers
    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/dragon.js DRPIECES b --sf # plus Stockfish on every taught move, wrong option and line end
    node tools/he_missing.mjs js/dragon.js DRPIECES                                     # English with no Hebrew yet (keys as js/i18n.js looks them up)

Hebrew for a tree lives in `js/i18n-he-<tree>.js`, wired in `js/i18n-he.js`. New files also go in the `SHELL` list of `sw.js` (and bump `V`).

## Tests

    npm install                                  # playwright 1.64.1 (Chromium comes from ~/Library/Caches/ms-playwright, or: npx playwright install chromium)
    npm test                                     # unit tests (node --test tests/*.test.mjs): the five opening trees, legality, Hebrew coverage
    npm run e2e                                  # Playwright: smoke (every route, phone and computer, English and Hebrew, about 2 minutes) and e2e/cards.mjs (move cards; CT_CARDS=7,8,9,11 picks tests)
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json npm run e2e    # the same again after loading a backup

`e2e/` serves the repo on a free localhost port and opens `?dev` (memory mode, no sign-in; Firebase still loads from gstatic, so it needs network).
On `?dev` the "Bring over your progress" card (Today) and the backup input (Settings) load a backup into memory (`loadBackupMemory` in `js/app.js`, `importBackupMemory` in `js/store.js`); in `db` mode they work as before. Screenshots go to `e2e/shots/` (ignored). Helpers (`launch`, `openApp`, `loadBackup`, `errors`, `noHorizontalScroll`, `shot`, `hebrewSweep`) are in `e2e/helpers.mjs`.
