# The weekly roast

Approved 2026-12-16 ("great"), revised after a review against the code and real weeks of games (scratchpad `rr/`). One builder lane; builds after the game-review batch (lanes 0, R, S) has merged, because it reads the
move labels (`js/review.js`). Find code by name, not line number.

## Why

Decided 2026-12-16: a weekly recap that shows the worst moves and laughs at them: **savage**, as **story
cards** (full-screen cards you tap through, like Spotify Wrapped), popping up once a week.

Rules for every line it says:
1. It roasts the moves, never the person.
2. Every claim is true and comes from his games (a number, a move, a time, a rating). No invented facts.
3. It ends with one thing to fix and a button that starts that drill.

## When and where

- **Week** = Sunday 00:00 to Saturday 23:59, device local time (`g.end` is UTC; only local time exists). `weekOf` becomes the one week
  of the app: `weekKey()` (the weekly focus, today Monday-based) and the Me page's `weeksCard` bars switch to it (the focus re-picks
  once). Example: Dec 6–Dec 12.
- **Pops up once**: the first time he opens the app on or after Sunday, for the week that just ended, if that week has 3 or more analysed
  rapid games (pending games never count), **after the first sync of the session has finished and no queued game ends in that week**.
  Seen weeks are kept in `S.meta.roastSeen` (week keys, last 20). Labelling a week runs in idle slices (`relabelInChunks`); the past-weeks
  list rows use only `S.labels` and `S.cls`.
- **Me page**: a "Weekly roast" row opens the latest week; a list of the past 8 weeks opens any of them (computed from his games, nothing
  else stored).
- Fewer than 3 games: no pop-up; the Me row shows "Only {n} games this week. The roast needs material."
- The second profile gets his own roast from his games.

## The cards (in this order; a card with no data is skipped)

Each card: a big headline fact, one roast line, at most one board, and a small "the facts" line (move, date, opponent, numbers).

**Shared rules.** A game's score is `resultScore(g.result)` (= `S.cls[id].score`): chess.com codes (resigned, checkmated, timeout,
abandoned, repetition, …) and parsed ones (win, agreed, loss) both work; lost on time = result `timeout` or a term matching /on time/.
Seconds spent = `classifyGame`'s `event.spent`; plies 0–1, games without clocks and moves under 1 s (premoves) never count for time
claims. "Blunders" = `labelCounts(g).blunders` (as everywhere in the app). **A move appears on one card only** (earlier cards win).

1. **Cover.** "Week of {Dec 6}–{Dec 12}: {23} games, {11} wins, rating {start} → {end}." Start = the first game's `myElo`; end = the
   `myElo` of the next game after the week if there is one, else the last game's `myElo` adjusted by nothing (say "{last}"). Roast line
   by direction (up, flat, down).
2. **The worst move of the week**: his move with the largest loss `L` (lane 0 labels). Board before the move, his move as a red arrow,
   the best move green, win% before → after, seconds spent, the opponent and rating, **and the game's result**. Roast line picked by
   facts: the game's result (a "and you still won" family when he won: it was his worst move in 3 of 5 weeks), piece hung (kind `hung`
   only; `miscount`/`trade` get "miscounted the trade" lines), was winning before (≥ 80%), time spent (< 10 s / > 60 s), mate allowed
   (`event.tactic` is mate, back-rank mate or mating attack).
3. **Fastest blunder**: among moves counted in `blunders`, the one with the fewest seconds spent (1 s or more, see the shared rules).
   "{4} seconds. That is how long you looked at {31...Rxd4}."
4. **Thrown wins**: games where he was at 80% or more for two of his moves and did not win; count, and the worst one on a board (the move
   that dropped it most).
5. **No thanks**: his Miss count (he blundered, you gave it back), with the most expensive one.
6. **Tilt**: games started within 30 minutes after the end of a loss (the loss may be in the previous week): count and score, against
   his other games that week; shown only when 3 or more. Start of a game = `end` − the time both clocks used (per side: base +
   increment × his moves − his last clock, from `g.tc` and `g.clk`); games without clocks are left out.
