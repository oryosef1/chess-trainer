# A shared game carries its analysis

Date: 2027-01-01. Why: the owner, about what whoever gets a shared game sees: "it missing a lot of stuff". The link carries the moves, names and result, and labels only when a
switch is turned on. Everything the review knows stays behind.

| In the review | On the shared page before this |
|---|---|
| result and how it ended | the points only |
| accuracy of both players | missing |
| the graph with the mistakes on it | missing |
| counts of each label, both players | missing |
| key moments, one tap to the next | missing |
| labels on the moves and on the board | off unless switched on, never on the board |
| the eval and the eval bar | missing |
| the best move as an arrow, and its line | missing |
| one sentence on why a move was bad | missing |
| clocks, time control | missing |
| his own side lines | missing |

## Rules
1. **Nobody signs in and nothing is uploaded.** All of it is in the link after `#g=`. Every link already sent opens as before (format `1` is read for ever); this is format `2`.
2. **On by default.** The sheet's switch becomes "Include the analysis" (new pref `linkAna`, on unless turned off; the old `linkLabels` is no longer read). Off gives the plain
   game. The note says what whoever gets it will see. A game with no analysis yet says so in the sheet and shares the plain game.
3. **Short enough to send.** A 40-move game with its analysis is at most about 1,300 characters, and no link passes 6,000: side lines go first, then clocks, then the reply lines, and last
   the best lines. Measured over the seeds and the private backup, written down here.
4. **What the link carries:** the eval of every position (White's view, mate kept as mate), the label of every move, the accuracy of both (as the sharer's review shows it), the best line
   (up to 8 plies) wherever the played move was not the best, the line that punishes it (up to 8 plies) after an inaccuracy, mistake, miss or blunder, the clocks when the game has them, the time
   control, how it ended, and up to 6 of his own side lines (12 plies each).
5. **It is read by someone who is neither player.** No "you", "your" or "he": White and Black (or the names). Words in the reader's language (the page's own rule), made on the page from the
   moves and lines, never sent as text. Every claim is proved on the board by the line that is shown.
6. **A link can be written by hand.** Every line must be legal from its position, every number in range, else the part is dropped or the link refused as today. Names only as text.
7. The page still loads no app.js, no engine and no database.

## The page
- **Top:** the names, ratings, points and clocks beside the board as now. Above the move part: how it ended, the accuracy of both, the graph (tap it to go there; dots on mistakes, misses,
  blunders, great and brilliant moves).
- **On a move:** the label on the board's square as in the review, the eval bar, a chip with the move, its label and the eval. Then one or two sentences: for a bad move what it allows
  ("After 14...Qd6, White has Nb5, and wins a knight.") and the better move ("Better was Qb4."). The arrow is the better move. **Show line** plays the better line on the board, step by step,
  and "Back to the game" returns. For a good move: the label is enough.
- **The main button is "Next key moment"**: both players' mistakes, misses and blunders and great and brilliant moves, in order; after the last it goes back to the start. Opening the link shows the first
  position with the summary, so the button is the first thing to press.
- **Counts:** a small table, both players, under the moves. Side lines: under the move they leave, tappable.
- Lichess and Flip stay, quiet. Phone: board, buttons, text and the main button on the first screen at 390 x 844 and usable at 360 x 640. Computer: board left, the rest right, filling the screen as the
  review does. At most one main button. Same type sizes and colours as the review.
- A plain link (format 1, or the analysis switched off) looks as it does today.

## Proof
- Unit: pack/read round trip on every seed game with and without each part; a fuzz of cut and changed links (never throws, never shows an illegal move); the length table; format 1 fixtures from before
  this change still open the same; every sentence true on the board over all seed games (who wins what is checked by playing the line); Hebrew for every sentence.
- What the page shows equals what the review shows for the same game: accuracy, labels, counts, eval chip, best move (a test over the seeds).
- Browser: `e2e/gamelink.mjs` and `e2e/pgnshare.mjs`, phone and computer, both languages, light and dark.
