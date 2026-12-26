# Today as a plan, not a wall (2026-12-19)

From the UX review (findings 2, 5, 17, structural 2) and the learning review (findings 3, 6, 8, 9, 10, 11) of 2026-12-17.
Builds on docs/specs/2026-12-16-day-plan.md (the fitting in js/plan.js stays). Already done by earlier lanes, not touched: drill A
from puzzles first in Calculation, the still board in calculation, the two-day must-dos, the lesson puzzles' level, His threats.

## D1. Today is not a wall (UX 2)

- **The hours** move to the page header as one button, "5 h ▾". It opens a menu of 30 min, 1 to 6 h. Picking one re-plans and is
  saved in `S.meta.dayHours`, as before. The chip row goes.
- **A block is one line**: its name, the Must tag, then "3 tasks · 45 min". Tasks are the entries with planned work, plus an
  open-ended entry with 5 minutes or more. Tapping the line expands it in place (`aria-expanded`, one block open at a time). The
  open block shows one sub-line per task (today's chips), its progress ("12 of 40 done · 18 min", "+4 tomorrow") and a Start button.
- **The break** shows once, in the Next card, after a block ends: when the last block worked on today is done and the next one has
  under 30 s. It no longer appears between rows.
- **Resume** (UX 17): when the next block has been worked on today, its button reads "Continue · 41 left" (planned items left).
- Warm-up, rated games, the boss, the Done box, the weak-spots line and the "Prep for an opponent" card stay as they are.

## D2. Sessions sized to the plan (UX 5)

- Starting an entry from Today sets `S.planCap = { id, n: planned, waiting: n − planned }`. These sessions take at most n items:
  move cards, surprises, missed positions, missed puzzles, weak-spot puzzles, drill A, His threats, swaps, punish (due and new),
  due calculation, lessons due, endgames due and trade-or-keep.
- The top bar says "3 for today (20 waiting)", or "3 for today" when nothing waits. The counter runs 1 / 3. The end screen's primary
  button is "Next in plan"; Done and "N more" stay as secondary buttons.
- **The counts agree.** Today's sub-line, the session's counter and "Done: X of Y" all use the planned count; Y = done today +
  planned left. The day's new-move limit is fixed by the day's first plan (`daily().newCap`), so New moves stops climbing as dues fall.
- A session opened from Train or Openings is unchanged.

## D3. Learning changes

- **(9) Block order:** calc, tactics, games, endgames, lesson, openings, play.
- **(3) Openings:**
  - A tree's age counts from its first learned card. While a tree is under 30 days old it gives at most 10 new moves a day (his
    setting, if lower), counted per tree in `daily().newBy`. The day's total stays within his setting.
  - A line whose own moves start past ply 20 is offered only once his last 200 games reached its parent position (`treeReach`, the
    reach cache). Lines his games asked for (`learnFirst`) and prep trees are exempt. Today this holds back 14 of 237 lines.
    Every line can still be opened by hand, and the Openings pages offer the deep lines too once nothing else is left (2026-12-24).
    Both limits are about the plan only: learning by hand is never held back.
  - Block max 45 → 30. New: at 2 h or more a day the block always gets up to 10 minutes. It is funded after the must-dos and the
    last-game review, so due cards still get time now that the block is near the end.
  - **Switching cost**: each tree's card on Openings says "Started {date} · {k} of {n} moves known · about {d} days left at 10 a day".
    Trees that are off stay off the page (the owner's Caro-Kann and Slav: their progress is kept).
- **(6) The tactic must-do** (10 items): first 4 drill A items (2 unsafe ones from Lichess puzzles with the motif's themes, 2 safe
  ones from his games), then 6 puzzles at his rating (2 of the motif, 4 mixed, shuffled). The theme is hidden; each item counts.
- **(8) Lessons:**
  - At most 2 new lessons a day (`daily().lessonNew`). After 2, the plan offers no new lesson and the Lessons hero says "2 new
    lessons today. More tomorrow." Reviews are never held back.
  - A placement test is the Lesson block's first task while 5 or more Tactics or Mating lessons are untouched. It is 5 puzzles at his
    puzzle rating, one per untouched lesson theme, with the theme hidden. Each puzzle solved first try marks its lesson known
    (`l-<id>`, step 2, due in 7 days, `placed`).
  - Pace per lesson type: kind `lessonpz` for puzzle lessons (starts at 600 s) and `lesson` for the rest (starts at 1500 s, as before).
- **(10) Rated games:** the hour's break after a loss and the stop after 2 losses stay. "3 a day" goes. The next rated game waits
  until his last game, whatever its result, is reviewed. That review is the first entry of Your games. The Settings and intro
  texts change to match. The rule is a pure function, `ratedGate()` in js/plan.js.
- **(11) Endgames:** the queue is the due endgames, the next endgame, the due `trd` items (kind `trd`, 45 s) and one rook ending a
  day (kind `rookend`, 600 s). Block max 20 → 30.

## D4. The prep tree

While a prep tree (slot `prep`, today the Najdorf tree) is switched on and has a line to learn, its new moves are the first entry of
Openings, ahead of the due cards. They open straight into learning its next line (its due moves first). The other trees' new moves
wait until the prep has no line left.

**Paced to the game** (lead, 2026-12-19). When a dated prep (`S.meta.preps`, not dismissed, game today or later) goes through the
prep tree, the tree's daily limit is ceil(moves left this morning ÷ (days left − 1)). The day before the game is kept for review: no
new moves that day (nor on the day), only the due cards and one "Spar against <name>" entry. Example: 63 moves, game in 3 days:
32 a day for 2 days, then review. With no dated prep it is 10 a day, as for any young tree.
- The Openings line says "Prep: 32 new today (game in 3 days)" (or "Prep: review day (game tomorrow)").
- A dated prep's need can pass 30 minutes, so Openings may grow to that need plus 10 minutes for the due cards. The day stays within
  its hours: Openings is funded in its place in the order, and the prep takes its minutes before the other trees.
- When the prep does not fit, one line says "Prep needs ~25 min; your day is full".
- Unit tests cover the pacing, and the plan at or under the day.

New strings and their Hebrew go in js/i18n-he-plan.js. V stays 'ct-v41' and ART stays 'art-ct-3'.

## Build review fixes (lead, 2026-12-19)

- **New moves never starve:** the day's limit uses the fewer of the morning's and the current due moves. It may rise as he clears
  them, never fall.
- **Which prep holds other trees back:** only a dated prep with its game ahead holds the other trees' new moves back. An undated prep
  tree, or one whose game is past, takes its 10 first, and the other trees share the rest of the day's limit.
- **Placement:** a lesson is placed after 2 first-try solves of its theme (10 puzzles). It goes in at step 0, due in 3 days.
- **Review gate:** it waits on the newest imported, analysed game since he started. A game under 10 moves, or one abandoned or
  aborted, reviews itself (`reviewsItself`). Past the last key moment, "Next key moment" goes to the first mistake not yet seen, so
  a review started in the middle can always be finished.
- **Prep cap:** at most 40 new moves a day. The line says how many won't fit before the game ("Prep: 40 new today; 23 won't fit
  before the game. Learn the main lines first.") and when the count is above his usual ("above your usual 10").
- **Prep order:** a prep tree learns the prep's predicted lines first, by probability.
- **Hebrew sweeps:** on Today they open every block in turn.

## Acceptance tests

- **Unit** (tests/plan.test.mjs, tests/today.test.mjs):
  - Today's counts equal the session caps for any queues.
  - The block order and the new block maxima, and the 10-minute Openings floor at 2 h or more.
  - The new-move limit for young trees and the ply-20 rule.
  - At most 2 new lessons a day, and the placement marks.
  - `ratedGate`: a 4th game is allowed once the last game is reviewed; he waits while it is not; the break and the 2-loss stop hold.
  - With a prep tree on, its lines come first and the minutes still fit the day.
- **E2E**, phone and computer, English and Hebrew:
  - Today is compact on the phone, and a block expands on tap.
  - A plan session stops at its count and offers "Next in plan".
  - The prep tree's lines come first in Openings.
  - The existing plan, calc, flow, cards, smoke, prep and layout suites move to the new markup and still pass.
- **Shots:** `today-phone`, `today-phone-he`, `today-block-open-phone`, `today-computer`.
- **Commands:** `npm test`, and `CT_E2E=plan,calc,flow,cards,smoke,prep,layout npm run e2e`, both exit 0.
