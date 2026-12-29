# The coach's words in Play the coach

After a mistake the coach says at most two short sentences, then the demo on the board shows the line. `js/coachwords.js` (pure) writes them.

## The two boxes

"Why X doesn't work" (`coachWhy`, while the retry is open) says only what is wrong with X. It never names the better move. In order:

1. a mate missed or allowed, or a move that ends the game in a draw (stalemate, neither side can mate);
2. a win X missed, only as a hint: "There was something to win here: look at the captures and checks first." Said when the better move is a
   capture or a check, and what X loses is not nearly as large. It never says what there is to win;
3. material: a trapped or pinned piece, then a piece his answer simply takes (said before any fork that capture also makes), then a fork, else
   his first reply and what the line wins him;
4. what his best answer does that can be seen, and one positional fact;
5. else his best answer and how you stand, in one sentence (when the word is the same before and after, it says which way it moved).

"Why Y was better" (`coachBetter`, only after X is kept, blunders included) says what Y does (it defends the piece X left, else from
`explainBetter`), then what was wrong with X. A check is not said as a reason by itself, nor at all when X gave one too. A piece Y
keeps is told once.

## What counts as won or lost

- A loss is claimed only if his line is ahead by its ninth half-move and stays ahead; it is counted where the line is quiet.
- A count far above what the evaluation lost (more than two and a half pawns over) is cut back to the near part of the line.
- What happens after both moves is not blamed on X: an exchange the best line has too is taken out of the count (the queen for a rook either
  way, the same pawn either way). A rook the best line gives for a knight is not the same loss.
- A missed gain must still be there at the end of the best line, and X's line must not win it too.
- His capture that only takes back on the square X took on, or swaps a piece for one worth as much, is not called a piece taken. A recapture of yours counts only if it does not lose.
- His reply that also comes after the better move, hitting the same kind of piece, is not what X did.

## The positional facts

A fact is said only when it holds in the line after X and does not hold after the better move, in the same line length:
castling lost (queens on), a knight of his on an outpost, the pawn gone from in front of your king, a knight or bishop with no move, a pawn
isolated, backward or doubled (only one more of them than before), the bishop pair given up, his rook on your second rank or an open file (with at least eight pawns on the board), a passed pawn for him, both centre squares
his. It must appear by your second move and stay to the end of the line, and material must not be the story. Said "After X" when X itself does it,
else "In the line after X".

Two facts are about the move itself: a developed knight or bishop moved again while others wait (first ten moves), and queens traded while
material behind.

## Rules for changing it

- Every sentence is true on the board. If a rule can print a false one, change the rule. If nothing is provable, say less.
- Each fact has a position that shows it and a near miss that does not (`tests/coachwords.test.mjs`).
- Hebrew: `js/i18n-he-coach.js`; the sentences that end with what a line wins are frames in `js/i18n-he-facts.js`.

Game reviews and the other screens keep their own words (`js/explain.js`).
