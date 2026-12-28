# Converting a winning position (Part 3, module 3), Step A

Approved 2026-12-16 ("go"), revised after review. **Builds after module 2 has merged** (docs/specs/2026-12-16-safe-captures.md;
its branch `~/ct-wt/swap` has `js/see.js` and the new `classifyGame` but has not wired app.js yet, so names marked "module 2" below
are read from that spec and must be re-read from main at build time). It reuses `js/srs.js`, `js/courses.js`, `js/plan.js`,
`drillRate` and the pool and session shape of drill A (`js/bc.js`, `bcPoolNow`, `bcRun`). It changes **no classification**:
pool membership uses `wb`, `drop`, `oppJustBlundered`, `sev`, `ply` and `kind === 'missed'`, which module 2 leaves identical
(its `classify-swap` test pins `sev`, `ply`, `drop`). Line numbers are from main at 29fe224; find code by name.

**Scope.** Step A (this spec): the lesson, drill D "Punish his mistake", the loose-piece line in the game review, and the `hold`
goal for `convert` and the rook endings. Step B (later, see the end): drill E "Keep the win". Cut: the Trade-or-keep rebalance, a Me
page card, the key-moments conversion line, a threat hint, play-out replays.

## Evidence (a set of 229 stored games, run on the app's own `classifyGame`)

- **Offered wins.** His opponents blundered 383 times (`oppBlunders`); he missed the punishment 99 times (26%). 126 events are
  `missed` (78 blunders, 27.2 points). 112 events of any kind have `oppJustBlundered` (missed 91, hung 12, tactic 7, ignored 2).
  The stored best move in those 112: quiet 62, capture 25, check 16, capture of the piece the opponent had just moved 9. So
  55% of the punishments are quiet (a threat, a trade first, a pin): "take the loose piece" is the smaller half.
- **Conversion collapses.** Games that reach +3 or better on two moves in a row are not all won. His moves at
  75% or better (about +3) that dropped 8 points or more, not counting the 112: **110** events in 66 games. The engine's best
  move was quiet in 73 (66%) and a piece trade in only 7; after his move the opponent had a capture or check in 57 (52%).
- **The stored lines are too thin to grade with.** His-move positions store 3 lines, the opponent's 1. The accepted set
  (`goodMoves`, within 5 of the best) is one move in 86 of the 112, but Stockfish finds 2 or more moves within 5 in 34%.
- **Not every punishment is real.** Stockfish (0.35 s) on the 112: top win chance under 60% in 24, his own move within 8 of the
  best in 11; **79 survive** (quiet 43, capture 17, check 11, capture of the moved piece 8).
- **Controls.** His move, not an event, opponent's last move no blunder, a capture of the piece the opponent just moved exists and
  `seeGain` is 0 (old `seeGain`; re-measure with `swapOf`): 364 positions in 157 games; in a 100-item sample 77 had that capture 10
  or more points worse than the best, 19 had it within 5 (dropped).
- **Convert goals.** `convertCandidates` (app.js:2284) starts at +3.0 to +5.5 (54 positions, 27 lost or drawn); the default branch
  of `checkGoal` (app.js:1115) wants +6 or mate against **full** Stockfish within 40 moves and fails below 60%. The 20 master
  rook endings in `data/rookend.json` start at +1.8 to +4.9 with the same goal.
- **Lessons.** `simplify` (lessons.js:17, Fundamentals, which `lessonNext` skips at 1500 and above) has 49 practice items in
  `data/positional.json`, all with an equal-value trade as the best move (12 his games, 37 masters). `ctrades` (courses.js:63)
  has one find and one pick.
- The counts 9/112 (loose), 8/79 and 364 (controls) were made with the old `seeGain`: **re-measure on main after module 2** and
  put the new numbers in the commit message; thresholds in the tests use the re-measured values.

## What he learns, in order

1. **Punish the blunder.** When his last move was a mistake, first ask what it left loose or open: your checks, then captures,
   then threats against the piece he just moved, before any plan.
