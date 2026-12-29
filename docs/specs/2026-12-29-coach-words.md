# The coach's words in Play the coach

After a mistake the coach says at most two short sentences, then the demo on the board shows the line. `js/coachwords.js` (pure) writes them.

## The two boxes

"Why X doesn't work" (`coachWhy`, while the retry is open) says only what is wrong with X. It never names the better move. In order:

1. a mate missed or allowed, or a move that ends the game in a draw (stalemate, neither side can mate);
2. material: the point of his line, not every move (a trapped or pinned piece, a fork, a piece left to be taken, else his first reply and what
   the line wins him). A gain is claimed only if his line is ahead by its ninth half-move and stays ahead. If X also missed a bigger win, that
   comes first;
3. a win X missed;
4. what his best answer does that can be seen, and one positional fact;
5. else his best answer and how you stand, in one sentence (when the word is the same before and after, it says which way it moved).

"Why Y was better" (`coachBetter`, only after X is kept, blunders included) says what Y does (from `explainBetter`), then what was wrong with X.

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
