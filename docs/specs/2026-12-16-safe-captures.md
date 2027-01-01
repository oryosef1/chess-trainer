# Safe captures and counting trades (Part 3, module 2)

Approved 2026-12-16. Starts after module 1 (docs/specs/2026-12-16-calculation.md) has merged: it reuses `js/srs.js`,
`js/courses.js`, `js/plan.js` and the shape of the `bc` drill. Evidence: his 229 games lose 45.5 of 118 points to loose
pieces and miscounted trades (92 blunders), 60 of them trades. The old lesson `safetake` teaches "more attackers
usually works"; 56 of its 338 items (17%) show counts that contradict the verdict, e.g.
`6k1/pp6/1b6/2B2rpp/3P4/2P5/PP3PPP/R5K1 b` ...Rxc5 shows "you attack 2, he defends 1": Rxc5 dxc5 Bxc5 is -1, while Bxc5
dxc5 Rxc5 is +1 (to be confirmed by the fixture script). Its pool is 294 unsafe against 44 safe.
Found in `classifyGame`: `pvLoss` starts from the position after his move, so his own capture plus the retake looks
like a lost piece. On the first seed plus backup (234 games) 66 events are `hung`; 27 remain after the fix below.

## What he learns, in order

1. **Count the swap.** List the captures on one square in order, with the value taken each time. Start with your
   cheapest attacker, answer with your cheapest. At every step either side may stop. The result is the best total each
   side can force, not a count of attackers.
2. **X-rays and batteries.** A rook or queen behind another piece on the line joins when the front piece has taken.
3. **A pinned defender does not defend.** Pinned to the king, it cannot take unless it takes along the pin line. Pinned
   to a bigger piece, it can take but loses more than it wins.
4. **Removing the defender.** Take, drive off or block the guard first; taking the guard is itself a swap to count.
5. **An even trade is not free.** Material 0, but if you were better, ask what the trade gives him. Trade when it keeps the edge.

## Pieces

- **`js/see.js`** (new, pure, chess.js only). `swapOf(fen, uci)` plays the exchange on the target square with legal
  moves. At every step it lists the legal captures of the side to move on that square (so pins are checked per step: a
  piece pinned to its king may take along the pin line, nothing else; x-rays appear because the board changed), plays the
  cheapest (king last, by an explicit order: `VAL.k` is 0), and repeats. Then it settles backwards with the right to stop,
  `v[k] = max(0, taken[k] - v[k+1])`. Returns `{ seq: [{ side, piece, from, to, takes, san, check }], net, stopAt, naive,
  bestStart: { uci, net }, flags: { xray, pin, check } }`. `naive` = the value of the piece taken. `bestStart` = the max
  `net` over all legal first captures on the square. `flags.xray`: a later capture comes from a piece that did not attack
  the square at the start; `flags.pin`: a piece that attacks the square (pseudo-legally) is absent from the legal list at
  some step; `flags.check`: a capture in the sequence gives check (SEE ignores it, the engine cross-check judges it).
  Skipped (no item): promotion, en passant, a first capture that gives check (53 of the old 338).
- **`seeGain(fen, sq)`** (core.js:150, called with the attacker NOT on move; callers core.js:259, bc.js:44, explain.js:234
  and 265) keeps its signature and becomes a wrapper: flip the turn with `nullMoveFen`; take the max `net` over all
  starting captures, floored at 0 (the old one can stop at the root); if `nullMoveFen` is null (in check) or the case is
  skipped, fall back to the old count, kept as `seeGainPseudo`. The module 1 tests run before and after; a changed
  expectation is reported to the lead, not edited.
- **`pvNet(fen, pv, me, plies)`** in core.js: material for `me` after the window minus before, signed and unclamped
  (`pvLoss` clamps at 0, core.js:68). Window **7 plies** from before his move, `[uci, ...pv]`: it ends after his own move,
  the same parity as the old 6-ply window.
