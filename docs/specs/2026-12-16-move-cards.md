# Move cards: remember opening moves, not whole lines

Approved 2026-12-16 (plan page "Chess Trainer Learning Redesign", Part 1; defaults: move cards,
about 25 new moves a day). Evidence: the saved progress (lines learned fast, most never passing a review),
games lost after leaving a "learned" line, the code map, a UX walk-through,
and a spec review against the code (folded in below).

## Problem

A line ("piece") is the unit of memory. Reviews replay every line from move 1, a single slip fails the
whole line (even one that was not due), shared starts are replayed dozens of times, the ladder is really
1, 1, 3, 7… days, and nothing limits new lines. With about 330 lines (about 1,420 distinct moves of yours
across the five trees) line reviews cannot scale.

## Modules

- **`js/cards.js`** (new, pure: no DOM, no store, no app.js imports; Node-testable). Owns: `posKey`, card
  ids, the registry builder, FSRS, the due rule, the run builder, the budget, the "ensure cards" pass
  (migration), and the game-walk grader. Functions take plain data (`{ trees, deck, cards, today, now }`)
  and return plain data; app.js wires the results to the screens and the store.
- **app.js** keeps the screens: tree page, review runs (a new mode of `piece`), learn flow, line page, Today
  row, settings. It imports from cards.js.

## Cards and where they are saved

- **Card** = one of your moves in one tree: the position before it and the move. Id
  `c-<treeKey>-<hash>`, hash = FNV-1a 32-bit base 36 of `posKey + ' ' + san` (`posKey` = first three FEN
  fields). Shared starts and transpositions are one card. The registry checks for hash collisions and
  appends `-2` if one occurs.
- **Storage**: one Firestore doc per tree in a new collection `cards` (doc id = tree key), holding a map
  `cardId → { S, D, due, at, reps, lapses, last, learnedAt }` (packed as JSON by `store.pack`). About
  500 cards × ~80 bytes per tree, well under the doc limit; 5 reads per load instead of 1,400. Writes are
  per tree, coalesced by the store's per-key queue (one write per tree per change burst). The backup
  export and import include `cards`.
- **Registry** (derived, built lazily per tree on first use, in the same single walk as `treeIndex`):
  card id → `{ pos, san, fenBefore, pieces: [{ P, ply }] }`, plus `byPos: posKey → [cardIds]`.
  Cards in the deck that are not in the registry (removed pieces; trees that are off for this profile,
  e.g. the Dragon and Grünfeld for the second profile) are **orphans**: kept, never counted, never asked.
- Each profile has its own docs, so the owner's and the second profile's cards never meet.
- A piece counts as **learned** when its `k-<id>` item exists. That item is now only a marker (its
  `due/step` are no longer used for scheduling). Since 2026-12-24 (`2026-12-24-remembering-openings.md`) that
  is what unlocks, is due and is sparred; the counts he is shown are the lines he **remembers** (every own
  move `held`: right on a day after it was taught, no slip since, not long overdue), computed from the cards.

## Scheduling: FSRS-4.5, a next look at 0.95 recall

Weights w0..w16 = 0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461,
2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755. Grades G: 1 Again, 3 Good (2 Hard and 4 Easy unused).
- Elapsed `t` = whole days between the local dates of `last` and today (not milliseconds).
- `R(t,S) = (1 + (19/81)·t/S)^(-0.5)`: `S` is the days until recall is 0.9. The next look is earlier, when
  recall is 0.95 (2026-12-24, `2026-12-24-remembering-openings.md`): `S·(81/19)·(0.95^-2 − 1)` = `S·0.4606`
  days. A move always answered right is asked on days 1, 4, 11, 26 and 56.
- New card: `S0 = w[G-1]`, `D0(G) = w4 − (G−3)·w5`, clamped to [1, 10].
- Difficulty: `D' = w7·D0(3) + (1−w7)·(D − w6·(G−3))`, clamped to [1, 10].
- Success: `S' = S·(e^w8·(11−D)·S^(−w9)·(e^(w10·(1−R)) − 1) + 1)`.
- Lapse: `S' = min(S, w11·D^(−w12)·((S+1)^w13 − 1)·e^(w14·(1−R)))`.
- Worked values (unit test, tolerance 1%): new Good → S 3.7145, D 5.1618; after 4 days Good → R 0.8935,
  S' ≈ 14.80, D' = 5.1618; after 4 days Again → S' ≈ 1.43, D' ≈ 6.90.
