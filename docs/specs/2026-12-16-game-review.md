# Game review like chess.com, and games that arrive by themselves

Approved 2026-12-16 ("great"), revised after a review against the code (main at 8f13d6b; measured on 234 analysed games). Three
lanes: **lane 0** (shared data, lands first), then **lane R** (the review screen) and **lane S** (sync and background analysis) in
parallel. Find code by name, not line number.

## Why

Decided 2026-12-16: the review gives feedback on every move, with better analysis, without a self-review quiz first.

What the app does today:
- `vGame` opens with a **self-review step** (`selfPanel`: tap a reason on your own mistakes; the engine's key moments stay hidden until
  "Done: show the engine"). Leaving before that loses the flags.
- The key moments open `vFix`, a **quiz** ("Move 25: find better", 2 tries), one at a time; Continue goes back to the game.
- Per-move marks (`??` `?` `?!`) exist only in a separate review mode of `vAnalysis`, with no accuracy, no graph, no label for good moves,
  and coach text whose threshold (3) differs from the marks (4). That screen never marks the game reviewed.
- Games come in only when he opens Import and presses the button, and the analysis needs "keep this screen open".

## Lane 0: labels, accuracy, counts (new `js/review.js`, pure; lands first)

### Labels for every move, both sides

`labelGame(g, { book })` returns one label per ply from the stored `g.ev` (`ev[i]` = the position before ply i; `ev[i].l[0]` its top
line; the owner's positions have 3 lines, his 1):
- **Loss** `L` = `winFor(ev[i].l[0], mover) - winFor(ev[i + 1].l[0], mover)`, at least 0. When `ev[i + 1]` is null (game over): the
  mover's win% after is 100 on mate, else 50 (as `classifyGame` does).
- In this order, the first that applies:
  1. **Book**: ply < 30, `L <= 5`, and the position before the move and the move are in the book (below).
  2. **Forced**: the only legal move.
  3. **Brilliant** (strict, 2026-12-18, `LABV` 3 since 2026-12-20): all of
     - the engine's move (`ev[i].b` or the first line's move) and `L < 1`;
     - the only good move: the second stored line is 10 or more worse for the mover;
     - a real sacrifice (`sacrifice()`): along the first line after the move, the opponent's first reply leaves the mover down 2 or more
       points of material, and his next move in the line does not win it back (still down 1 or more; LABV 2: 2 or more: Bxc4 dxc4 Rxf3, a
       bishop for two pawns, is a sacrifice; Rxb3 axb3 Qxa1, an exchange won back, is not). A piece offered and declined counts too (LABV 3):
       the moved piece, won by the opponent's capture for a net 2 or more up on the balance before the move (`seeGain`), that the best reply
       does not take (23...Rh2+ with mate to follow). The balance is counted against
       the position before the move, or before an exchange still going on when that was lower (the 1 or 2 positions before it). A line
       under 2 plies cannot tell: the move is Best for now, marked `retry: 'line'`, and labelled again when the repair of short lines
       brings a longer one;
     - hard to find: the quick search does not choose it (below); waived when the second line is under 25% (every other move loses);
     - a trustworthy second line (2026-12-20, Game B 39...Bxc4!!: the quick pass stored 35%, Stockfish 20 plies has -5.8 = 8%): a Brilliant whose
       stored second line is 20-60% waits for `ev.s2`, the position searched again deeply with its top 2 lines (`{ b, t, l }`: the deep best
       move, its line, the second line; js/app.js secondLine, tools/quicklib.mjs second), and is Great or Best until then (labelMove's
       `quick: 's2'`); the deep second line then replaces the stored one in the tests above (and the deep best must be his move). Under 20% it is
       trusted as it is;
     - not decided WITHOUT the move: the SECOND line is at most 85% for the mover (LABV 2 judged the best line, which is the position after
       the sacrifice itself, so every only-move sacrifice that wins or saves the game was left out: 23...Rh2+, 39...Bxc4), and the position
       after the move at least 40%. No second stored line (the opponent's moves, a short search) or one that is only a bound: no label.
  4. **Great** (the owner's moves only; his column shows "–"; relaxed 2026-12-18: the first rule was too harsh): the only good move,
     well found and not obvious: the engine's move with `L < 2`, the second line `GREAT_GAP` (20) or more worse (LABV 3: no "below 95%" test, the gap already means the second line is under 80); not a
     check; not a capture that wins material (`seeGain` on the square comes out ahead; en passant: the pawn that took cannot be won
     back); not a recapture (`recapture()`: it takes on the square just taken, where the piece that took stands, or it takes something and
     so wins back what that capture took); not a check evasion with 2 legal moves or fewer. No quick search. A Brilliant candidate that
     a glance finds is Great when it meets these. Also Great (LABV 3): an exchange sacrifice won back within 2 plies (down 2 or more after
     the reply, down under 1 after his next move: 16...Rxb3 axb3 Qxa1) that is the engine's move, with the second line 10 or more worse and
     under 85%. Measured on 471 games (per 100 games): with depth-4 "hard to find" 5.7, depth 2 7.6,
     no hard-to-find at gap 15 70.3 (many checks and winning captures), gap 10 106.4; this rule 37.2, inside the 25–50 aimed at.
  - **The quick search** ("a glance", `QUICK_DEPTH` 4): Stockfish 19 lite (the WASM build), one thread, Hash 16 MB, the hash cleared before
    every search, to depth 4. In the app it is an engine of its own (`engine.quickMove`: a small worker made when needed and ended when
    idle), so the main engine's queue and hash are never touched; in the tools the same build runs in node (`tools/quicklib.mjs`), so a
    seed's move is the app's. Its move is stored on the position as `ev[i].q`, and the stored one wins: native Stockfish or another
    build may choose differently at depth 4 (native Stockfish 19 plays c3 where the lite build plays 9.f4 in one test game). A move that
    needs it and has none is Best until it comes (`labelMove` returns `quick`). Only Brilliant uses it. It runs after a game's analysis, when a review opens (the
    screen is drawn again in place, and only when a label changed), in a background job for stored games (`quickKick`: `g.qp` marks a
    game still waiting; a failed position is skipped and tried at the next start; each game is saved with its counts as it gets a
    result), on the analysis board (kept beside the cached search) and in sparring. The tools that stamp labels fill it first:
    `tools/repair_pv.mjs --apply`, `tools/reclassify_seeds.mjs`, `tools/quick_labels.mjs --apply`.
  - Measured on the 471 seed and backup games (`tools/quick_labels.mjs`): Brilliant 71 → 2 (15.1 → 0.4 per 100 games), Great 459 → 175
    (97.5 → 37.2 per 100 games).
  5. **Miss**: a chance not taken. The opponent's previous move (ply i − 1) had `L >= 10`, this move has `L >= 10`, it leaves him less
     than 10 worse than he was before the opponent's move, and it loses no material (the first two plies of the reply's line). A move
     that drops something or throws the game away is a Mistake or Blunder, whatever came before it (`missed`, LABV 5). Every screen
     shows the game's own labels: the analysis board takes them for the moves of a game handed to it.
  6. **Best** `L < 1` or the engine's move; **Excellent** `L < 2`; **Good** `L < 5`; **Inaccuracy** `L < 10`; **Mistake** `L < 20`;
     **Blunder** `L >= 20`.