2. **Remove his counterplay first.** Ask what he would play if it were his move (a check, a capture, a back-rank trick); stop it.
3. **No hurry: improve, then strike.** When winning, the best move is usually quiet; do not push or grab because you can.
4. **The safe win over the brilliant one.** Many moves win; pick the one with the fewest ways to go wrong.
5. **Ahead: trade pieces, not pawns; count the pawn ending before the last trade.** Short: it is 7 of 110 collapses.

## Pieces

- **`js/conv.js`** (new, pure: chess.js, `js/core.js`, `js/see.js`; no DOM).
  - `looseOf(fen, oppUci)`: the piece the opponent just moved is `loose` when he (on move) has a legal capture of it whose
    `swapOf(fen, uci).net >= 1` (module 2, the right side on move). If the position is in check, `swapOf` is null (promotion,
    en passant, a first capture that gives check) or anything is not computable, the piece is **not** loose. Returns
    `{ piece, square, uci }` or null.
  - `punishItem(g, e)`: event with `oppJustBlundered`, `e.ply > 0`, legal stored best: `{ id: 'pun-<gameId>-<ply>', kind: 'punish',
    gameId, ply, answer, opp, oppSan, swing, label (check, capture, quiet via `replyLabel`), loose }`. `swing` = his win chance at
    `ply` minus before the opponent's move. `missed` events **without** `oppJustBlundered` are not in the pool. Null also when
    the answer wins nothing real (see "A punishment wins something real" below).
  - `controlItem(g, ply)`: his move at `ply >= 11`, not an event, `|wb - win before the opponent's move| < 5`, `15 <= wb <= 92`, his
    move lost under 5 points, three stored lines. Two kinds, **half each in the pool and in a session**: *tempting* (a legal capture
    of the moved piece exists, is not the stored best, and `swapOf(...).net <= 0` and is not null) and *plain* (no such capture:
    nothing to take, nothing to play but a sound move). `{ id: 'pun-<gameId>-<ply>', kind: 'control', tempt: uci | null }`.
    "There was nothing to punish" must be true on the board: no control where a move mates, where a move as good as the best (within X)
    mates or wins 3 pawns or more (`realPunish`), whatever the next move is worth, or where the best line is 150 centipawns or more ahead
    of the second and wins material (`realGain`). Asked of the stored lines (`controlItem`), of a record's lines (`recordOk`,
    `servedByDrill`: `recordWinner`) and of the stored file (`tools/conv_prune.mjs`).
  - `punishPool`, `controlCandidates` (cheap tests only; `controlItem` is the exact test, as `safeCandidates` and `safeItem`),
    `convItemAt(g, events, ply)` (rebuild from the stored id; null if it no longer qualifies), `convFacts`, `holdFloor`,
    `holdStep`, `HOLD_MOVES = 10` (one constant).
- **Accepted moves (one rule).** Win chance for him after a move is within X of the best move and at least 55%; **X = 5**. A
  control's accepted set must exclude **at least half of the legal moves** (else the item is not written: a random move would
  pass). How the set is known:
  1. `data/conv-ok.json` (new), from `tools/conv_verify.py` (venv `~/chess-trainer-tools/.venv`, one Stockfish, Threads 2, Hash 128,
     **MultiPV 6**, 0.8 s a position, background; the items that differ rerun at depth 22): for each candidate of the 219 seed games
     `{ top, lines: [{ uci, win }] }` (the six lines of the **pre-move** position). Not written: punish items whose `top` is under 60 or
     whose own move is within 8 of the best; controls whose tempting capture is within 5 of the best or whose accepted set is
     over half the legal moves; any item whose 6th line is still within X of the top (too many accepted moves to list: not a
     question). Measured at 0.35 s: punish 79 of 112. Required in the file: punish 70 or more, controls 150 or more (re-measure).
  2. **Games not in the seed (new imports, and the second profile, which has `data/games-seed-bi-p.json` but no conv file):** the first
     time an item is due or new, one live `engine.search(fen, { nodes: engine.budget('deep'), multipv: 6 })` of the pre-move
     position, the same drop rules, stored as `S.meta.convOk[id]` (cap 400) so it runs once per item. The next item's search is
     **prefetched while the previous item's explanation is on screen**. Phone budget: `budget('deep')` is 4 s of search at the
     measured speed (floor 700000 nodes); the screen shows "Checking..." and after 8 s with no answer the item is dropped for
     this session and not recorded. A failing item goes to `S.meta.convBad` and the session takes the next one.
  3. A move outside `lines` is judged **against the same cached MultiPV**, never against a different search: if his move is a
     listed line, accepted when within X + 2 of the top; if it is not listed it is worse than the 6th line, and the 6th line is
     more than X below the top by admission, so it is wrong.
  The test of an answer needs no engine at answer time. `refine` (`fixScreen`, app.js:958) uses `multipv: 1` per line; this
  drill does not copy it.