- Interval = round(S'·0.4606), min 1, max 365, with a deterministic fuzz of ±5% for intervals of 3 days or more
  (from the hash of id + reps), so cards learned together do not all fall due together. A saved `due` stays
  until the card's next review.
- **Learning state**: a card created by learning gets `S0`, `D0(3)`, `due = today`, `at = now + 30 min`
  (a second look the same day), `learnedAt = now`. Its first success is the one exception to
  the gap: due tomorrow. A lapse → due tomorrow, and asked once more at the end of that session.
- **Wrong first try = Again**, whatever happens after (a right retry is shown, not graded better).
- **Due now** = `due < today`, or `due == today` and (`!at` or `at <= now`). Cards waiting on `at` are not
  in due totals or budget thresholds; the tree page says "8 new moves ready again at 14:10 · Check now"
  (checking early is allowed, graded normally).

## Reviews

- **Runs**: greedy cover over due cards that are in the registry. Take the learned piece containing the
  most remaining due cards (tie: the shorter line); a run of that line starts at the position two of your
  moves before its first due card (the earlier moves already in the move strip), plays his moves and
  your not-due moves for you at 250 ms each, and stops at each due card to ask. **Lead-in setting (2026-12-21: a faster run memorises much
  less)**: `PREF.leadin`, `'me'` (default, "I play them") or `'auto'` ("Played for me"). With `'me'` a run starts at move 1: he plays
  every one of his own moves before the cards, his replies play themselves in 250 ms at most, and a wrong lead-in move shows the right one.
  In a review (and the prep drill) that wrong move, if it has a card, is a slip of the card: due tomorrow, once a day per move (not when its
  `last` is today), and it joins the session's slips, so it is asked again at the end and is in "back tomorrow"
  (`2026-12-24-remembering-openings.md`). A move of another of your lines is no slip, and a right lead-in move is not graded. With `'auto'` it is as described here. The setting also rules the prep drill (same run) and has a
  toggle on a learned line's page and in the run. Not affected: learning (both of its rounds ask only what is new to him, see "Learning a new
  piece"), "Your lines, blind" (always from move 1) and sparring (its start is set
  at once; lines start at their own ply). Remove those cards; repeat.
- **The second look at missed moves** (2026-12-25, both settings, the prep drill's too): a run starts two of your moves before its first missed
  move and the lead-in plays itself but for your ONE move before each missed one, which you play. The first pass is as above. One miss at move 6
  no longer makes him play five known moves again.
  At most 60 due cards per session, most overdue first, runs from different trees interleaved.
- **Several book moves at one position** (9 such positions today): in a run, the expected move is the
  run's line move; playing another of your tree's moves there says "That is your move in <line> too.
  This line goes on with X." and asks again with no penalty.
- **A slip** costs that card only: first wrong move → "Not this one" + hint (highlight the square of the
  piece to move); second wrong move or "Show me" → the move, its reason, and the "why not" of your move if it
  is one of the piece's quiz options. Graded Again (from the first wrong try) and asked once more at the
  end of the session (no second grading).
- **Session end**: "N of M right first time", slipped cards grouped by line, when they come back.
- **Clean runs** (2026-12-24, `2026-12-24-remembering-openings.md`): the day's record counts `runs` (runs of a
  review played to their last card; first asks only, not the second look at the end; only with "I play them"
  from start to end) and `clean` (those with no slip on any of your moves, lead-in included). Kept in
  `S.meta.hist` like the rest; no page shows them.

## Learning a new piece

Kept: step 1 guided (each move with its reason), step 3 the plan.
Changed:
- **The line's question comes after the line**, never in the middle of it (2026-12-24): when the guided round
  ends the board goes back to the position the question is about (after "I remember it": when the clean run
  ends). Every option can answer the question as worded (`tests/quiz-answerable.test.mjs`).