- **Book** = every position along every line of his active trees (both sides) and of `data/openings.json`, keyed by `posKey`
  (`js/cards.js`: board, side, castling; the same key as the trees' `reg.known`), stored as `fnv` hashes. `data/openings.json` is built
  by a tool with `lib/chess.js` from lichess-org/chess-openings (`a.tsv` to `e.tsv`, pinned by commit; the tool checks the licence file
  says CC0 and stops if not). Added to `sw.js` SHELL.
- **Opening name**: `g.eco` (chess.com's own name, present on every chess.com game) made readable; for a pasted game without it, the
  last named `openings.json` position the game passes through.

### Accuracy (Lichess's `AccuracyPercent`)

- `wp[0..N]` = White's win% of `ev[0..N]` (a null end: 100 or 0 on mate, 50 otherwise).
- Window `w = clamp(floor(N / 10), 2, 8)`. Windows: `w − 2` copies of `wp[0..w−1]`, then every sliding window of `w` values (N windows in
  all, over the whole game, both sides). `weight[i] = clamp(population stddev(window i), 0.5, 12)`.
- Move i, win% before and after from the mover's side: `acc = after >= before ? 100 : clamp(103.1668100711649 * e^(−0.04354415386753951
  * (before − after)) − 3.166924740191411 + 1, 0, 100)` (the `+ 1` is lila's "uncertainty bonus"; the builder checks it against the
  lila source and records the commit).
- Per side: `(Σ acc·weight / Σ weight + n / Σ (1 / max(1, acc))) / 2`. Book and Forced moves get `acc` 100 and keep their weight.
- Shown as "Accuracy 84.3", with "Only moves found: k of n" (`keyMovesFound`: his positions where the first stored line is 10 or more
  better than the second, Book and Forced left out; found = the engine's move or a loss under 2) and a "?" that opens one line on what
  both measure (English and Hebrew).
- **Kept after an objective test (2026-12-18, `tools/acc_eval.mjs`, 737 of our games, 468 with chess.com's numbers, held out 70/30 by
  game).** Tests: (1) the side with the higher accuracy won (decided on the board), (2) one test game (Black lost: Black at
  most about 80, White high), (3) the spread of one player's own accuracy against the gap between winners and losers, (4) the mean
  difference from chess.com (reported only). A logistic curve fitted to our games (k 0.0031: +5 is 82%, not 86%) was better on 1 and 3
  but left Black at 90.5 on the deep search of that game (Lichess: 90.0); leaving out Book, Forced, recaptures and decided moves
  brought him to 86.8 but was worse on 1 and 3; a harsher move curve reached 80.4 only by putting every number 19 points under
  chess.com's. None beat Lichess on 1 and 2 without losing on 3, so the formula stays. The deep search finds three real mistakes of his
  in that game (7...Nf6, 15...Ne5, 16...Rad8) and the engine's own moves after them: the material he lost later was their consequence.

### One blunder number everywhere

`labelCounts(g)` = counts per label; `blunders` = Blunder plus Miss with `L >= 20`. Cached in `S.labels[id]` by `addGame` (and refreshed
when a game is re-analysed). **Every number the owner reads as blunders, mistakes or a clean game uses it**: the games list row, the "With
blunders" filter, the review, the week report and chart, the streak, the import message, the "blunder-free" XP. `classifyGame` is not
changed and keeps feeding only the drills, the villains and the weak spots. (Measured: the two counts differ in 82 of 234 games, which
is why one source matters.)

### Also in lane 0

`finishGame(g)` (addGame, labels, XP, put, `caroCheckGames`, `surpriseScan`: today's tail of `runImport2`); the `pending` skip in
`loadSaved`, `loadBackupMemory` and the export (lane S); a `syncPill()` stub that `vToday` and `vGames` call. Unit tests 1 to 3 below.

## Lane R: the review (owns `vGame`, `vAnalysis`, the list rows)

### R1. The summary (what opens when he taps a game)

- Header: opponent and rating, result, date, time control, opening name, "Open on chess.com" (the game's `url`).
- **Accuracy** for both sides, large; under it "Only moves found: k of n" and a "?" that opens one line on what they measure.
- **Label table**: rows Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder; columns you and him, with icon
  and colour. Tapping a count steps through those moves.
- (UX review 2026-12-17) The accuracy, the table and the blunder line fold into one line, "Accuracy 74.7 · 2 blunders · 1 mistake ·
  More ▾" (`#rv-fold`, a `<details>`), so the line box, the turning point and the key moments are on the first screen.
