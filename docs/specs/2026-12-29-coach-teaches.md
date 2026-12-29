# Play the coach teaches the lines you don't know (2026-12-29)

A line of your repertoire that you meet in a coached game and don't know is taught there, and counts as learned as if you had done its
lesson in Openings. Code: `coachGame` in `js/app.js`, the pure parts in `js/coachteach.js`.

## When a move is taught

- Coached mode, your turn, the position is in your repertoire, and none of the right moves there is one you know. "Known" is the lesson's
  meaning: it has a move card, or it is in a learned line, in any active tree of that colour (`knownOf`). A line you reset counts as not known.
- The line taught is any line of your colour that passes through the position, at that point of the line, whatever move order the game came by
  (as the book itself is matched). Among several: one none of whose earlier moves of yours was passed by without a card, then one you met before
  and did not learn, then one whose earlier lines are learned, then the repertoire's order. `joinLesson` widens it as in Openings (a lesson of
  one new move goes on into the next line).
- You see "New move: 7...d6.", a green arrow and the reason the lesson gives for that move, and you play it. The clock waits.
- A move of the line you already know is yours to find.
- The engine then plays the rest of that line. Choosing its own book move, it keeps to a line's own move order when one of the replies does.

## Learned

When no move of yours is left in the line (the opponent may still have its last one to play, and you may leave before it) it is marked exactly as the lesson marks it: both call `keepLearned` (the `k-<id>` marker, the move
cards, the day count, XP), for the line and for the shorter lines wholly contained in it. The coach says "Line learned: <name>. Its new moves
are due for review within 30 minutes.", then the plan, and the game goes on. That turn asks no threat question (one thing a turn).
A line is marked only when every move of yours in it has a card: known before, or taught or played in this game. Where another
move order passed one of its moves by, it is not marked: the cards are kept and the line goes first in the openings queue. When your
repertoire goes on into a longer line, its next move is shown at the same time, with its reason above those two. The end screen lists the lines learned in the game; "Lines you
met that you haven't learned yet" lists only the rest. There is no limit on lines per day.

## Leaving early

The game leaves the line (you keep another move, resign, close the app, or play another of your moves): the line is not marked. Each move you
were shown and played keeps its card (`keepTaught`), and the line goes first in the openings queue. Why keep them: the card model already
holds cards for a line that is not learned (they are reviewed like any other, `ensureCards` never deletes them), so the lesson simply starts
after them, and nothing you were not shown is ever asked. Saving nothing would throw the work away whenever the app is closed.

"Continue it" keeps the line being taught (`teach` and `learned` in the saved game).

## Show me a move

After the book, up to your move 15, the ⋯ menu has "Show me a move", for when you have no idea what to do. It shows the engine's best move
("Best move: Nf3." and a green arrow) with one sentence: what the move does when the board proves it (`explainBetter`), else only how you
stand. Play it or anything else: the move you make there gets no blunder stop, no mistake note and no danger check, and the clock waits
until you have moved. That move is also not one of the end screen's "biggest swings". It is a menu row and not a button beside "Resign…", which is already the page's quiet button (the UI plan's one main
and one quiet).

## Unchanged

Exam mode, games against a person's bot, a player with no repertoire, and the danger check of "Every move" (the menu choice "Questions during the game"; none on book moves). A
taught move is never called a blunder or a mistake. When the engine does not answer after a taught move, Retry shows the move again.

## Tests

`tests/coachteach.test.mjs`; `tests/coachteach-sim.test.mjs` (games against every set of lines, other move orders included: each turn whose book
moves are all new is taught); `e2e/coachteach.mjs` (the whole line, the same cards and marker as the lesson, leaving early, a reload, another
move order, an engine failure, the learned message, "Show me a move", Black).
