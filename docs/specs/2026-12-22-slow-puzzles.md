# Slow puzzles: 5 positions a day, taken slowly (`#slow`)

A short warm-up that feels worth it and ends: exactly 5 positions, no clock, no streak, nothing moves on by itself. A few positions
thought through, not a pile of fast ones.

## The set

- Chosen once a day, from the date: the same day always gives the same 5. It is kept in `S.meta.slow`, so leaving and coming back
  continues on the same position.
- At most **2 of his own** missed moments: the due ones first, then ones never retried (newest game first).
  A position of his is asked only while the best move still keeps a game (30%+ for him, the review's own limit), and only with
  **one clear best move** by the stored lines (2026-12-26, `oneBest`): two or more lines kept, every other one more than 5 win %
  under the best. The rest stay in Missed positions.
- The rest from `data/puzzles*.json`: rated at his level to 200 above (wider only when that band is empty), two or more moves of his
  when the files have them, no mate in 1, no very long puzzles. Each is from a different theme; themes he misses more often come up
  more often (his missed puzzles, his games' weak spots, the skill of the week).
- At least one is a **quiet or defensive** move whose first move takes nothing and gives no check, when the files hold one.
- A puzzle solved here does not come back for 60 days. Seen puzzles and ones waiting in the deck of missed ones do not come either.
- Level: the puzzle rating once it has 10 answers, else the higher of it and his game rating.

## One position

- The board screen of `js/bscreen.js` through `solvePuzzle`. The task: "White to move. Find the whole line before you move." No theme
  is shown before the answer.
- Only Hint on the question; a second tap shows the move on the board.
- The whole line has to be played. A wrong first move, or a hint, is recorded as missed at once (leaving does not undo it), and he may
  try again. "Show me" plays the line one move per tap.
- After it: one word, one sentence with the reason, a small line (rating change and theme, or "From your game, move N."), Next.
- His own position: the answer is the best move of the analysis; the line goes on only while his next move takes or checks and every
  other move is clearly worse (`ownLine`, the engine, 8 s at most). Other moves the analysis calls good are accepted.
  A move it did not keep is searched together with the answer before it counts as a miss: within 5 win % it is right (the
  review's Retry rule, `asGoodAs`). The stored analysis is quick and often keeps one or two of several equal moves.

## The end

"N of 5 on the first try", one sentence on what to look for next time that is true for every position he missed (check, capture, quiet,
or a mix), and one button. When today's 5 are done, `#slow` says so and offers one quiet button, "5 others".

Missed positions go to the app's deck (`z-` items for puzzles, `p-` items for his positions) and return on its schedule. There is no
second store.

## Code

- `js/slowpz.js` (pure): the choosing, the day's state, the end sentence. **For Today:** `slowStatus(S.meta, date)` ->
  `{ waiting, left, href }`. `waiting` is false once the day's first 5 are done; "5 others" never makes it true again.
- `js/slowpzui.js`: the screens. Hebrew in `js/i18n-he-slowpz.js`.
- State: `S.meta.slow = { days: { date: { round, set, used, first } }, got: { id: date } }` (objects, not arrays: two devices merge).
- Opened from Train > Tactics > 5 slow puzzles.
- Tests: `tests/slowpz.test.mjs`, `e2e/slowpz.mjs`, and the `slow` states of `e2e/uirules.mjs`.