- **No spoilers**: during the quiz the piece name and the move strip's next move stay hidden.
- **What he knows already is not taught again** (2026-12-25, `js/openfair.js` `knownMoves`/`knownStart`): a move is known when the same
  position with the same move is a card, or is in a learned line, of any of his active trees of that colour (by position key, so the White
  tree's 1.e4, 2.Nf3, 3.Bc4 count for an Evans line, a gambit's first moves included). What was learned before its opening was started over
  does not count. Teaching begins at the first move of the line that is new to him: the guided step plays what is before it (250 ms a move
  at most) and asks nothing there. A move with no card and in no learned line anywhere is taught, also from move 1. A line he knows to its
  end still teaches its last move. A known move later in the line is played for him too (`newPlies`): only new moves are asked.
- **Step 2 from memory** (2026-12-25): it starts by itself, with no page between: the board goes back and the app plays up to the first new
  move. Each new move is asked once. A slip shows the move and its reason, you play it on the spot and the run goes on. A run with no slip
  finishes. After a run with a slip only the missed moves are asked again (each from one move before it), until each has been right once
  without help; then the question and the plan (the whole line is not run again). A move put right in the lesson takes no FSRS slip. The second look and tomorrow's review
  follow as before.
- **A lesson with one new move joins the next line's** (2026-12-25, `joinLesson`): when the next line in the list starts from the same
  place, both are taught as one lesson (the longer line's moves, question and plan) and both are learned at its end. The lesson says at its
  first move which lines it teaches, and the shorter lines' own question and plan are under "Show me" at its end.
- **A good move is not a miss** (2026-12-24, learning and spaced review alike, `js/openfair.js`): a legal move from
  memory that is not the line's, and is not already "your move in another line or opening", is looked at before it
  counts. The position right after it is in one of your lines for that side, or the engine gives it at most 5 points
  of winning chance less than the line's move (the app's one "Also good" rule, the same as a drill's) (7 when it leads into one of your lines a move later): no miss, the board
  goes back, "Also good. Your line plays another move here." and the same question again, the line's move unsaid. The
  engine is loaded when a move is first asked from memory and waited for about 1.5 s at most; off, not loaded or too
  slow: a miss, as before. A move once called good stays good for the visit. A good move after the line's move was shown is
  "Also good" too ("Now play the move of your line"), never "Not this". A wrong move played again is looked at once.
  The guided step asks the same (2026-12-25): there the line's move and arrow stay up and only the word changes.
- **Leaving a line keeps your place** (2026-12-24): the same line opened again the same day goes on at the same step
  and move (learning, from memory, the missed ones, the plan). Kept per line on this device (`js/resume.js`), dropped
  when the line is finished, when your openings are reset and after a day; "Start again" in the menu begins it anew.
- **A review's right move goes on by itself**, also after a wrong try. "Next" stays only where there is something to
  read: the note from your own game on a missed card.
- **Finishing** writes the `k-` marker and runs "ensure cards" for that piece: cards of the whole line
  that do not exist yet are created in the learning state. Existing cards are never touched.
- **Daily budget**: a new piece can be started while the cards created by learning today are under the
  limit (setting "New opening moves a day": 15, 25 default, 40), so one piece may overshoot by a few. The
  limit halves when 60+ cards are due now and is 0 at 120+ (no new piece can be started). Count in
  `S.meta.daily.newMoves` (replaces the unused `newCaro`). Messages: "Daily limit reached: 25 new moves
  today. More tomorrow." / "Review first: 7 due in this tree." (any due card in the tree blocks starting).
  After an opening is started over the limit stays the setting; only the young-opening cap (10 a day) is off
  while lines he knew before are left (2026-12-24, `2026-12-24-remembering-openings.md`; before, it was doubled).
  **Changed 2026-12-24: the budget paces only what Today's plan hands out.** Learning by hand (Openings, one opening, a line, "Learn this line,
  then spar it", "Learn the next one") is never stopped: not by due moves, the day's count, a young opening or a game tomorrow. Both
  pages keep the review as the main button and the next line as the quiet one. The messages above are gone (`learnBlock` removed).
- **What to learn next** (`treeNext`): `learnFirst` flags first (as now), then pieces ordered by how often
  your games (last 200, both colours) reached the position where the piece's new moves start, then
  `T.order`. The game counts are computed once per load and cached.
- The line page for a piece you have not learned says "Learn it" (not "Review it").

## Moving his progress over: "ensure cards" on every load

After the store is ready and after every `applyRep` (it can run late, in `decideUser` / `setupScreen`):
for each learned piece (`k-` item whose piece is in an active tree), each card of its whole line:
- exists → untouched (never overwrite: safe with a second device and with an older backup import);
- missing and `S.meta.cardsV !== 1` (first migration) → state from the `k-` item:
  `S = max(1, STEPS[step])` (step -1 → 1), `D = clamp(4 + lapses, 1, 10)` (deliberately below FSRS's
  default for cards never missed), `due = item.due`, `reps`, `lapses`, `learnedAt` from the item; a card in
  several pieces takes the weakest (lowest S, earliest due);
- missing afterwards (a learned piece whose line grew) → learning state, due tomorrow (no `at`).
Then `S.meta.cardsV = 1`. Expected for the private backup: 28 live learned pieces → about 105 cards, about 100 due
on day 1 (the budget is halved that day by design).

## Practice that counts

- **Real games** (`caroCheckGames`, once per game, games of the last 14 days): walk the game through the
  game's tree (`treeForGame`). At each of your moves where the position has cards in that tree: you played
  one of them → Good for that card if it is due now and `learnedAt < game end`; you played something else
  → Again for the line's card (due today) if `learnedAt < game end`, and the game page says
  "You left your line here: X (your line: Y)". His deviations keep feeding surprises.
- **Coach games**: the same rule, only in Exam mode (coached mode shows the book move). The tree is the one
  `treeForGame` picks after Black's first move (not the merged `slotBook`).
- **Sparring**: a due card played right → Good; a slip → Again (replaces `grade(it, false)` per line).

## Every place that uses the old line items (update all)

- Level/XP start count (line ~288: `caro2` count → learned pieces count, unchanged meaning).
- Today's Openings row (`treeDue`, `treeLearnedToday`, ~477-481): due cards across trees, new moves left.
- Openings hub cards (~1238) and the tree page rows: due cards and recall per piece (the product of R over its
  cards since 2026-12-24; before, the mean), and the lines he remembers.
- `learnedIndex` for sparring; `learnFirst` from coach games (~3775); `caroCheckGames` (~1553, no more
  `it.step = -1`); the deck prune (~237) must not drop `k-` markers.
- XP: a due card right first time 3; a new move learned 2 (reviews pay at least as much as learning).

## Test setup this part needs (done first, by the "lane 0" task)

`package.json` with `playwright` pinned as a dev dependency and `npm test` (node --test) / `npm run e2e`;
`tests/` (unit) and `e2e/` (Playwright: serve the repo on localhost, open `?dev`, load a backup through the
dev import); the dev import fix (fixes spec B5). `?dev` still loads Firebase from gstatic (network needed).
Hebrew: Playwright has no live translation, so every new string needs a static entry; this part owns
`js/i18n-he-cards.js` (wired in `js/i18n-he.js`).

## Acceptance tests

Unit (`npm test`):
1. Card ids are stable; the Caro-Kann's 1...c6 is one card shared by all its pieces; no id collisions in
   the five trees; orphans are excluded.
2. FSRS worked values above; intervals grow on Good; Again → 1 day; S and D stay in range; fuzz is
   deterministic.
3. "Ensure cards" on the private backup (path in env `CT_BACKUP`, skipped if absent): about 105 cards, none for
   the 4 removed pieces, never overwrites an existing card, idempotent on a second run.
4. The run builder covers every due registry card exactly once; runs start two own moves before the first
   due card.
5. Budget: 25 → 12 at 60 due → 0 at 120 due; `at`-pending cards excluded.
6. Game grading: a fixture game that leaves a learned card makes it due today; one played before
   `learnedAt` changes nothing; playing the other book move at a two-move position is Good.

Browser (`npm run e2e`, `?dev`, backup loaded):
7. The Openings review asks exactly the due-now cards; a slip on one card → retry with a hint → shown →
   asked again at the end; only that card's due becomes tomorrow.
8. Learning stops at the budget with the message; with Playwright's clock moved 31 minutes, the new cards
   are due again.
9. Phone (390×844) and computer (1280×900), English and Hebrew: no console errors, no horizontal scroll,
   no English sentence left on the new screens in Hebrew.
10. Named screenshots: `cards-tree`, `cards-run-ask`, `cards-slip`, `cards-end`, `cards-line`.

## Not in this part

The day planner (Part 2), lessons (Part 3), opening surprises (fixes lane A), adding surprise answers to the
tree as personal lines.
