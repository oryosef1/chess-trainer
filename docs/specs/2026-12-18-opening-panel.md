# The opening panel (analysis board and game review)

Decided 2026-12-17, from a screenshot of the analysis board after 1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7 ("Bg7 is a
book move. A move from the opening book."): the panel should do more, for example tell the player what opening it
is. Find code by name, not line number.

## What it shows

While the position on the board is in the opening (any move up to the first non-book move, plus the one after it), a
small **Opening** block sits above the coach box on the analysis board and on the game review step:

1. **The name**: the longest named line that the moves so far match, from `data/openings.json` (lichess chess-openings,
   CC0, already loaded by `loadOpenings`), e.g. "Sicilian Defence: Accelerated Dragon". ECO code in small type. Names stay
   names in Hebrew (`data-notr`).
2. **Your repertoire**, when the position is in one of the player's active trees (`activeTrees()`; the profile's own,
   so the second profile sees his):
   - "In your Accelerated Dragon · {line name}" (the tree's name and the deepest piece whose moves contain the position),
   - if it is the player's side to move: "Your move here: {san}" (the tree's move), with the tree's `why` for it in one
     line; if it is the opponent's: "He usually plays {san}" for the tree's expected replies (at most 3),
   - a button **Practise this line** that opens that piece's line screen.
3. **Out of book**: at the first move that leaves the player's tree, "You left your {tree name} here: your line plays
   {san}" (when the player made the move) or "{san} is not in your prep: {the tree's nearest answer, if any}" (when the
   opponent did). On the review step of a real game this is the key line: where the game left the preparation.
4. **Your games**: "You reached this position in {n} games: {w} wins, {d} draws, {l} losses" from the player's own games
   (positions compared by FEN without the move counters, the first 30 plies of each game), shown when n ≥ 2. A tap lists
   them (opponent, date, result) and opens one.

After the panel's moves have passed (out of the opening), the block collapses to the name only, one line.

## Rules

- Pure helpers in a new `js/opening.js` (no DOM): `nameOf(moves, openings)`, `repAt(trees, moves)` →
  {tree, piece, ourMove, replies} | null, `leftAt(trees, moves)` → the ply where the moves leave every tree and the
  tree's move there, `seenIn(games, fen)` → {n, w, d, l, ids}. The app renders them.
- English and Hebrew for every string; masked moves (`mask()`); names and line names in `data-notr` (line names already
  have Hebrew in the tree files where they exist; use those).
- Works on phone 390 px and on the 3440 monitor's side panel; no horizontal scroll; the block never pushes the board.
- No network: everything is local data.

## Acceptance tests

Unit (`tests/opening.test.mjs`): the name for the screenshot's moves is the Accelerated Dragon line; `repAt` finds the owner's
Dragon tree and its move at several depths, and the second profile's tree for the second profile; `leftAt` finds the first deviation in a real game
from the backup (`CT_BACKUP`) that left the tree, and returns null for a game that stayed in book to the end; `seenIn`
counts correctly on a fixture of three games through one position.
E2E (`e2e/opening.mjs`, phone and computer, English and Hebrew): the analysis board after the screenshot's moves shows
the name, "In your Accelerated Dragon", the player's next move and Practise this line (which opens the line screen); a
move out of the tree shows the out-of-book line; the review step of a backup game that left the tree shows where; no
console errors, no English in the Hebrew sweep, no horizontal scroll. Shots `opening-panel-phone|computer[-he]`.
