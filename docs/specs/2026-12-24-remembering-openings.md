# Remembering the openings (2026-12-24)

Status: decided 2026-12-24, all four changes are built (accuracy over breadth: a line that is lost again is worth less than a line fewer). A player whose lines are marked learned can still fail to play them, and starting an opening over
(`js/openreset.js`) teaches them the same way again. This says why, and the smallest change that fixes it.
It changes `2026-12-16-move-cards.md` (the intervals) and the starting-over part of the README.

## How it was measured
From the code, and from a simulation of 60 days with the app's own scheduler (`js/cards.js`) and three of its trees (243 lines), 90 lines
learned before a reset, three games a day, one day in seven missed, 16 runs each. The player's real memory is separate from what the app
believes. "Fair" memory: a new move is 90% there the next day and grows at 70% of the speed
the app expects; "weak": 85%, and it grows at 35%. **These memories, the
seconds per move and the days missed are assumptions.** Trust the differences between two rows, not one number alone.
"Whole line" = the chance to play every own move of a learned line the next morning, the average over all learned lines.

## Causes, strongest first

1. **One right answer sends a move away for a week, the next for almost a month.** A taught move that is always answered right is
   asked on days 1, 8, 32 and 109. The first interval assumes that every new move went in well (`learningCard`: 3.7 days for all).
2. **The aim is 90% per move, but a game needs the whole line.** Nine moves at 90% are 39% for the line. By the app's own formula a nine-move
   line that is taught and not reviewed is whole with 76% the next day, 46% after 3 days and 19% after a week.
3. **"Learned" is said minutes after the first look.** Two clean runs straight after the guided one, then the plan question, and the line counts as
   learned for good. A line that was never remembered on another day looks the same as one that was. The "recall" beside a line is
   the average of its moves, so a line he plays whole three times in four says 97%.
4. **The app sees him forget and writes nothing.** With "I play them", a slip on a move that is not due today shows the move and
   changes no card (`pieceRun`, `leadSlips`). In the simulation that is a quarter or more of all slips in reviews.
5. **Older lines had weaker practice.** Move cards came after the first lines, and playing his own lead-in moves came later still. With
   the lead-in played for him the whole line is 6 to 14 points lower at day 30. This part is already fixed; those lines only need relearning.

