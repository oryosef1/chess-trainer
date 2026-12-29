# The coach's words in Play the coach

After a mistake the coach says at most two short sentences (and, below, one about a usual mistake), then the demo on the board shows the line. `js/coachwords.js` (pure) writes them.
`tests/coachcheck.mjs` checks them: a second reader with its own code that proves or refutes every sentence on the board.

## The two boxes

"Why X doesn't work" (`coachWhy`, while the retry is open) says only what is wrong with X. It never names the better move. In order:

1. a mate missed or allowed, or a move that ends the game in a draw (stalemate, neither side can mate);
2. a pawn of his that becomes a queen, and does not in the better line;
3. a win X missed, only as a hint: "There was something to win here: look at the captures and checks first." Said when the better move is a
   capture or a check, X did not take the same piece, and what X loses is not nearly as large. It never says what there is to win;
4. material his line wins: the tactic that starts it (a trapped or pinned piece, a piece he simply takes, a fork, a discovered attack), else his
   first reply; then what the line wins;
5. one positional fact, only when the line loses no material and X cost at most a pawn and a half;
6. what his best answer takes or attacks;
7. a quiet reason (below), then how you stand;
8. else his best answer and how you stand, in one sentence (when the word is the same before and after, it says which way it moved).

"Why Y was better" (`coachBetter`, only after X is kept) says what Y does, when that can be proved, then what was wrong with X. Beside
what Y wins or keeps safe: "g3 gives your king an escape square" (X allows a mate) and "It takes away his idea: Rxg2+ is no longer possible" (his
reply was there before X, costs a piece or more, and cannot be played after Y).

## His usual mistakes

A third sentence, after the reason: "This is one of your usual mistakes: Hanging pieces, 14 times in your last 40 games." (`js/usual.js`)

- Usual: one of the three weak spots Profile shows, made 5 times or more in his last 40 analyzed games. Under 10 games: nothing. The names and
  the counts are `js/stats.js`'s.
- The move's kind comes from the game review's classifier, run on the two searches the coach already made (no search is added). Said only for
  hanging pieces and ignored threats. On new games (the second shipped seed, 1447 moves) the coach's searches gave the review's kind 25 times in 26
  and 32 in 33 (one of the 32 is a smaller mistake for the review). Miscounted trades: 21 in 21 on the first sample but 55 in 65 on the new one, so
  they are not said. Tactics, missed wins, unpunished mistakes, slipped wins and endgame errors were under 95 in 100. A hanging piece is not named
  while a winning capture already stood against him (the review may call that an ignored threat). No kind said here names the better move.
- His weak spots are counted from the start of the game, in Today's idle slices: counted in the first stop they froze a slow phone for 1.4 s. A
  mistake made before they are ready is noted and nothing is said; the row at the end still counts it.
- Once a game per kind: in the box of the retry, or under "Why Y was better" when no retry came. Not in the exam while it plays, not against a bot.
- At the end (coached or exam) at most one row, "Hanging pieces: 2 times in this game", which opens the drill Profile opens; then "Practise it" is not
  offered as well. A move taken back counts.
- The unfinished game keeps what was said and made (`usual`); older versions ignore it. Coach games still count in no weak spot, stat or drill.

## What counts as won or lost

- Material is counted on the board at a quiet point of the line, against the start, within fourteen half-moves with X counted (up to four more
  while captures go on). Quiet: no check, no pawn about to queen, and no capture that wins something by exchange, for either side. A line that
  stops on the capture of a piece, with no answer shown, has no count; a pawn taken so is left out. What is given
  back later is not counted, and neither is a gain whose taker can itself be taken at the end.
- A count is named only when the evaluation bears it out (to about a pawn; wider when the game is already decided). Else it is not named.
- What also happens after the better move is not blamed on X.
- A tactic is named only when the line carries it out.
- "Can be taken" and "takes your X" need something won on that square by exchange: a guarded piece, or half of a trade, is not named.
- A win smaller than a piece that the evaluation does not show is not named: the other side takes it back.
- What the better line gives up as well (castling) is not blamed on X.
- His capture that only takes back what X took is not called a piece taken.

## The positional facts

Castling lost (queens on), a knight of his on an outpost, the pawn gone from in front of your king, his rook on your second rank, a passed pawn
for him, a pawn doubled or isolated, the bishop pair given up. A fact must be there by his second answer, stay to the end of the line, and be at
no point of the best line. Said "After X" when X itself does it, else "In the line after X".

## The quiet reasons

Said only where nothing above finds a reason, in place of "His best answer is ..., and after it you are ...". Two kinds.

An idea you missed, said by its kind and only in the retry box. A hint that needs a move attacking a piece must fit at least two legal moves.

- Something was to be won, and a quiet move starts it. The win is there by the eighth half-move of the best line and stays, and after the move
  played he still stands about equal or better: else what the move allows is the point. Not when the move played takes the same piece, and a win
  smaller than a piece must be in the evaluation.
- A move that gains time: it attacks a piece that has to move away. Not a king move, and not when the same move comes later in his line.
- A passed pawn of yours that reaches the sixth or seventh rank in the best line, and stays two ranks behind in the other.

What the line after X has against you, and the best line has at no point:

- He gives check twice with his queen on, and the checking piece is not taken. Only when the move costs two pawns or more.
- His passed pawn gets to his sixth or seventh rank; no pawn of his gets to that square in the best line.

Tried and left out, because true but not the reason in too many boxes: an open file for his rook, a pawn move in front of the king, a piece
with few moves, a knight or bishop that never leaves home, the queens traded while he is ahead. A missed pawn break fits a single move
nearly always, so a hint would give it away.

An extra short search for the boxes that stay plain, tried offline on 60 of them (the full engine, about 340,000 nodes a box: what he
threatens if you pass, before the move and after his answer, and the top three moves before the mistake): a rule on the threats printed 15
sentences, about 8 of them the real reason, and five or more pointed away from it (an ordinary recapture, a trade on offer). The top three
moves shared one purpose in 2 of 60. Too little for the wait and the risk; not built.

## Rules for changing it

- Every sentence is true on the board. If a rule can print a false one, change the rule. If nothing is provable, say less.
- A new kind of sentence needs its own proof in `tests/coachcheck.mjs`: a sentence the checker cannot read fails. The checker shares no code
  with `js/coachwords.js`, so do not make it agree by copying the rule.
- After a change run the checker over many positions from games, not only over `tests/coach-fixture.mjs` (built-in games and made-up boards):
  0 failures. Then read fresh boxes by eye: the checker proves that a sentence is true, not that it is the point.
- Each fact has a position that shows it and a near miss that does not (`tests/coachwords.test.mjs`).
- Hebrew: `js/i18n-he-coach.js`; the sentences that end with what a line wins are frames in `js/i18n-he-facts.js`.

Game reviews and the other screens keep their own words (`js/explain.js`).