- **Drill D, "Punish his mistake"** (deck kind `pun`; ladder from `js/srs.js`). The board shows the position before his move, the
  opponent's last move as an arrow (warning colour): "He just played Nd4. Is there a punishment? Find it, or tap Nothing to
  punish." Mix **2 punish : 1 control** (a session of 6: 4 and 2, the 2 controls one tempting and one plain); fewer than 20
  punish or 10 controls: what exists, no padding.
  (2026-12-26: at most one control for every two punishments, rounded up, so the session shrinks with the pool.)
  - *Right.* Punish item: an accepted move. Control: the "Nothing to punish" button, or an accepted move that is not the tempting
    capture. "Nothing to punish" on a punish item costs K x 1.5 (as "safe" on a blunder in drill A).
  - *Wrong shows.* The answer and one sentence from a fixed set: loose ("His last move left the knight on d4 loose: Bxd4 wins
    it."), capture, check, quiet (gain from `pvGain` of the stored line; no gain is claimed that the line does not show); his
    move's cost ("Your Bg4: your chances fall from 92% to 25%") from `lines` or the stored lines; the best line on the board with
    `boardDemo` (up to 6 plies). On a tempting control: the capture's cost and why the piece is defended. A wrong item is
    asked again at the end of the session as an ordinary item, counted once for the rating (as `bcRun`'s `repeated`).
  - *Shown.* A position is shown only when its engine record is ready: made while the screen loads or while he solves the one
    before, with a time limit of 6 s. One that cannot be used is replaced before it is seen, so the count stays; only when nothing
    can take its place is it left out (`punSettle`, `punSpare`).
  - *Rating.* `S.meta.convDrill.pun = { rating, games, right }` from 1400, `drillRate`; difficulty `1900 - 8 * min(swing, 60)` for
    punish (+100 if the best move is quiet), 1500 for a control.
  - *Existing `pos` items.* `positionCandidates` (app.js:388) no longer adds an event in the punish pool; existing `p-` items keep
    their schedule. The same blunder can be a drill A and a drill D item; they ask different questions.
- **Lesson "Finishing a won game"** (id `finish`, track "Converting", `kind: 'course'`, `build: true`, `finishCourse(L)` like
  `bcCourse`, practice "Practise: Punish his mistake"). One block per idea in the order above: one plain sentence, **two** examples
  from his games, each a `find` (accepted moves from `data/conv-lesson.json`) then a `show` with the line; idea 5 is short: the
  existing `ctrades` find (Rxd8) and pick, and one example. Frozen by `tools/make_conv_lesson.py` (fen, played, accepted moves with
  win chances, line, full game id resolved from the 8-character prefix, link), re-run at depth 22, refusing a changed verdict. All
  games are in `data/games-seed.json`. Win chance for him, best against played (Stockfish about 1.2 s, MultiPV 6):
  1. 74265542 move 18 (Black): Bxd4 92% against Bg4 about 24% (the knight on d4 is loose). c86c9b5c move 35 (Black): after Rxe5+,
     Rxe5 85% against the king recapture Kxe5 52%.
  2. d63ac4ec move 29 (Black): Rxa2 grabs a pawn into the back rank, 13%; g5, g6 or Rd8 keep 84 to 87%. 833a447a move 20 (White):
     cxd3 50% against Nc3 93%.
  3. 5bb18200 move 29 (White): b4 53% against Bc4 93%. 6924eda7 move 20 (Black): f6 78% against Na6 93%.
  4. 72f534bb move 28 (White): Rff7 3% against Rxc7 95% (Re7, a3, Rgf7, Rg4 all above 92%). 385f7467 move 17 (Black): Ne4 43%
     against six different moves at 93% ("many moves win").
  5. 930228cb move 46 (Black): Nxf3 gxf3, a won pawn ending, 89% against Nb3 59%.
  *Old lessons.* `ctrades` leaves `COURSES` and `simplify` leaves `LESSONS`; `#lesson-ctrades` and `#lesson-simplify` redirect to
  `#lesson-finish` by module 2's redirect mechanism (it redirects `#lesson-safetake`; reuse it, do not add a second one); their
  `l-` deck items stay (his data) but no longer come due. Their Hebrew in `js/i18n-he-lessons.js` and `js/i18n-he-caro2.js` stays as
  orphan keys. The lesson id flag: module 2 flags its lesson (`calc: true`) so `lessonNext` and `lessonDue` skip it and `vLesson`'s
  `paceStart` picks the block; this lesson uses the same flag with block `games` (kind `convlesson`), no new mechanism. The
  `simplify` practice (`vGameLesson` takes its concept from `L.concept`): the lesson `finish` carries `concept: 'simplify'` for
  its last practice, filtered by `make_conv_lesson.py` to items whose best move is an equal-value trade and whose win chance
  is 60% or more; `CONCEPT_HINT.simplify` (app.js:4772) stays and is used by that practice. `tests/courses.test.mjs` stays green
  (the new course's picks have 3 options, one right, the right one not the longest by habit; the lesson has no `ctrades` pick).
- **Convert and rook endings: the `hold` goal.** New goal type in `playOut`'s `checkGoal` (app.js:1115):
  - `holdFloor(w) = min(w, clamp(w - 8, 52, 75))` (win chance, `winW`, core.js:14). +4.5 (84%) gives 75% (+3.0); +3.0 (75%)
    gives 67%; +1.8 (66%) gives 58%; 50% gives 50%.
  - `start` = the first live evaluation in `playOut` (`mine.l[0]` at the first `yourTurn`), not the stored eval.
  - **No takeback in hold mode.** `playOut` today takes back any move with `drop >= 8` (app.js:1189-1225, `mistake`, `tries`,
    `helped`, the tablebase branch, "Try another move"). In hold mode that branch is skipped, `helped` is never set, and the
    Undo and hint buttons are not shown. After his move the app has the opponent's reply search; its win chance for him `w1` is
    passed to `holdStep`: below the floor ends the attempt at once ("The advantage fell to 58%, below your floor of 67%. Your
    last move was Qh4."); a move that drops 8 or more but stays above the floor is allowed.
  - Before an attempt is ended (2026-12-24): a `w1` under the floor is searched again, deeper (not for a clear blunder); the
    engine's own first move is never the failing move (the floor comes down to what it leaves, `holdFloorAfter`); with 7
    pieces or fewer the tablebase decides (`holdTB`): a kept win never fails, a lost win always does, and its sentence is shown.
  - `holdStep({ startWin, floor, movesDone, w, tb }) -> 'continue' | 'pass' | 'fail'` (pure, `js/conv.js`): `fail` when `tb` is false,
    or `tb` is unset and `w < floor`;
    `pass` when `movesDone >= HOLD_MOVES` and not failed; else `continue`. `movesDone` is `myMoves()` (app.js:1083).
  - Passing calls the goal's own `onHold(true)` (the position counts: `S.meta.converted`, +30 XP; `daily().convert` increments
    on a pass only, today it counts every attempt); failing calls `onHold(false)`. `onEnd` fires only for the optional second
    stage ("Keep playing to finish it": the existing +6-or-mate rule, cap 40 moves, with the same floor), +20 XP.
  - Opponent strength: his setting (`level()`, app.js:1047, default 1800), not `strength: 'full'`.
  - **Your own endgames** ("Replay your own endgames", `egMoments`, rule `endgameEvents` in `js/core.js`, 2026-12-26): his
    endgame mistakes (not the deep or positional ones) where he had 45 to 88% (was 40): 65% or more asks to win it, under that to
    hold the draw. Of the positions of one game within 6 plies only one is offered (the first, or one already done). The done keys
    in `S.meta.egGames` are kept.
  - **Which positions (2026-12-26, replaces "+3.0 to +5.5").** The goal says "hold", so the start must be a position that is
    already won and has more than one good move: `holdStart(g)` (`js/conv.js`) is his first move where his win chance is 75 to 90%,
    the second stored line still keeps 65% or more, and he stood at 75% or more on his move before and after that move (so it does
    not start right after the opponent's mistake with nothing cashed in). Then as before: only games with a later slip (under +1.0)
    or without a win. A game without such a move is not offered. The id is `c-<game>-<startPly>`, so a record in
    `S.meta.converted` made at another start is kept and not read for the new one; counts shown are of the listed positions.
  - Where: `convertPlay` and `vConvert` (page and tile text "Hold the won position"; hero text rewritten) and the rook endings:
    `vRookEnd` maps `goal: 'convert'` to `hold` **in code** (`data/rookend.json` unchanged); its texts "Reach +6 or mate. Below
    60% the win is gone." and "Win the rook ending" change ("Keep the win for 10 moves"). **The boss keeps its +6-or-mate goal**
    (it is meant to be hard; `vBoss` text unchanged).
  - 2026-12-24: six "Hold the draw" rows of `data/rookend.json` cannot be held by any play (their win chance falls under the 25%
    line with Stockfish on both sides). They carry `off` and are not asked (`rookNext`, js/conv.js); they keep their index, which
    `S.meta.rookDone` saves. Re-check with `node tools/check_rookend.mjs`.
- **Weak spot.** `missed` keeps `focusMoments('missed')` for `missed` events without `oppJustBlundered`; a new spot key `punish`,
  scored from the punish pool, is added: `add('punish', n, 'You miss his mistakes', ..., { label: 'Punish his mistake', target:
  5, start: () => go('pundrill-fz') })`, `MUST_AT.punish = ['games', 'pun', 1]` (`MUST_AT` is at app.js:519), `avail.punish` = items
  not answered right today, `fzAdd('punish')` per answer. The `missed` spot's `avail` counts only the non-punish events.
  Warm-up tips (app.js:2551) stay.
- **A missed win is a real one (2026-12-26).** "You missed a win here" (the positions drill of the `missed` spot and Missed
  positions) is said only when the best move had 65% or more (`missedWin(e)`, `js/core.js`); otherwise the sentence is the plain
  mistake one, and Missed positions' closing line does not count it as a missed win. The `missed` spot's positions are only such
  wins, and the spot is not offered with fewer than 3 of them (fixed ones counted); its other positions still come in Missed
  positions. Records in `S.meta.fzFixed` / `fzRight` and the deck are kept.

## Where it lives in the day

- Block **Your games** (`games`, cap 60), which is already the busiest: last-loss review 10 minutes, each unreviewed game 10, `pos`
  (5 new), replies. New kinds in `js/plan.js`: `KIND_BLOCK.pun = KIND_BLOCK.convlesson = 'games'`; `START_PACE` pun 60,
  convlesson 900; `IDLE.pun = 120`. **Queue order in the `games` queue: `loss` (first), `convlesson`, `pun` (due), `punnew`
  (4 new a day), then `games` (unreviewed), `pos`, `reply`.** The lesson and the drill rows only after `finish` exists / the lesson
  is done. Flags `daily().punNew`, pool size in `S.meta.punPoolN`. Rows: "Lesson: Finishing a won game", "Punish his mistake: 6 due",
  "Punish his mistake: 4 new".
- Honest cost (ladder 1, 3, 7, 14, 30, 60; reviews about 1.6 times new while the pool lasts): 4 new + 6 due = **10 items = 10
  minutes a day at the peak** (weeks 2 to 4; pool about 79 punish + 40 controls lasts about 30 days), 5 later; the lesson once, 15
  minutes. It is taken **from the game reviews**: with 6 unreviewed games the block needs 10 + 60 + 10 minutes against a cap of
  60, so about 4 games get reviewed instead of 5; that trade is intended (drill before review) and is shown by the existing
  "planned of due" rows. `sampleOk` bounds: convlesson at 900 s needs 135 to 5400 s per item (a lesson done in under 2 minutes is
  not a sample), pun 9 to 360 s. `tests/plan.test.mjs`: a case with `unrevGames = 6` showing the planned pun minutes and the games
  rows after it; the 30-minute day hides the rows.
- **Wiring in app.js.** `startAct`: `pun` to `go('pundrill-due')`, `punnew` to `go('pundrill-new')` (`vPunDrill` beside
  `vBcDrill`, sharing `bcRun`'s shape through a `convRun`, its own `punAsk`; `bcAsk` is hard-wired to drill A); `pruneDeck`
  (app.js:270) adds `pun`; rebuilds skip games that have vanished; `TAB` and the routes list gain `pundrill`; the Training hub
  gets one row with the rating; `window.__ct` gets `convPoolNow`, `convPick`, `fixedReply` (a seeded reply for the e2e).

## A punishment wins something real (2026-12-26)

The first rule asked only that the evaluation jumped, so many questions had nothing to show on the board. Now:

- **The rule is one function**, `realPunish` (`js/punwin.js`, memo kept across starts). The answer mates, or the line is the
  engine's forced mate of at most 3 moves, or it wins 2 points of material or more, net (the exchange or more): counted by
  `realGain` (within his third move and still there at the end of the line) or proved by `winsSurely` against every answer, a
  piece he took the move before credited. A single pawn is not a punishment. The material has to be on the board within 7
  plies of the shown line and not be given back. Controls are unchanged.
- **The record's line too.** The screen shows the record's best move and line (verified or live), so `punShown` asks the same
  of it; `servedByDrill` refuses an item whose record wins nothing real.
- **A dropped position** leaves the drill, also when it has a card: not due, not counted, not in a session (`deckHas`,
  `punOpen`). The card stays in the deck (no migration). It becomes an ordinary missed position (`punServes`), under the same
  caps as before (5 new missed positions a day; His threats 10 a day, 4 new): the daily load is the same, the queue longer.
- **The sentence says what is won** (`proofSays`): "Qc2 wins the bishop on c6.", "Rxe5 wins a bishop for a pawn.", "The
  punishment: axb5. It wins two pawns.", or the mate. A piece he takes back is never called won for nothing. "His last move
  left the knight loose" is used only when that capture is all the proof wins (`looseSaysAll`). The line under Show me ends
  where the gain is settled. A piece or a trade is named only when every answer that holds the win to that size loses it
  (`namedAlways`, `js/facts.js`); otherwise "wins material".
- **A move about as good as the best is right.** One that still wins (70 % or more) and is within 7 win points of the best is
  never "Not this": "Good. Nxe8 is stronger.", with a sentence about material only when every answer gives it up (`ownProof`).
- **Few left:** puzzles fill the session (below); only without `data/conv-pz.json` does `punNewLeft` offer just the unasked
  punishments and one control.
- **Size** (a set of 234 games): 21 punish items in the pool, 89 before. Every one was read on the board.
- **Another winning move is right too** (`judgeWin`, 2026-12-27). It mates; or he is still clearly winning (80% or more) and
  the line wins the material as above; or he still wins (70% or more) and 2 points or more stand won at the end of a longer
  line, searched on from its end when the first one stops early (that gain rests on the engine's line, not on every answer).
  The move he played in the game is judged like any other. A clearly weaker right answer is told "Also wins a piece. Bg5 is
  stronger." ("material" when it is not a piece). A move after which nothing is won, or the win is gone, stays wrong.
- **What is claimed.** A piece or a count of pawns is named only when it stands against every answer (`winsSurely`); the
  engine's line shows one defence only, so otherwise the sentence says "It wins material."

The counts required in the Pieces and Acceptance tests sections ("punish 70 or more") are counts of the verification file;
the test counts the items this rule drops among them.

## Puzzle punishments (2026-12-26)

His own games give few real punishments, so the drill is filled from the bundled puzzles (a puzzle's first move is the mistake,
the rest is the punishment).

- **His own first.** Due cards (his, then puzzles), then his unasked punishments, and puzzles only for what is left
  (`pickConv`'s `fill`). Controls come only from his games, in the same share (about one in three): no control is made from a
  puzzle, because none would be verified.
- **The data** is `data/conv-pz.json`, made by `tools/make_punpz.mjs`: `[puzzle id, fen before the mistake, moves, rating,
  kind, engine lines after the mistake]`. The puzzle files are not read by the drill and no live search is needed.
  A puzzle is kept when: not an endgame or promotion puzzle, move 6 to 28, 22 or more men, both kings on their first two
  ranks, no extra queen or piece, material within 2 points before the mistake, not a plain taking back and not a queen that can
  simply be taken; its own line passes
  `realPunish`; native Stockfish finds the game open before the mistake (his chance 20 to 70), the puzzle's move the best after
  it (70 or more) and no other move within 10 points. `tests/conv.test.mjs` proves every shipped row, so the app does not
  prove them again when a session starts. Kinds: a loose piece, another capture, a check, a quiet move (fork,
  pin, trap), a mate in 3 or less; the file holds a quota of each per 100 rating points.
- **Choice** (`pzChoose`): within 150 points of his puzzle rating (wider only when there are too few), the kinds taking turns,
  never one he has had here, as a puzzle or in another drill.
- **The page.** The source is said after the answer only, in the small line: "A position from another player's game." or
  "From your game". Before the answer it would tell him that there is a punishment, since quiet positions are always his own.
- **Ids and cards.** Item `pun-pz~<puzzle id>-1` (game id `pz~<puzzle id>`); the puzzle stands as a game of one move
  (`pzGame`), so judging, the sentences, the resume and the ladder are the same code. The first answer marks the puzzle seen.
  A right answer retires the card; a miss stays on the ladder until he gets it right. A card costs about 100 bytes, and a
  retired one is pruned like other old cards when the deck grows very large (`pruneDeck`).
- **Today** offers the four new ones every day (after the lesson), however few of his own are left. With no games imported the
  drill still asks for games: it would have no quiet positions.

## Transfer: the game review

- `explain` (explain.js): the loose-piece line goes **before the kind branches**, not only in `missed` (that branch is at
  explain.js:184-188), so `hung`, `tactic`, `ignored`, `miscount` and `trade` events with `oppJustBlundered` get it too: if
  `looseOf(fenBefore, opp)` finds a piece, the first line is "His last move left the knight on e5 loose: Nxe5 wins it." and the
  `missed` branch's "His last move, Ne5, was a mistake, and Nxe5 punishes it." is then skipped. Add "Punish his mistake finds it."
  with a practise button. Nothing else in `explain` changes. Sentences come from `js/convtext.js`.
- `VILLAINS.missed` text stays; its drill link and the weak spot point at the new drill.

## Hebrew, shell and layout

Strings in `js/convtext.js` (finite sentences, `allSamples()`, like `js/bctext.js`), Hebrew in new `js/i18n-he-conv.js` (`HE_CONV`,
wired in `js/i18n-he.js`, keys through `mask()`; no live translation). `sw.js`: add `./js/conv.js`, `./js/convtext.js`,
`./js/i18n-he-conv.js`, `./data/conv-ok.json`, `./data/conv-lesson.json` to `SHELL`, bump `V` past main's. `e2e/run.mjs` gets
`conv`. Phone 390x844 and computer 1280x900, no horizontal scroll, no console errors.

## Tools (venv `~/chess-trainer-tools/.venv`, one Stockfish, Threads 2, Hash at most 256, every analyse time-limited, background)

`conv_verify.py` (writes `conv-ok.json`, prints counts and drops), `conv_agree.mjs` (items, retained, share where the stored best
is in `lines`, bar 95%), `make_conv_lesson.py` (examples, `simplify` filter, prefix resolution), `make_conv_fixture.py`
(`tests/fixtures/conv.json`, independent python-chess).

## Acceptance tests

Unit (`npm test`):
1. `looseOf` and `controlItem` on 20 fixed FENs equal `tests/fixtures/conv.json`: 8 loose cases including a defended piece, a pinned
   capturer, a position in check (not loose) and a check-giving capture (not loose); 6 tempting and 6 plain controls.
2. Builders on a synthetic game (as `tests/bc.test.mjs`): ids `pun-fx-<ply>`; a `missed` event without `oppJustBlundered` gives no
   punish item; `convItemAt` is null when the event is gone; a missing stored line gives no item.
3. Accepted rule on 10 hand cases (5.0 and 5.1 from the best; a listed move at X + 2; an unlisted move wrong; an item whose 6th
   line is within X rejected; a control whose accepted set is over half the legal moves rejected).
4. `holdFloor`: 84 gives 75, 75.1 gives 67.1, 66 gives 58, 50 gives 50, never above the start. `holdStep`: fails on the first
   `w < floor`, passes at `movesDone = HOLD_MOVES`, continues at 9, and a 10-point drop above the floor continues.
5. Real data (`CT_BACKUP` set, else skipped; 234 games): `punishPool` and `controlCandidates` equal the counts the tool reports on the
   same input; `convStats`-style totals (games at +3 for two moves, won, oppBlunders, missedPunish) equal values recomputed from
   the same games by an independent loop in the test (no hard-coded 107, 85, 383, 99). `data/conv-ok.json`: punish 70 or more,
   controls 150 or more (re-measured values at build); every `lines` move legal; the stored best in `lines` for 95%; every id
   rebuilds with `convItemAt`.
6. `data/conv-lesson.json`: examples legal, each best beats the played move by the stated margin, two examples per idea 1 to 4,
   every kept `simplify` item an equal-value trade; `tests/courses.test.mjs` green.
7. `tests/conv-he.test.mjs` (every sentence has Hebrew), `explain-he`, `calc-he` green; `tests/plan.test.mjs` with the new kinds
   and the `unrevGames = 6` case.
E2E (`npm run e2e`, `e2e/conv.mjs`, the private backup):
8. The lesson end to end; drill D: punish right, wrong, "Nothing to punish" on a punish item, a tempting control right by the
   button and wrong by the capture, a plain control; a new-game item shows "Checking...", the next item is prefetched, a timeout
   drops the item.
9. **Hold:** the coach/opponent reply is seeded (`window.__ct.fixedReply`) so the test is deterministic; from three `convertCandidates`
   (+3, +4, +5) playing the engine's first move 10 times passes; a deliberate blunder below the floor ends the attempt at once with
   the floor shown and **no Undo**; a drop of 8 or more above the floor does not end it; a rook-ending convert position starts as
   hold; the boss still shows "reach +6 or mate".
10. The review shows the loose-piece line on a `missed` and on a `hung` event with `oppJustBlundered`; Today shows the rows in the
    stated order; the new weak spot launches the drill.
11. Phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English in the Hebrew sweep.
12. Screenshots `conv-lesson`, `pun-ask`, `pun-wrong`, `pun-control`, `hold-play`, `hold-fail`, `conv-review`, `conv-today` (each
    `-phone`, `-computer`), judged by the lead before merge.

## Later (Step B, not specced here)

Drill E "Keep the win" (deck kind `keep`): positions at +3 or better where he dropped 8 or more, any move within 7 points of the best
and 70% or better accepted, from the same `conv-ok.json` and live MultiPV path. Measured now: 110 candidates, 100 survive; median
3 safe moves, 20% have exactly one; 9% false alarms. Needs the same verification and a place in the day after drill D has run for a
few weeks. Also later: a rebalanced `Trade or keep?` (15 of 71 are "keep"; about 30 more expected from 380 candidates), a Me page card,
a conversion line in the key moments.

## Deviations decided at build (2026-12-16)

- **Judging an answer is X + 2, accepting is X.** `acceptedOf` (the set of moves the drill lists as accepted, and the set the verification measures: a control's set must be at most half the legal moves) uses X = 5. `judgeMove` (whether a played move is right) accepts a *listed* move within X + 2 = 7 of the top, as a margin for the noise of a live ~4 s search against the depth-22 file; an unlisted move is wrong. Both are in `js/conv.js` and covered by `tests/conv.test.mjs` ("accepted rule"). The 55% floor applies only once the best move is at least 55%.
- **Live search budget** is about 4 s at the device's measured speed on every device (`min(budget('deep'), speed x 4)`, floor 700000 nodes); the limit stays 8 s. An item fails its live check twice before it is blacklisted (`S.meta.convFail`, then `convBad`).
- **A punishable position goes to drill D or stays a missed position** (`servedByDrill`): the 22 events the engine pass dropped stay in `positionCandidates`.
- **`daily().punNew`** is set when the first new item is graded, not when the session opens.
- **Old lessons.** `l-ctrades` and `l-simplify` are marked `retired` when `finish` is completed; they were never due once out of `LESSONS`.
