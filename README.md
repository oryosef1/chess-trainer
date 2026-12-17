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

## The day plan

Today is built from seven blocks (Openings, Calculation, Tactics, Your games, Lesson, Endgames, Play) that get minutes for the hours he picks (spec: `docs/specs/2026-12-16-day-plan.md`). `js/plan.js` is pure: `plan({ hours, queues, pace, mustDos, done })`, `ewma`, the active-time timer. `js/app.js` builds the queues in `vToday`, and every session calls `paceStart(kind, items)` / `paceStop(items)` (`resultScreen` and a route change stop it). Saved in `S.meta.dayHours`, `S.meta.pace` and `daily().blockSecs` / `blockItems`; all default safely when absent. Calculation drill A plugs in at `bcDueCount` in `vToday`. Hebrew: `js/i18n-he-plan.js`.

## Looks

Four looks (Club Night, Arcade, Study, Classic), each light and dark, picked in Settings (`docs/specs/2026-12-17-looks.md`). A look is `css/look-<id>.css`:
tokens under `[data-look=<id>]` (Classic's also under `:where(:root)`, the fallback); `css/base.css` uses only those tokens. `js/looks.js` holds the names, boot
colours, font links and the prefs migration; the head script in `index.html` sets `data-look`/`data-theme` before first paint. `CT_LOOK=<id>` runs any e2e file under a look.

## Tests

    npm install                                  # playwright 1.64.1 (Chromium comes from ~/Library/Caches/ms-playwright, or: npx playwright install chromium)
    npm test                                     # unit tests (node --test tests/*.test.mjs): the five opening trees, legality, Hebrew coverage
    npm run e2e                                  # Playwright: smoke (every route, phone and computer, English and Hebrew, about 2 minutes), e2e/fixa.mjs (practice queues), e2e/cards.mjs (move cards; CT_CARDS=7,8,9,11 picks tests) e2e/fixb.mjs (lessons, endgames, the Hebrew sweep) and e2e/plan.mjs (the day plan; `CT_E2E=plan,smoke` runs just those files, `CT_ONLY=phone-he` picks devices)
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json npm run e2e    # the same again after loading a backup

`e2e/` serves the repo on a free localhost port and opens `?dev` (memory mode, no sign-in; Firebase still loads from gstatic, so it needs network).
On `?dev` the "Bring over your progress" card (Today) and the backup input (Settings) load a backup into memory (`loadBackupMemory` in `js/app.js`, `importBackupMemory` in `js/store.js`); in `db` mode they work as before. Screenshots go to `e2e/shots/` (ignored). Helpers (`launch`, `openApp`, `loadBackup`, `errors`, `noHorizontalScroll`, `shot`, `hebrewSweep`) are in `e2e/helpers.mjs`.

Games that arrive by themselves (`js/sync.js`, `fetchNew`/`pumpQueue` in `js/app.js`): in memory mode (`?dev`) the fetch only runs with `?dev&sync` and after a backup is loaded; chess.com is mocked in the browser tests by request interception (`e2e/sync.mjs`). `engine.search(fen, { bg: true })` is a background search: screens are served first, `engine.hold()`/`release()` keep background work out while a coach game or a timed drill is open.

Calculation and blunder checks (Part 3, module 1, `docs/specs/2026-12-16-calculation.md`):

    node --test tests/forcing.test.mjs tests/bc.test.mjs tests/calc-he.test.mjs         # forcingMoves vs python-chess, the drill A builder (CT_BACKUP adds the real-data count), Hebrew for every sentence
    ~/chess-trainer-tools/.venv/bin/python tools/make_forcing_fixture.py                # rebuilds tests/fixtures/forcing.json
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/calc.mjs        # lesson, drill A (right, wrong, safe on a blunder), drill B, checklist, warm-up, review line; CT_ONLY=phone-en,computer-he picks variants; CT_E2E=calc,smoke does the same for `npm run e2e`

`js/forcing.js` (checks and captures), `js/bc.js` (drill A items, pure), `js/bctext.js` (every sentence, one finite sentence each; Hebrew in `js/i18n-he-calc.js`). Drill A items are deck kind `bc` (`bc-<gameId>-<ply>`); the drill rating is `S.meta.calcDrill`. `__ct.bcCounts()` returns `{ due, blunders, safeCandidates, pool }` (the safe count is an upper bound until each candidate is tested).

His threats (Part 3, module 4, `docs/specs/2026-12-18-his-threats.md`): "what does his last move want?", put as a move.

    node --test tests/threat.test.mjs tests/thr-he.test.mjs                  # threatOf on hand-checked positions, CLSV 5 (thr, prep), spotKey, ownerOf, the items, Or's seed counts, the day cap, Hebrew
    ~/chess-trainer-tools/.venv/bin/python tools/make_threat_fixture.py       # rebuilds tests/fixtures/threats.json (Stockfish 19, depth 20; names of positions search only those)
    node tools/threat_plies.mjs nm > nm.json                                   # the seeds' moments to search (threatPlies); then the shards, the merge, the real positions:
    ~/chess-trainer-tools/.venv/bin/python tools/threat_verify.py nm.json --shard 0 --of 4   # 1M nodes, MultiPV 3, resumable; --merge folds the shards into ~/chess-trainer-tools/thr-cache.json
    node tools/threat_plies.mjs r ~/chess-trainer-tools/thr-cache.json > r.json   # the real positions step 2 may need, searched the same way
    node tools/reclassify_seeds.mjs --thr ~/chess-trainer-tools/thr-cache.json    # writes g.thr into both seed files and classifies them (clsv 5)
    CT_BACKUP=~/Downloads/chess-trainer-backup-<date>.json node tools/threat_measure.mjs --merge <date>   # the Measure: missed and created shares by week

`threatOf`/`quietOf`/`spotKey` live in `js/core.js` (a threat is the top line of the null-move search, with four rules); `js/threat.js` is pure: the
searched plies, the one owner of a moment (`ownerOf`: drill D, His threats for a missed threat, drill A, Missed positions, His threats), the items, the
coach's facts, the day cap (`thrQueue`) and the move of the old "Find his reply" items (`refMoves`, once, `S.meta.refMig`, only after drill D's file is loaded; what moved, stayed or
was dropped with a deleted game is in `S.meta.refMigLog`). A game's searches are
`g.thr = { v, k, p: { ply: { nm, r } }, done }`: the seeds carry them; other games get them from background searches (`thrCatchUp`, after the first
screen; on `?dev` only with `?thr` or from the e2e). Deck kind `thr` (`thr-<gameId>-<ply>`), drill rating `S.meta.thrDrill`, habit log `S.meta.thrLog`.
Two regimes in the stats: a missed threat counts under "ignored" (`spotKey`) only where `g.thr` has searched that moment; games without a
threat search count by their old kind, so the weak spots, the villains and the roast's fix shift as the catch-up pass fills games (each pass bumps
`S.thrVer`; those screens read `S.cls` afresh). A stored game whose classification is older than `CLSV` (and a stored copy that took the seed's
searches) is classified again one game per idle slice after the first screen (`clsLater`); until then it shows what it had, and is stored as stale.
Sentences in `js/thrtext.js`, Hebrew in `js/i18n-he-thr.js`. E2E: `CT_E2E=threats npm run e2e` (with `CT_BACKUP`; the engine is stubbed through
`window.__ct.thrEngine`).

Lessons and Hebrew (fixes lane B):

    ~/chess-trainer-tools/.venv/bin/python tools/check_endgames.py --tb     # Stockfish depth 30 (and the Lichess tablebase): for each replaced endgame position the taught move holds/wins and every other legal move does not
    CT_GAMES=40 CT_STEP=3 node tools/explain_cover.mjs                      # every sentence js/explain.js makes on real games (and CT_BACKUP games) that has no Hebrew yet

`e2e/fixb.mjs` checks the shuffled course answers, the lesson headers ("From a master game: ..."), the new endgame positions, `<html dir="rtl">` and the Hebrew sweep (`hebrewSweep`: lessons, endgames, review and game review, English left over except player and opening names). Hebrew for what the engine says is generated in `js/i18n-he-explain.js` (one key per way the sentence can be put together); the rest of lane B is in `js/i18n-he-fixb.js`.