- **Eval graph**: White's win% per ply (SVG area, full width, about 90 px tall on a phone; `touch-action: pan-y`); dots on Mistakes,
  Misses and Blunders; tap snaps to the nearest ply, drag scrubs.
- **Key moments**: his own Mistakes, Misses and Blunders plus his Great and Brilliant moves, with label and win% before
  and after. (2026-12-17) His 3 biggest drops first, then the rest in move order (`keyOrder`). A Miss in a game already lost is left
  out, with a note counting them: his chances under the lost band (`LOST_W` = 30%) before his move or before the slip he missed
  (`lostMiss`). It is left out of what "reviewed" needs too (`mistakePlies`).
- **Where the review takes him by itself** (Retry a mistake, Next mistake, Next key moment, Fix my mistakes, what "reviewed" waits
  for): only his Mistakes, Misses and Blunders, and not one made when the game was already lost before the move (under
  `STOP_LOST_W` = 20%; `stopsAt`, `stopPlies`). An Inaccuracy or a lost-position mistake keeps its label and its row
  and can be opened by hand, its Retry button included. (The questions of the start page are stricter: none from under `LOST_W`.)
- Kept from today: the "you left your line" box (`caroMatch`) and, after a loss, "Replay the turning point".
- Buttons: **Start review** (move 1), **Your mistakes** (first key moment), **Play on**, **Analyze here**.
- (2026-12-17) A lost game: the primary button is **Fix my mistakes (n)** (n = the moments the drill asks, 1 or 2; Start review is the grey one). (2026-12-25) Once a finished key review has asked all of those positions, the two swap: Start review is primary and the drill is the grey one.
  It opens his 1 or 2 biggest drops (`fixMoments`) as a retry first: the position before his move, one try or Skip, and only after
  the try the engine's move (named, and a green arrow; his wrong try in red). A tried moment counts as seen. After the last one
  (2026-12-25): "Done", "That was both of them.", and Back to the summary as the one main button; the arrows go on through the game. Ids `#rv-fix`, `#rv-skip`, `#rv-fnext`.
