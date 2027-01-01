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

## Choices made while building
- **A new page, `view.html`, for links with the analysis.** An installed older copy of the app keeps `game.html` and answers with it from its cache, and that old page cannot read format `2`.
  It does not hold `view.html`, so it asks the server, and the page's files are asked for by their release (`?v=`). Its styles are a file of their own (`css/gameview.css`), since the old copy
  would answer `css/game.css` from its cache too. Checked with a copy of version 113 installed: the new link opens in full. The release that ships this must raise the version. Plain links stay
  `game.html` and work everywhere; the new `game.html` opens format `2` as well. `tests/sharelink.test.mjs` holds the two pages equal.
- **Format `2`** is the same header and then one big number made of small ones, each in its own base (`js/gamelink.js`): a move is its place among the legal moves, an eval mostly a small
  difference from the one before, a clock a small difference from that player's last. No room is wasted on byte borders.
- **Sentences** (`js/sharetext.js`): what a bad move allows is said only when the shown reply line wins material (named by piece; "material" when mixed or promoted), ends in mate, or its
  first move threatens mate or attacks a piece (`threatFact`); else only the better move. "Better was X: it wins ..." only when the played line does not win as much. A `good` label with
  a better move: "The engine slightly preferred X." A move with no label but a searched best move (the analysis board): "The engine preferred X." Brilliant to book: the label alone.
- **Lines on the board** are named in the card (The better line / What follows / Another line tried here) with their moves, the ones played in bold. The eval chip in a shown line is that of best
  play from where the line starts.
- **The main button** is hidden in a game with no key moment, and reads "Back to the start" after the last one.
- **Counts** are the review's table (`TABLE`: forced moves are not counted), rows with a number.
- **What is left out:** accuracy when fewer than 9 moves in 10 have a label and both positions; the graph when half the positions or more have no eval; the eval bar and chip where there is none.
- **The analysis board** (`boardAna` in `js/shareana.js`): the evals and best lines of the positions searched there, its move labels and its variations; where its line starts with a stored game,
  that game's stored analysis for the shared moves; a game handed over whole goes as its stored analysis plus the board's variations. With nothing but an eval of the start position, it is a
  plain game. A position never searched has no eval.

## Link lengths (whole address, 2027-01-01)
| games | with the analysis: median / 90th / longest | without |
|---|---|---|
| 219 seed games | 756 / 1277 / 1828 | 252 / 332 / 416 |
| 581 seed games of the second profile | 785 / 1261 / 2404 | 258 / 340 / 490 |
| 15 games of the private backup | 570 / 946 / 1314 | 246 / 306 / 338 |

40-move games (39 to 41): longest 1,093.

## Proof
- Unit: pack/read round trip on every seed game with and without each part; a fuzz of cut and changed links (never throws, never shows an illegal move); the length table; format 1 fixtures from before
  this change still open the same; every sentence true on the board over all seed games (who wins what is checked by playing the line); Hebrew for every sentence.
- What the page shows equals what the review shows for the same game: accuracy, labels, counts, eval chip, best move (a test over the seeds).
- Browser: `e2e/gamelink.mjs` and `e2e/pgnshare.mjs`, phone and computer, both languages, light and dark.

## Trying moves on the shared page (version 115)
Why: the owner asked whether a side line can be tried there. It could not: the page only played the lines that were sent.
1. **Move a piece, by tap or by drag, for the side to move, at any position:** the game, a shown line or a side line. The game's own next move just steps on. Any other move starts (or goes on with)
   a line of the reader's own, shown in brackets under the move it leaves, like the sent ones, and tappable. Another move inside a line makes another line. A promotion asks for the piece.
2. **The engine answers.** The small engine is fetched only after the first move of the reader's own, never on opening the page; it runs on the device. The position then gets the eval bar, the eval chip and the best
   reply as an arrow. Until it is ready, or if it cannot run, the board still works and the page says so in a few words. Leaving the position stops the search.
   No label is given to a tried move unless it is the review's own rule on the same kind of search.
3. **The main button in a line is "Back to the game"**, to the move the line left. A quiet way to remove a line of the reader's own; sent lines cannot be removed.
4. **Kept on that device** for that link (small, capped, every storage error harmless), so a reload does not lose them. Nothing is uploaded. Lines sent and lines of the reader's own can be told apart.
5. **Every shared link works this way,** plain ones of format 1 too. "Share my lines" from this page is not part of this.
## Side lines in the review are kept
Lines tried in a game's review live in memory and are gone after a reload, so a game shared later went without them. They are stored on the device by game id (the moves only; labels and evals are made again),
at most 12 lines a game and the 100 games touched last, and come back in the review, in Share and in the PGN. Removing a line removes it from the store. Bad stored data is dropped, never an error.

## Choices made while building
- **The page's engine** is its own small wrapper (`js/pageengine.js`) of the one-thread lite engine, not the app's `js/engine.js` (which picks the full engine on computers and keeps marks on the device). Depth 18 or 2.5 s, the first
  number from depth 8; a position searched once is not searched again while the page is open. The first move of the reader's own costs 1.87 MB (`.wasm` 1,845,971 B, `.js` 28,230 B; about 1.2 MB compressed).
- **It cannot run:** "The engine can't run here. Moving pieces still works." The next move tries again. A worker whose `.wasm` never arrives says nothing, so it is given up after 60 s (8 s when the file does not answer a `HEAD`).
- **Which line a move is:** the next move of what is shown steps on; else a sent line that has it (its evals come from the link, no engine); else the reader's own line that has it; else a new one, beginning with the moves that led
  there from the game (those that are the game's own are left out). A sent line is never made longer.
- **Told apart:** a tag on the row ("Sent" / "Tried here") and a dashed edge for the reader's own. "Remove line" shows only in the reader's own; Esc is "Back to the game".
- **Kept:** localStorage, the moves only. The page: 12 lines a link, 20 links, 60 moves a line, by a hash of the link. The review: 12 lines, 100 games, 60 moves, on this device only (not in the account); a link still
  carries at most 6 side lines of 12 moves. After a reload a review line gets its label and eval
  again when the reader is on it; shared before that, it goes with its moves only.
- **A plain game** looks as it did until a move is tried; then the eval bar, the move's card and the two buttons.
- **No label** for a tried move: the review's labels need the app's own search settings.