(Changed the same day: learning by hand no longer has any limit, so due moves do not stop a new line; only Today's plan still paces new moves. The
simulation below is of the plan's pace.)

Not a cause: a pile he cannot finish. A line cannot be started while its opening has moves due, so the pile limits itself: about 80 moves
due on the worst day with 22 minutes a day, about 140 with 45, none a week late at day 30 or 60, and at most 4 moves on average still waiting for their first look.

## Is the doubled limit after a reset wise?
No, but it is not dangerous. New moves a day 50 against 25:

| | 22 min a day | 45 min a day | 45 min, 4 days in 7 missed |
|---|---|---|---|
| lines taught by day 30, fair memory | 99 / 101 | 172 / 158 | 105 / 95 |
| whole line at day 7, fair | 79% / 80% | 76% / 77% | 62% / 69% |
| whole line at day 7, weak | 71% / 70% | 66% / 68% | 52% / 61% |

(Each cell: doubled / not doubled. The last column varies most between runs: about 5 points either way.)

With the minutes Today gives openings (22 on a 5-hour day) time runs out before either limit. Doubling only matters in long sessions, where it adds a
few lines and costs the first week most when days are missed. Remove it (change 3).

## The changes
No new screen, no new setting, no new question.

### 1. Ask sooner: aim at 95% per move
- `interval()` in `js/cards.js` is for a recall of 0.95 instead of 0.9: the days are `S * 0.4606` (`81/19 * (0.95^-2 - 1)`), then rounded, spread and limited
  (1 to 365) as now. A move always answered right is asked on days 1, 4, 11, 26 and 56. The rest of FSRS stays: S, D, a slip comes back
  tomorrow, the first right answer on the day it was taught comes back tomorrow.
- Dates already saved stay; the new gap starts at each move's next review, so there is no jump on the day it goes live.
- Screen: none. Saved: nothing new. Two devices: `due` is in the card and the later review wins, as now; an old version on one device only gives a longer gap.
- Effect and cost: see "What the set does".

### 2. A forgotten lead-in move counts
- In a review, the first wrong move or Hint on a lead-in move that has a card is graded as a slip: due tomorrow, once a day per move (not when its
  `last` is today). It joins the session's slips, so it is asked again at the end and is in "back tomorrow". A move that belongs to another of
  his lines is still no slip. A right lead-in move is still not graded, or every run would push all its moves away.
- Screen: the review, unchanged but for that list. Saved: the card. Two devices: the later `last` wins, as now.
- The second look at the end of the session plays the lead-in itself but for his one move before each missed one (2026-12-25, `2026-12-16-move-cards.md`, "Reviews").
- Lines being taught keep their rule (a lead-in slip costs nothing; since 2026-12-24 a memory run there asks at most two lead-in moves, `2026-12-16-move-cards.md`; since 2026-12-25 what he knows from any line of that colour is not taught again), and a line played from memory after a reset ("I remember it", change 3) keeps its one-run check. A wrong move that is as good as the line's is no slip here either (`2026-12-16-move-cards.md`, "A good move is not a miss"). "Played for me" shows no slips and stays as it is.
- Effect on top of change 1: 0 to 4 points at day 30, too small to be sure of. It is here because without it change 4 would count a line as remembered
  just after he got it wrong.

### 3. After starting over: the normal limit
- `RELEARN_TIMES` goes and `dayLimit()` is his setting. The young-opening cap stays off while old lines are left, so it is 25 and not 10.
- A line he had learned before the reset is taught like any new one (guided, the run from memory, the plan; one run since 2026-12-25, after a slip only the missed moves again): people start over because they do not
  remember. For one he does remember, the line's ⋮ menu has "I remember it: play it from memory" during the guided step: from memory at once, one clean run
  and the plan question, and a slip goes back to the three steps. Its moves count as new either way, with new cards.
- Screen: that menu item, and one sentence in the reset sheet: "Every line is taught from the start. One you still remember can be played from memory, from
  its menu."
- Saved: nothing new. Two devices: nothing to merge; the count of new moves in the day's record merges as now.

### 4. "Learned" becomes "you remember"
- `held(card, today)` in `js/cards.js`: the card has a `last`, its gap (`last` to `due`) is 2 days or more, and `recall` is at least 0.8 today. So: right on a day after the
  one it was taught, no slip since, and not long overdue. (A move with many slips may need two right days.) A line is remembered when all its own moves are held.
- Openings rows, an opening's page, Profile's lines and the reset sheet count remembered lines: "You remember 12 of 125 lines"
  (`אתה זוכר ⟦0⟧ מתוך ⟦1⟧ וריאנטים`). The bar follows. The number can go down; that is the point.
- A line that is taught and not yet remembered still shows, or learning would look like it did nothing: "You remember 12 of 125 lines, 3 more to prove." (only when
  there are any), and the bar has a lighter part for them.
- "Recall n%" of a line is the product of its moves, not the average; the reset sheet shows the average of its learned lines' numbers.
- After teaching, in place of "Learned. n new moves: you see them again in 30 minutes, then tomorrow.": "n new moves. Play them right tomorrow and the line
  counts." (`⟦0⟧ מסעים חדשים. תשחק אותם נכון מחר, והווריאנט ייספר.`) The 30-minute look stays, unpromised: Today has no place for it.
- The `k-<line>` marker, what is unlocked, what is due, sparring and surprises work as now ("taught"). Only what is shown changes.
- Saved: nothing; computed from the cards, so two devices agree once the cards are merged.
- It is still an estimate, and a kind one: in the simulation 88 to 97% of the taught lines count at day 30 when 81 to 90% are really whole.

## What the set does (simulated: changes 1 to 3 against today's app)

| | whole line day 7 | day 30 | day 60 | lines taught by day 30 | taught but not whole, day 30 |
|---|---|---|---|---|---|
| 22 min, fair | 79% to 83% | 81% to 90% | 84% to 90% | 99 to 83 | 19 to 8 |
| 22 min, weak | 71% to 76% | 72% to 83% | 76% to 85% | 96 to 77 | 27 to 13 |
| 45 min, fair | 76% to 82% | 77% to 87% | 84% to 89% | 172 to 142 | 40 to 18 |
| 45 min, weak | 66% to 76% | 67% to 81% | 74% to 83% | 163 to 131 | 54 to 25 |
| 22 min, 4 days in 7 missed, fair | 75% to 74% | 79% to 85% | 79% to 88% | 55 to 48 | 12 to 7 |

**The trade, plainly:** the same minutes go to 19 to 26% more reviews and 16 to 20% fewer new lines. He does not end up with more lines he can play whole (3 to 8%
fewer at day 30). He ends up with half as many that he was taught and lost, so what the app calls learned can be trusted. If breadth
matters more to him than that, change 1 is wrong and only 2, 3 and 4 should be built. The worst day's pile grows from about 80 to 100-110 moves (22 minutes) and
from about 135 to 180 (45); with one day in seven missed, still nothing is a week late.

## Acceptance tests
Unit (`tests/cards.test.mjs`, `tests/openreset.test.mjs`)
1. A taught card always right from the next day on is asked on days 1, 4, 11, 26, 56, each give or take the 5% spread. The old `interval` tests get the new numbers
   (a changed rule, not a weaker test). The gap is never over 365 or under 1.
2. A card saved with a due date keeps it until its next review.
3. `held`: false for a new card, after a same-day right answer, on the day after a slip and when recall is under 0.8; true after a right answer the next day. A line with one move not held is not remembered.
4. A line of nine moves at 0.97 shows 76%, not 97%.
5. Merge, both ways round: a card reviewed under the new gap against one reviewed later under the old gap (the later review wins); `held` is equal on both devices after the merge; a stale device does not bring old cards back.

Browser (`e2e/openreset.mjs`, `e2e/openings4.mjs`, the card review suite; phone and desktop, English and Hebrew)
6. A lead-in slip in a review: the card is due tomorrow, has one more lapse, is asked again at the end and is on the list. A second slip on it that day changes nothing.
   A right lead-in move leaves its card untouched. Another line's move is no slip.
7. After starting over, the day's limit is the setting, and the young-opening cap is off while old lines are left. The old check for a doubled limit becomes this one.
8. A line just taught does not raise the count on `#openings`; with the clock on the next day and its moves right, it does. The page stays within the word and button rules.

## The number that shows it worked
**Clean runs: the share of review runs with no slip on any of his moves, lead-in included.** Two counters in the day's record, `runs` and `clean`, kept in
`S.meta.hist` like the rest (the larger number wins in a merge); first asks only, not the second look at the end; only with "I play them". No page shows them.
- Simulated on days 17 to 30: now 65 to 79%, with change 1 75 to 86%.
- Target: **at least 80% on days 17 to 30 after starting over, over 100 runs or more.** Fewer runs prove nothing: at 40 the
  number moves 6 points either way by luck. Build the counters first, so there is a "before"; what counts is the rise from it, at least 6 points.
- Under 75%, or no rise: the gaps were not the problem. Then look at how lines are taught, not at a still higher aim.
- Second check, from the games: when a game leaves the book at a move of his, how often he had learned that move. It should fall month by month.

## Rejected
- **A line he still knows is free after a reset** (gets its old card back and does not count as new): 3 to 13% more lines at day 30, but 3 to 8 points less whole line in the
  first two weeks, and up to 13 to 15 less when most days are missed. One right run from memory does not show that the old strength is still there.
- **A limit from the size of the pile** (no new lines at 25 or 40 due): not better than asking sooner, with 35 to 57% fewer lines at 25. The pile already limits itself.
- **10 new moves a day:** 0 to 6 points in the whole line; with 45 minutes a day about a third fewer lines at day 60.
- **A lower first S, or fixed steps 1, 3, 7:** the first gives 0 to 4 points; the second helps for a month and is gone by day 60, and adds a second rule beside FSRS. The 0.95 aim gives nearly those steps by itself and lasts.
- **An aim of 0.93:** about half the gain for about half the cost. The fallback if the reviews feel like too much.
- **A move missed in a game goes first in the next review:** it is already asked within one or two days on average.
- **A 30-minute second look as a step in Today, or three clean runs instead of two:** more work in the same sitting. It is another day that is missing, and change 4 asks for it. (The simulation cannot judge practice within one day.)
- **Asking a missed move until it is right:** the answer is shown, he plays it, it is asked once more at the end and again tomorrow.
- **Openings before tactics in Learn 1:** would protect reviews on days that stop early, but hard thinking first was chosen on purpose and nothing shows that days stop there. Look again if due moves are left over on many days.
- **Fewer lines in the trees, a remembering page, reminders:** screens and choices, no more memory. Lines his games reach already come first.

## Build order
Counters; 1; 3; 2; 4. 1 and 3 should be live before many lines are learned again; a line relearned earlier is not lost, its next gap is just shorter.
README and `2026-12-16-move-cards.md` change in the same commits.