- The self-review step (`selfPanel`, the reason buttons, `#doneSelf`) is removed; old `rev.flags` stay in saved data, unused.

### R2. The step-through

- **Badge**: the label icon inside the moved-to square's top-right corner (import cm-chessboard's `HtmlLayer` in `js/board.js`, or an
  absolutely positioned layer inside `.board`, which clips overflow at 601 px and up); it follows the board's orientation.
- The played move highlighted in the label's colour; below Excellent, a **green arrow** for the best move.
- **Eval bar** from the stored eval: vertical beside the board on a computer (board width = column − 18 px; the bar flips with the
  orientation), a thin bar above the board on a phone; with the number (+1.4 / M3).
- **Coach box**, a heading and at most 3 lines:
  - Heading: "{san} is a blunder" / "is best" / "is a great move: the only one that keeps the win" / "Book move" / "Forced".
  - The owner's moves below Good: the `classifyGame` event at that ply through `explain()`; when there is none (an Inaccuracy, or a decided
    position), build one as `vAnalysis` does today; failing that, only "Best was {best}". Never the "not counted against you" line.
    The drills' ways in stay: the blunder-check line and the practise buttons that `fixScreen` shows today (`#swapprac`, `#punprac`).
  - His moves at Mistake or worse: what it allows, from `looseOf` and `CT.looseLine` (`js/conv.js`, `js/convtext.js`) or the stored
    reply line ("…lets you win the knight on d4 with exd4"); the owner's next label says whether he took it.
  - Best, Excellent, Good: "Best was {best}" only when different; Great and Brilliant: one fixed sentence each.
- **Show line**: the stored best line (`pv`, up to 8 plies) through `boardDemo`; ←/→ and swipe step it; the badge hides; "Back to the
  game" restores.
