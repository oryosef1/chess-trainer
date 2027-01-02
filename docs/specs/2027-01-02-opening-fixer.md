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
- Recent games weigh strongly, since openings change within weeks: a game's weight halves every 21 days (never under 1 in 50).
- **Worth teaching**: not when the two newest visits were right (less than 1.5 points lost) (no wrong move), and not when it is one slip in 4 visits or more.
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
goes first. Depth 18 (a result under depth 14 is dropped), at most 50 positions tried a visit, the likeliest first (by the stored evaluations,
your lines and how often). The stored evaluations only point, they never judge. Measured on 430 games of one player, every possible
position checked: the rule of suspicion (2 games losing 4 points by the stored evaluations, 1 where your lines had the move, or 5 losing
2) names every real fault, and about half of what it names is no fault. For each: the three best moves, each move you played, your lines' moves; for a move to learn with no line, the
best answers to the replies your opponents played, three moves of yours deep. Kept by position (`fix-checks`, at most 400, merged between
devices entry by entry), with the engine's line after each move that can be shown (the best, your lines' moves, and any that gives up 3
points: 11 moves at most, about 230 bytes a position); a record without lines is made again, so nothing is searched twice; a new move in a known position is searched alone. A stopped check goes on next time. It waits while games are analysed, while the page is hidden and
while a board is open (a game against the computer, a lesson, a review, the analysis board), asks nothing more after an engine error
until the next visit, and does not try a position that came back too shallow again for 7 days.

## Teaching (one screen, then the lesson)

Text full of move names is hard to learn from, and a sentence that only names what the eye sees says nothing. So **the board plays the
moves by itself** (one each 700 ms; with reduced motion it jumps) and **stops only where there is something to say**: 2 to 4 stops, the start
and the end included. Next and Back go by stops. One sentence a stop, naming pieces ("your queen"), never moves or squares, with an arrow or a
marked square.

A stop in the middle is: a check; a mate threat; an attack on a piece that then falls or has to run; a piece lost; and the reason when there
is one ("Here your bishop can be taken.", "Your knight was guarding the pawn on the marked square.", "Now your bishop has no safe square.").
Developing, pushing, castling, taking back and the like are only played.

**When the move played loses something** (or leaves the worse game):
A. The move you keep playing, the most played of your wrong ones, drawn as an arrow: "You play this here: 4 of 5 games." ("You played this
   here once." for a single time). The board plays it and the answer; the last stop says what it cost or how the game stands.
B. "Find a better move." Your try, or "Show me". Another wrong move of yours gets its own answer first, then "See the right move". A move
   as good: "That is fine too."
C. "Right", and one sentence at most, only one tied to the punishment ("This stops what you just saw.", "This keeps your queen."), a proved
   gain ("This wins a pawn."), a threat ("This attacks your opponent's knight and threatens mate."), or your line's own note. A move that
   only brings a piece out gets nothing more than "Right". Then **one rule** at most, only where that mistake was proved. The move's name is
   shown once, small.

**When the move played loses nothing** and the game is still level or better after it (or there was something to win): the wrong line is not
played. "You played this. There was something better: something to win." (the last three words only when a win or a mate is proved), "Find
it", and then the **right** move's line is played the same way: what it threatens at once, and at the end what it wins, proved, or how the
game stands.

D. "Now the line": the line lesson (learn it, then from memory). Kind a: your line through this position, its moves from there put back
   to due. Kind b: a short line of your own is added with the replies your opponents played (as "Play X from now on" does: it is a normal
   line, listed under Your changes, removable, known to the review). Your lines are changed at the fault's own move and nowhere else: where
   the engine's line comes to a later move of yours, the new line stops before it. Then the move cards bring it back.

### What a sentence may claim (`js/openfixwhy.js`)

A sentence is one of three things, and no other:
- **on the board**: a capture, a check, a piece that can now be won, a guard that left;
- **proved against every reply**, not only the engine's line: material lost or won (`winsSurely`: every answer is played out), a trapped
  piece (every square it can go to is tried), "this stops/keeps" (no reply of your opponent surely wins anything after the right move);
- **about the shown moves, and saying so**, from the engine's search: "Nothing is lost in these moves, but your opponent comes out
  better.", "After these moves your opponent has the better game.", never a bare "you are worse".

A reason must also account for the loss: material is named only when it is half or more of the winning chances the move gives up (a pawn is
no reason for a move that loses the game). A loss the line shows but that a better defence could avoid is not claimed.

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
line forgotten, a gambit's price, old faults fading, the order, the first three moves, the stops (2 to 4, no move named, material
claimed only when proved and most of the loss), a move that loses nothing, the right move's line, what is not worth teaching, two devices merged. `e2e/openfix.mjs`: phone and computer, English and Hebrew. A
private run over real games (outside the repo): every fault shown confirmed at depth 22.