- **Classification fixed** (`classifyGame`, `CLSV` 1 to 2, `KINDS` gets two kinds). Inside the existing branch
  `mateAgainst || lossInfo.loss >= 2`, before the `seeGain` test, and not when `mateAgainst`: if his move is a capture
  and the stored reply "retakes" (`pv[0]` lands on the square his move went to), let `n = pvNet(fens[i], [uci, ...pv], me, 7)`.
  `n <= -1`: kind **`miscount`**, "Miscounted capture". `n === 0`: kind **`trade`**, "Even trade, edge gone" (the drop is
  8 or more, since every event is). `n >= 1` (he came out ahead): today's logic. Everything else is unchanged, so `hung`
  means a loose piece that is not his own capture. Measured by `tools/` script on the 234 games of seed plus backup: `sev`,
  `ply`, `drop` identical for every event; `hung` 66 to 27 (blunders 39 to 19), `miscount` 20 (16 blunders), `trade` 22
  (7); the second seed (237 games): `hung` 67 to 24, `miscount` 19, `trade` 28. `counted` does not change (`deep` is untouched).
  **Seeds never re-classified**: `loadSeed` (app.js:158) calls `addGame(g, g.cls)` and both seed files carry the old `cls`
  with no `clsv`. So (a) `tools/reclassify_seeds.mjs` rewrites `data/games-seed.json` and `data/games-seed-bi-p.json`
  with the new `cls` and `clsv: 2`, and (b) `loadSeed` uses `addGame(g, g.clsv === CLSV ? g.cls : undefined)` so a stale
  seed heals itself. The first load after the bump re-classifies and rewrites every stored game once (app.js:256).
- **Retiring drill A items.** `BC_KINDS` does not take the new kinds, so drill A's blunder pool shrinks (measured: the owner 129
  to 106, seed alone 125 to 103; the second profile 121 to 94; `tests/bc.test.mjs` `>= 20` still holds). No progress is copied: once,
  `swapMig` marks each `bc` deck item whose event is now `miscount` or `trade` with `retired: true`, and `bcDueCount`,
  `bcNewCount` (it subtracts seen items), `bcDue` and the warm-up's count of 10 `bc` items skip retired ones. Swap items
  start fresh.
- **Lesson "Count the swap"** (id `swap`, track "Calculation", `kind: 'course'`, `build: true`, `swapCourse(L)` in app.js
  like `bcCourse`, steps show, find, pick, sum). One block per idea: a `show` step with the swap as **plain numbered
  lines** ("1. Rxc5 takes a bishop: +3", "2. dxc5 takes your rook: -2"; `vCourse` escapes its text, so no chips), the board
  stepped with `boardDemo` as it is (`notes[]`, its own arrow colours by mover), then a `find` or `pick`. Idea 1 has three
  examples, the others two; they come from his games where his games have an item with that flag, otherwise from
  `data/swaps.json`: 1. the longest `miscount` swaps (one start-with-the-cheapest case); 2. `flags.xray`; 3. `flags.pin`;
  4. his "removing the defender" events and puzzles with theme `capturingDefender` (rating 1000-1500); 5. `trade` items with
  the largest drop ("material 0, chances 78% to 61%"). Ends with "Practise: Count the swap".
  **Old lesson**: `safetake` leaves `LESSONS`; `#lesson-safetake` redirects to `#lesson-swap`; `vCaptureLesson` goes;
  `data/lessons2.json` keeps `capture` for the tool. His `l-safetake` deck item is not deleted (his data) but is no longer
  in `LESSONS`, so it never comes due. The new lesson is new for him either way.