- **Retry** (on the owner's Inaccuracy, Mistake, Miss, Blunder by a tap; which of them the review goes to by itself: R1 above): the position before; he moves; right when the move is a stored line within 5 of
  the best (the same rule as `vFix`), else a live check with `budget('recheck')`, MultiPV 3; wrong shows "Not this one" with Try again /
  Show me; nothing graded. (Since replaced: README, "The review's Retry"; a searched grade there allows 2 more than the rule.)
- Move list with label icons, tap to jump; ←/→, Home/End; **swipe left/right on the board only while board input is off** (not in
  Retry); "Next key moment". On a computer (2026-12-17, `js/keys.js`, every screen): Enter presses the primary button, H the hint,
  Esc the top bar's back; not while typing in a field, and no Enter while the board takes his move.
- New element ids (for tests): `#rv-summary`, `#rv-table`, `#rv-graph`, `#rv-key`, `#rv-coach`, `#rv-next`, `#rv-retry`, `#rv-line`.

### R3. Reviewed, Today, XP

- A game is **reviewed** when every one of his own Mistake, Miss and Blunder moves has been shown (`rev.seen`), or, for a game with none,
  when the summary was opened. Then `rev.done`, `rev.at`, +15 XP once, as today. After a re-label (deepCheck on open), `rev.seen` is
  checked against the new labels.
- Today's rows, the week report and the games filter keep using `rev.done`.
- `vFix` stays for the missed positions, warm-up and weak spots (`#fix-` links keep working); the review never forces it. The review
  mode of `vAnalysis` is removed; `openReview` opens R2.

### R4. Hebrew and layout

Label names in Hebrew, reusing the app's words for blunder, mistake and inaccuracy (`i18n-he-fixb.js`) and adding the rest; every coach
sentence a template in `js/i18n-he-review.js`; names and dates in `data-notr`. Phone (390 px) and computer; no horizontal page scroll.

## Lane S: games arrive by themselves (owns `engine.js`, `store.js`, `runImport2`, `deepCheck`)

- **Fetch:** on start and whenever the app becomes visible, if the last fetch was more than 10 minutes ago, fetch this month (and last
  month in a month's first 3 days) from `api.chess.com/pub/player/{USER}/games/{yyyy}/{mm}/pgn`, parse with `parsePgn`, and queue games
  not in `S.games` or `S.queue`. The second profile uses his user.
- **Partial games:** a game being analysed is a `games` doc with `pending: true`, saved every 10 plies; `loadSaved`, `loadBackupMemory`
  and the export put it in `S.queue`, never in the games list.
- **Pipeline:** `runImport2` splits into parse-and-enqueue, `analyseGame(g)` (the quick pass resumes at `ev.length`; the deep pass
  resumes by itself because `recheckPlies` skips `d` and the tablebase pass skips `tb`), and lane 0's `finishGame(g)`. Import feeds the
  same queue.
- **Deeper on his blunders:** `recheckPlies` also rechecks his moves that lose 10 or more for him, both ends (otherwise a quick eval
  next to a deep one makes fake Mistakes for him and fake Misses for the owner; measured 11 such moves).
- **Engine priority:** `search` gets `bg: true`. Screen searches run before queued background ones; a running background search is
  stopped when a screen search arrives and re-run later; background searches ignore `cancelAll`. `engine.hold()` while `S.guard` is set
  (a coach game) and on the timed routes (rush, vision, blind, calc, bcdrill, swapdrill, pundrill, boss). `vGame`'s deepCheck on open goes
  through the queue.
- **Seen:** a pill on Today and Games, "Analysing your game vs X · 40%"; when done, "Your game vs X is ready" (opens its review); the
  list and Today update. A failed fetch is silent unless Import is open. Import's button reads "Check for new games". The pill's text has
  Hebrew in `js/i18n-he-review.js`.

## Merging

Lane 0 merges first. R and S then work in parallel; `sw.js` (SHELL and `V`), `i18n-he.js` imports and `index.html` CSS are edited at
merge time only.

## Acceptance tests

Unit (`npm test`):
1. `labelGame` on synthetic `ev`: each band at its edges (0.99, 1, 1.99, 2, 4.99, 5, 9.99, 10, 19.99, 20); Book beats Best; Book in the
   middle of a line; Forced; Miss only after an opponent `L >= 10`; Great needs 2 lines and a 15 gap and is never a recapture or his
   move; Brilliant on a real sacrifice and never on a plain trade (Qxd8+ Kxd8); a mate is Best; a null end follows the rule.
2. Accuracy: a perfect game is 100 for both; one blunder lowers that side only; equals a hand-computed value on a 10-move fixture.
3. Real data (`CT_BACKUP`): every `classifyGame` drop of 15 or more is Mistake, Miss or Blunder; Great at most 5% of his moves,
   Brilliant at most 1%; `labelCounts` stable across two runs; the list row and the summary agree.
4. Reviewed: set only after all key moments are shown; after the summary for a game with none; re-checked after a re-label.
5. Sync: a month file adds only new games; a `pending` game stays out of `S.games` and the export; analysis saved at ply 20 resumes at
   20; a screen search runs before a queued background one.
6. Hebrew: every new sentence has a template (`tests/review-he.test.mjs`).
E2E (`e2e/review.mjs`, the private backup; chess.com mocked by request interception):
7. A lost game: accuracy, table, graph, key moments; tapping the Blunder count lands on that move with badge, arrow and coach text;
   Show line plays and restores; Retry right and wrong; ←/→, a swipe and a graph tap move.
8. After all key moments are seen, "Games to review" drops by one, +15 XP once.
9. Sync: a mocked month with one new game shows the pill, analyses while Today is open, survives a reload at about half, ends "ready",
   and opens on its review; a drill opened meanwhile gets its engine answer first.
10. `e2e/fixb.mjs` (Hebrew sweep) and `e2e/fixa.mjs` A7 move to the new ids and counts and fail if an id is missing (no silent
    `continue`); swap, calc and conv e2e reach their practise buttons from the review.
11. Phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English in the Hebrew sweep. Shots
    `review-summary`, `review-blunder`, `review-retry`, `review-line`, `sync-pill` (each `-phone`, `-computer`), judged by the lead
    before merge.

## Measure

Reviewed games per week against imported games. Kill line: under half of his games reviewed after two
weeks means the review still costs too much; then ask him what stops him.

## Lines he tries (2026-12-20, js/rvlines.js, e2e/rvlines.mjs)
On the step-through the board takes a move for either side at any ply. The game's own next move just steps on; any other move opens a line under the game move it replaces in the move list (indented, in brackets, "6.a4 Nf6 7.Nd4", a × to delete it); one level: a different move inside a line makes a second line that shares the moves before it. Each move gets a quick search (the analysis board's budget, the screen's own engine owner, so the background deep check only pauses and resumes) and a label from `labelMove`, shown in the coach as "In your line: Nd4 is a miss", in the list, as the badge, and the eval bar and best-move arrow follow the line. ◀ ▶ and the arrow keys step in the line; "Back to the game" (also Esc and Enter) returns to the branch point. Retry and Next key moment give way while a line is shown and work as before in the game. The lines live for the session only (a Map by game id in js/rvlines.js): nothing is written to the game document, so nothing is synced.

## The phone's step-through (2026-12-19, css/review.css "the phone's review", e2e/rvpolish.mjs phoneStrip)
Portrait under 760 px wide (or under 560 px): the board is pinned at the top and the action bar is fixed at the bottom, so the panel between them was a
strip of about 200 px, and the row Back to the summary / Play on / Analyze here sat under one or the other. Now:
- The bar holds Retry, Show line, Next key moment and **⋯ More**; More opens a sheet above the bar with the three secondary buttons (same ids and
  handlers; the sheet is the old `.rvmore` row moved by css). It closes on a second tap, a tap outside, Esc, a choice, a step to another move, a shown line.
  A computer shows the buttons in the text as before.
- The pinned board shrinks to 60% when he scrolls the panel down and is full again when he scrolls back up (64 px), reaches the top, or taps an empty
  square. A tap that begins or ends a move (a piece of the side to move, then its square) is a move, never a resize. It is a CSS transform with the
  layout height kept by the margins (`--rvk`, a registered number that transitions): the board is not redrawn, nothing below it moves under his thumb,
  and the scroll position never feeds back into the size. (Resizing the board itself would redraw cm-chessboard every frame and shift the text.)
  The cost: right after the shrink the freed strip is empty until the text has scrolled up into it.
- At scroll 0, with the clocks showing, the coach heading and its first two lines and all four bar buttons are on screen on 412x915 and 390x844.