7. **The opening that betrayed you**: games grouped by `openingName()` cut after its first Defense/Game/Opening/Attack/Gambit/System
   word (unnamed games skipped); the group with the lowest score over 3 or more games, shown when under 50%. The 1...d5 line ("It's not a
   phase.") only when that group is 1...d5, under 50%, and the profile is the owner's (for the second profile the Scandinavian is his repertoire).
8. **Fine, this one was good**: his best move of the week (a Brilliant, else a Great; skipped when neither), on a board. One kind line,
   still dry.
9. **Against last week**: accuracy (lane 0, his side, average over games), blunders per game, Misses per game, each with an arrow up or
   down and one line.
10. **The fix**: the week's `S.cls` blunder-event kinds ranked by summed drop, leaving out `deep` (no drill); the top kind's weak spot
    from `weakSpots()` (`weakSpots().find(x => x.key === kind).task.start()`; the same mapping as the Today weak spots: hung → "Blunder
    check: save the loose piece", miscount/trade → "Count the swap", missed after his blunder → "Punish his mistake", slip → convert,
    tactic → puzzles, ignored → "See his threat first"); when that spot has no items, the next kind. "Do this {10} minutes a day this
    week."

## Roast lines

- `js/roasttext.js`: for each card, 3 to 5 template variants per situation (e.g. card 2: hung piece / threw a winning position / quick
  blunder / slow blunder / allowed mate / plain). The variant is chosen by a seed from the week key, so the same week always reads the
  same. Every template takes only real facts as placeholders.
- Savage but about the play: no insults about intelligence, looks, family or worth; no swearing. Examples of the tone: "You were 89% to
  win. Then 24.Qg4 happened. Three seconds of thought. Stockfish had to sit down." / "He hung his knight and you said: no thanks." /
  "You played 1...d5 six times and scored 17%. It's not a phase."
- Hebrew for every template in `js/i18n-he-roast.js` (natural, savage in Hebrew, not a word-for-word copy), merged in `js/i18n-he.js`;
  numbers as digits (i18n matches masked English); names, dates and openings in their own `data-notr` nodes. New files in `sw.js` SHELL.

## The screen

- Reached as route `roast` (latest) and `roast-<yyyymmdd>` (one argument; route arguments split on "-"). It is a normal routed screen
  with its own `Board` instances (so `cleanup()` and the global ←/→ handler behave), shown full-screen with the tabs hidden; Android Back
  and × go back to where he was. The pop-up is a `go('roast')` once.
- Full-screen overlay over the app; a progress bar per card at the top; tap the right side or swipe left for the next card, left side or
  swipe right to go back, ×/Escape to close; ←/→ on a computer. Each card has its own background colour from the theme; numbers count up
  once (none with reduced motion). Boards use the app's `Board`, read-only, with arrows.
- Phone 390 px and computer; Hebrew right-to-left (tap and swipe directions mirrored).
- The last card's drill button closes the roast and starts the drill.

## Data (pure, new `js/roast.js`)

`weekOf(date)`, `roastWeek(games, cls, labels, { weekKey, prevWeek })` returns the card list with all facts. It reads `g.end`, `g.clk`
(seconds spent per move = previous own clock − this clock + increment), `g.result`, `g.myElo`, `g.oppElo`, `g.eco`, lane 0's
`labelGame`, `classifyGame` events (kinds), and the tilt rule from the games analysis (start within 30 minutes of a lost game's end).

## Acceptance tests

Unit (`npm test`):
1. `weekOf`: Sunday start, local time, a game at Saturday 23:59 and one at Sunday 00:00 fall in different weeks.
2. `roastWeek` on a fixture week: the worst move is the largest `L`; fastest blunder uses the clock; thrown wins need two own moves at
   80%+ and a non-win; tilt uses the 30-minute rule; the opening card needs 3 games; cards without data are skipped; fewer than 3 games
   gives no roast.
3. Real data, always on `data/games-seed.json` and `games-seed-bi-p.json` (plus `CT_BACKUP` when set): every week builds; every
   placeholder in every chosen template is filled; each chosen line's condition holds on its facts (no "threw it" for a won game, no
   time claim under 1 s); a move appears on one card only; the fix button's weak spot has items; no 1...d5 card for the second profile or at 50%+;
   the same week gives the same text twice.
4. Every template has Hebrew with matching placeholders, checked through `mask()` as `review-he.test` does (`tests/roast-he.test.mjs`);
   no template contains a word from a short banned list (insults, swearing); `sw.js` SHELL covers the new imports.
E2E (`e2e/roast.mjs`, the private backup, clock fixed to a Sunday):
5. The roast pops up once on the first open of the week and not again in the same page (memory mode loses `S.meta` on reload; or seed
   `roastSeen` in the backup's meta), and not while a game of that week is queued; tapping and swiping go forward and back; × closes; the Me row
   reopens it and lists past weeks; the fix button opens its drill.
6. Phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English in the Hebrew sweep. Shots `roast-cover`,
   `roast-worst`, `roast-tilt`, `roast-fix` (each `-phone`, `-computer`, and `-he` phone), judged by the lead before merge.

## Measure

Whether he opens it (the pop-up and the Me row) and taps the fix button, over 4 weeks: `S.meta.roastLog` keeps {week, opened, cards
seen, fix tapped} for the last 12 weeks.