- **Drill C, "Count the swap"** (deck kind `swap`; ladder from `js/srs.js`; `S.meta.swapDrill = { rating, games, right }`
  from 1400, `drillRate`). Item: the position before one of his captures, his move as an arrow, "You want to play Rxc5.
  Count the swap." He taps his **net result in points** (pawn 1, minor 3, rook 5, queen 9) from five chips that always
  include the right one, `naive`, 0, the result after one retake and a neighbour. Why numbers, not safe/unsafe: yes/no is
  a coin flip and does not train the count; the chips are the wrong answers he actually gives. If `net >= 0` and the item
  has `keep` (the engine's best was another move by 8 points or more), or it is one of a deterministic sample (hash of the id) of
  about 1 in 4 of the other `net >= 0` game items (so that the question's presence gives nothing away), a second tap: "Take it or keep the pieces?",
  answered by the engine, with the cost in words: "Material is even, but your chances fall from 78% to 61%." Both taps
  must be right. Drill C has its own ask and its own play-out (`bcAsk` is hard-wired to drill A's board and texts): that
  is real work, not a parameter.
  - *Pool, ids `swap-<gameId>-<ply>`.* **Trouble**: his `miscount` and `trade` events, plus `tactic` events that are
    captures with a swap of 3 or more captures. **Fine** (first source: his games): captures that kept his win chance
    within 5 points (`goodMoves` rule) on a square the opponent can retake, not in the first 8 plies. Mixed 1:1; fewer than
    20 of one kind: what exists. Measured on the owner (seed plus backup): 42 `miscount` and `trade` events, 22 `tactic` events that
    are captures (overlap not yet removed), 493 fine candidates of 1584 own captures. **Static fill**: `data/swaps.json` from
    `tools/make_swaps.py`: the old 338 items minus the 53 that start with a check, kept where SEE and Stockfish depth 20
    agree (count measured by the tool, bar 150), as a fallback for a pool under 20 and for the lesson. Items with one
    capture and no retake are allowed, marked `free`, at most 25% of any session and of the static pool. Static ids
    `swap-p<n>` store `fen` and `uci`.
    Since 2027-01-01 every row also passes `tools/swap_check.mjs` (the whole board, not the square alone: no forced mate, the
    material of the engine's line equals the count, every counted recapture is playable, the verdict agrees with the engine); `tools/swap_filter.mjs` drops the rest
    and adds Lichess puzzle positions that pass.
  - *Verified answer.* `net` and `seq` come from `swapOf`. Game items: the stored line after his capture must agree on
    material, `|lineNet - net| <= 1`, where `lineNet` is the material for him over the leading run of captures on the target square in
    `[uci, ...pv]` (the 7-ply `pvNet` window also counts material the engine wins elsewhere later: on 460 candidates the material check
    alone agrees 78.0% with `pvNet` and 90.7% with `lineNet`, and the overall agreement is 86.7%; `classifyGame` keeps `pvNet`) (if the stored reply is not the retake, this is the only
    check), and, when it is the retake, on win chance with gap = best line before minus line after:
    `net <= -2` needs gap 10 or more; `net === -1` needs 6 or more (a pawn is about 9 points at equality); `net >= 0`
    needs 5 or less, or, for a `trade` item, 8 or more. A gap between 5 and 6 is a grey zone: the item is dropped and not
    counted as a failure. `tools/swap_agree.mjs` prints agreement = agreeing items / candidates after the skips; below 85% the
    module is not done. No engine runs in a session.
  - *Wrong answer.* The swap is played on the board with `boardDemo` (`seq` as the line, one `notes[]` sentence a step: "2.
    dxc5 takes your rook: -2, total -2"), then where each side stops and why, the better start if `bestStart` differs
    ("Bxc5 first wins a pawn: the cheaper piece goes first"), and one sentence per flag ("The rook behind the queen joins",
    "His knight is pinned and cannot take"). The item returns at the end of the session in **play-out mode**: the board
    before the capture, he plays any capture on the square, the app answers with its cheapest legal capture or stops when
    stopping is better for it; he can Stop. It ends "You end a knight down; the best was +1", right when his total equals
    the best total over his starts. Play-out is a replay and does not move the rating (module 1 rule A4).
  - *Rating.* `swapRating` = 1300 + 100 per capture beyond 2 (up to 4) + 150 if `flags.xray` or `flags.pin` + 150 if
    `naive > 0 && net < 0`, capped at 1900. Saying the capture wins when it loses costs K x 1.5. Shown in Calculation.

## Where it lives in the day

- Block **Calculation**: `KIND_BLOCK.swap = 'calc'`, `START_PACE.swap = 60`, `IDLE.swap = 120`. Queue in `vToday` after
  `bcnew`: `swaplesson` (kind `calc`, n = 1 until `l-swap` exists), `swap` (due), `swapnew` (**6 new items a day**, only
  after the lesson; daily flag `daily().swapNew`; pool size cached in `S.meta.swapPoolN`). Rows: "Lesson: Count the
  swap", "Count the swap: 6 due", "Count the swap: 6 new".
- Cost, from pace (swap 60 s, bc 45 s) on the ladder 1, 3, 7, 14, 30, 60 days: reviews per day are 1.6 times the new items
  while the pool lasts, so about 6 new + 9 due = 15 minutes a day at the peak (weeks 2 and 3, when the owner's pool of about 80
  items is introduced), 5 to 8 minutes after, under 3 by day 100. Drill A's 10 new a day is 7.5 minutes beside it, so the
  block asks for 25 to 30 minutes plus due `calc` puzzles; its cap is 60. At 5 hours the open `calcnew` queue (spare time)
  shrinks first; at 2 to 3 hours `plan()` funds blocks in order, so the late blocks (play, endgames, lesson) lose minutes
  and the rows show "planned of due". The 30-minute day hides the rows (only must-dos and opening cards stay).
- **Wiring in app.js.** `vLesson` paceStart (4506) tests only `bcheck`: add `swap` (kind `calc`) and the `build` branch
  to `swapCourse`; `bcPlanned` (~651) also counts `swaplesson`, `swap`, `swapnew` (due `calc` puzzles go first only
  when they come before); `startAct` gets `swap` to `go('swapdrill-due')` and `swapnew` to `go('swapdrill-new')`;
  `lessonNext` (4493) and `lessonDue` skip a lesson flagged `calc: true` that is not yet done (offered in Calculation,
  not twice); `pruneDeck` (app.js:270) adds `swap`; an `itemAt`-style rebuild (`swapItemAt`) skips games that have
  vanished; `window.__ct` gets `swapPoolNow`, `swapPick`; Calculation page row beside "Is it safe?" with the drill rating.
- **Weak spot** (existing machinery: `weakSpots` over `FOCUS_GAMES = 40`, score 3 or more, `focusSpots` top 3 picked on
  Monday, app.js:2571-2630). One spot, key `miscount`, scored from `miscount` and `trade` events together, **any `sev`**
  (the spot reads blunders only today, so this entry counts from `S.cls[g.id].events` itself):
  `add('miscount', n, 'You miscount trades', `${n} times in your last ${games} games a capture or a trade cost you material or your edge.`,
  { label: 'Count the swap: your own trades', target: 5, unit: 'positions from your games', start: () => go('swapdrill-fz') })`;
  `avail.miscount` = trouble items not yet answered right today; `MUST_AT.miscount = ['calc', 'swap', 1]`; the drill in mode
  `fz` takes trouble items first and calls `fzAdd('miscount')` on each answer (as app.js:2666 does). Its Hebrew goes in
  `js/i18n-he-swap.js`, not `i18n-he-plan.js`.

## Transfer: the game review

- For each event with kind `miscount` or `trade` (and `tactic` captures with a swap), `explain` (explain.js:150 gets its own
  branch for the new kinds; the `hung`/`ignored` branch stays for loose pieces) adds the swap: "The swap: Rxc5 dxc5 Bxc5.
  You give a rook (5) and take a bishop and a pawn (4): you end a point down. Bxc5 first would have won a pawn."
  (`swapSentences(fen, uci)` from `swapOf`, a fixed set of sentences), and "Count the swap finds it." with a practise button.
- `miscount` headline: "Miscounted capture: Rxc5 loses a pawn." `trade`: "Even trade that gave up your edge", the swap
  line (net 0), then "Your chances went from 78% to 61%: with an edge, trade only if it keeps it." Neither says "Hung a piece".
- `VILLAINS` (app.js:50) and `VILLAIN_THEMES` (js/puzzles.js:16) get both kinds (`miscount`: `capturingDefender`,
  `xRayAttack`, `pin`, `hangingPiece`; `trade`: `advantage`, `capturingDefender`); `MUST_AT`; the Me page counts them
  apart from `hung`. `tools/explain_cover.mjs` `KINDS` (line 12) gains both kinds, so `tests/explain-he.test.mjs` covers
  the new sentences.

## Hebrew, shell and layout

Strings in `js/swaptext.js` (finite sentences with `allSamples()`, like `js/bctext.js`), Hebrew in new `js/i18n-he-swap.js`
(`HE_SWAP`, wired in `js/i18n-he.js`, keys through `mask()`; no live translation). `sw.js`: add `./js/see.js`,
`./js/swaptext.js`, `./js/i18n-he-swap.js`, `./data/swaps.json` to `SHELL` and bump `V` (now `ct-v32`). `e2e/run.mjs` gets
`swap` in its list. Phone 390x844 and computer 1280x900, no horizontal scroll, no console errors.

## Acceptance tests

Unit (`npm test`):
1. `swapOf` on 40 FENs equals `tests/fixtures/see.json` from `tools/make_see_fixture.py` (venv `~/chess-trainer-tools/.venv`;
   an independent SEE in python-chess with `attackers_mask`, piece removal and `is_legal`; Stockfish depth 18, class
   loses/even/fine by win-chance gap, same thresholds as above; the script refuses a row where they differ). The 40: 10 plain,
   8 x-ray, 8 pin (absolute, relative, taking along the pin line), 6 stop-early, 4 king captures, 4 of the 56 contradicting
   items (Rxc5 included). `net`, `seq`, `flags`, `bestStart` match.
2. `seeGain` wrapper: module 1 tests unchanged or reported; on the 40 FENs it is at least 0 and equals the max start.
3. `classifyGame` fixtures: Qxd5 Qxd5 is `trade`; a capture that loses a piece is `miscount`; a move that leaves a piece
   attacked is `hung`. On seed plus backup (backup part only with `CT_BACKUP`): `sev`, `ply`, `drop` equal the old output
   for every event; `hung` is 30 or less, `miscount` 15 or more, `trade` 15 or more. Both seed files carry `clsv: 2`.
4. Drill builder on a fixture game (as `tests/bc.test.mjs`): answers equal `net`; chips unique and contain right, naive, 0;
   `keep`; skipped cases; a missing line or game gives no item; retired `bc` items are not counted.
5. Real data (`CT_BACKUP`): 30 or more trouble and 100 or more fine items from his games; agreement 85% or more of
   candidates after skips; `data/swaps.json` 150 or more items, every `uci` legal, `free` at most 25%; `tests/bc.test.mjs`
   `>= 20` blunder items holds.
6. `tests/swap-he.test.mjs`: every sentence has Hebrew; `tests/explain-he.test.mjs` still green with the new kinds.
E2E (`npm run e2e`, `e2e/swap.mjs`, the private backup):
7. The lesson end to end. Drill C: right (count, then take or keep on a `trade` item); wrong (the swap steps through, the item
   returns in play-out mode; play-out right and wrong); a `pin` and an `xray` item show their sentence; a `retired` `bc` item
   does not appear in drill A.
8. A game review with a `miscount` shows the swap line and no "Hung a piece"; Today shows the three rows; the weak spot
   shows when 3 or more events exist.
9. Phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English in the Hebrew sweep.
10. Screenshots `swap-lesson`, `swap-ask`, `swap-wrong`, `swap-playout`, `swap-review`, `swap-today` (each `-phone`, `-computer`),
    judged by the lead before merge.
