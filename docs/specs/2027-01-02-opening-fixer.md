# The opening fixer: what your games get wrong, and the right move

The app reads your games, finds the openings and lines you play wrong, and teaches the right moves. It uses what is there: By opening
(2027-01-01-games-by-opening.md), your own lines (2026-12-27-own-openings.md), the line lesson and the move cards (2026-12-16-move-cards.md).
No second scheduler, no second lesson screen. Modules: `js/openfix.js` (the rules, pure), `js/openfixcheck.js` (the engine's check),
`js/openfixwhy.js` (why a move is wrong), `js/fixui.js` (the screens).

## What is found

Every position with you to move in the first 15 moves of your games, joined by position (move orders together). Coach and bot games are
left out; a game with a void result counts for its moves, not for its score (as By opening does). A game counts once per position.

A move is judged only after a check **from the same position**: the best search and the played move searched alone, to the same depth
(never two neighbouring positions: the stored quick evaluations blame good moves). Nothing unchecked is shown.

- The yardstick: the move of your lines where you have one there (so a gambit is not blamed for its price), else the engine's best.
  A move of your lines is never a mistake.
- **Costly**: 7 points of winning chances or more under the yardstick. **Smaller**: 4 points or more.
- In your **first 3 moves** a loss under 7 points does not count at all: another sound opening is a choice, not a mistake. That case
  belongs to the first-choice note (c).
- A **fault**: a position where (1) 2 or more games have a costly move, or (2) 1 game has one and your lines had the move there, or
  (3) 5 or more games have a smaller or costly one.
- Recent games weigh strongly, since openings change within weeks: a game's weight halves every 21 days (never under 1 in 50). A fault
  with no bad move in the last 10 games that reached the position is gone.
- A way you stopped playing is not taught: if at an earlier point on the road there your last 10 games never chose that road (your own move),
  the faults further on are gone, until you play it again.
- Order: what you **keep** getting wrong first: positions gone wrong in 2 or more games, then the single ones. Within each, the chances
  lost, added over the games (each with its weight), one game counting for at most 12 points: one disaster does not outrank a habit.

Three kinds:
- **a. Your lines have the move** and it was forgotten or not learned yet.
- **b. No line there.** The move to learn: among the engine's three best and the moves you played, one within 0.30 pawns of the best that
  you already play (here, or elsewhere in your lines), else the best.
- **c. The first choice.** You learned an opening for a first move (your answer to 1.e4, or your own first move), and of your last 20
  games there (15 at least), 30% or more went otherwise and scored under 50%. Said once, with the numbers.

## The check

In the background, on the device, once the analysis of your games is done: the engine's queue for background work, so any screen's search
goes first. Depth 18 (a result under depth 14 is dropped), at most 50 positions a visit, the likeliest first (by the stored evaluations,
your lines and how often). The stored evaluations only point, they never judge. Measured on 430 games of one player, every possible
position checked: the rule of suspicion (2 games losing 4 points by the stored evaluations, 1 where your lines had the move, or 5 losing
2) names every real fault, and about half of what it names is no fault. For each: the three best moves, each move you played, your lines' moves; for a move to learn with no line, the
best answers to the replies your opponents played, three moves of yours deep. Kept by position (`fix-checks`, at most 400, merged between
devices entry by entry), with the engine's line after each move that can be shown (the best, your lines' moves, and any that gives up 3
points: 11 moves at most, about 230 bytes a position); a record without lines is made again, so nothing is searched twice; a new move in a known position is searched alone. A stopped check goes on next time.

## Teaching (one screen, then the lesson)

A. **The move you keep playing**: of your wrong moves there, the most played. "You play Nc6 here: 4 of 5 games." It is played on the
   board, then the answer that punishes it, a move a tap (Next move, Previous move, the arrow keys), 2 to 5 moves of the answer (up to 7
   when the fifth leaves a trade half made), and why, in a sentence or two (the cause, then what is gone).
B. **"Find a better move."** Your try, or "Show me". Another wrong move of yours gets its own answer first ("Not this. You played dxc4
   here once.", the moves, the sentence), then "See the right move". A move as good: "That is fine too."
C. **Why the move is better**, one sentence, the first of: it stops the very answer of A ("Re1 stops Nxe5."); the words your line has for it
   (3 words or more); it keeps the piece the wrong move lost ("d4 keeps your queen."); what it does on the board. Nothing rather than an
   empty sentence.
D. "Now the line": the line lesson (learn it, then from memory). Kind a: your line through this position, its moves from there put back
   to due. Kind b: a short line of your own is added with the replies your opponents played (as "Play X from now on" does: it is a normal
   line, listed under Your changes, removable, known to the review). Then the move cards bring it back.

### Where the reasons come from (`js/openfixwhy.js`)

Only what is proved on the line the check kept: the review's causes (`js/coachwords.js`), else what the answer wins or the win that was
missed (`js/explain.js` wrongWhy). A hint ("there was something to win here") is no reason of its own. Where nothing names a cause, the
material that is gone ("You are a pawn down."), else the line is shown and one plain sentence says how the game stands after it against
how it stood with the right move ("The material stays even, but your opponent comes out with the better game."), never a bare "you are
worse".

## Where

- **Openings**, on top: "From your games: 5 things to fix", the first named in a sentence with its move ("After 1...a6. You played Qg4
  here 3 times."), **Fix the first one**, and quietly **All 5**.
  The page's own review button becomes the quiet row below.
- **The list** (`#fixes`): by opening; each row the position, how often, and its state.
- **Today**: the openings part starts with one fix a day, before new lines (counted in its minutes).
- **Game review**: on a move that repeats a known fault: "The 3rd time in this position", a link to the fix.
- **An opening's page in By opening**: its checked faults, instead of the plain repeated mistake.
- Nothing yet: "Nothing repeats yet. Play on: I look after every game." While checking: "I am checking your games."

## Did it help

The fix is noted (`fix-log`: the position, the move, the day). Later games that reach the position are counted: "Since you learned it:
right 3 of 3 times". A move that loses 4 points or more after the fix puts the card back to due (once for that game) and the fix back on the list.

## Proof

Unit tests (`tests/openfix*.test.mjs`) for every rule above: a good move never blamed, transposition, three different wrong moves, your
line forgotten, a gambit's price, old faults fading, the order, the first three moves, the reasons and the standing sentence, two devices
merged. `e2e/openfix.mjs`: phone and computer, English and Hebrew. A
private run over real games (outside the repo): every fault shown confirmed at depth 22.
