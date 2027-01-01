# Every lesson position and puzzle must be right and must teach its lesson (2026-12-31)

## What went wrong
The "Open files" lesson asked for ...Rdg8 in `Rn1r3r/1N1kn1Rp/4p1bB/3pP3/8/8/5PPP/6K1 b`. The move is best, but because a knight attacks the rook on d8 and the
rook can hit g7 while leaving. That is a tactic. The nine sets of `data/positional.json` were tagged by the shape of the best move ("a rook lands on a file
without his pawns", "a pawn attacks a pawn", "a piece attacks an isolated pawn"), and the shape is not the reason. All earlier checks asked "is the answer
the best move?" and "is the sentence true?". None asked "is this position about the lesson?".

## The rule: an item is shown only when it passes all five
1. **Right.** The stored answer is the engine's best or within 0.10 pawn of it (Stockfish, at least 2M nodes, MultiPV 4), and `accept` holds every move that is as good
   AND shows the same idea.
2. **About its lesson.** The idea is the point of the move: on the board and in the engine's line it does something concrete, not only the shape of the move (below).
3. **One clear answer to the question asked.** A quiet lesson's question names its idea ("Put a rook on the file that matters.", `CONCEPT_ASK` in `js/app.js`), not
   "find the best move". The lesson's move is the best or within 0.10, and every other move that answers the question as well is in `accept`. There is no minimum gap
   to moves that do not answer it: the app answers another good move with "X is good too. Now find the move this lesson is about." For tactics, the best move without
   the idea no longer wins.
4. **True and useful words.** Every sentence is true on the board and says what the idea does HERE (which square the rook enters, which pawn falls, what the knight hits),
   not a sentence that fits any position.
5. **Read by a fresh reader.** Someone who did not make the item reads the lesson's text, then the position, and says yes to: "Would a 1500 player who solved this
   have learned this lesson?" The yes is stored with a hash of the item. Changed item = hash differs = not shown until read again.

Also for every lesson set: at most one position per game, no two positions that differ by a few moves, both colours, easy to hard, and not lost or already
decided (win chance of the side to move between 25 and 90 before the move, unless the lesson is about converting).

## Quiet lessons: the counterfactual tests (all must hold)
- **Nothing is hanging.** Before the move, passing the turn loses the mover nothing (null move: his best capture or threat wins less than 1 point), the piece that moves is
  not attacked by something cheaper or undefended, and no capture or check for the mover is within 0.40 of the best move.
- **It is not a hit-and-run.** The best line wins no piece within 6 plies, and the move does not attack a queen, a rook or a loose piece at once. (Pressing on a weak PAWN is
  the idea of some lessons and is fine there.)
- **The idea carries it.** Per lesson:
  - openfile: the file is open, or half-open with a fixed target; before the move no rook of the mover controls it; a rook to another open file that is as good is accepted too; the engine's line uses
    the file (a rook enters, takes on it, or he has to answer on it).
  - rook7: his king is on the back rank or at least one pawn is attacked there; the rook is safe there; not a check that only chases.
  - outpost: no enemy pawn can ever attack the square, a pawn of the mover guards it (or it is in front of a weak pawn), it is on the 5th or 6th rank in the c-f files (b and g allowed when it
    hits something), minor pieces remain that make it matter, the knight does not win something at once.
  - break: the pawn attacks a pawn that is part of his pawn structure, and the line opens or closes the centre or a file for the mover's pieces; not a passed pawn running, not a pawn grab.
  - isolated: the target is truly isolated and cannot simply advance or be traded; the move attacks, blockades or ties his pieces to it; the king is not the real target.
  - chain: a real chain (at least two linked pawns, blocked), the base is the target.
  - storm: kings castled on opposite sides, queens on, the pawn move or line-opening is the attack.
  - develop: within the first 14 moves, development or castling is the reason, nothing is hanging.
  - simplify (the converting lesson): ahead by at least 2 points before the move, the trade is even, and it makes the win easier (his active piece or last hope goes off).
Counts: 12 to 24 positions per lesson. Fewer good ones beat more weak ones; a lesson with fewer than 8 is reported, not padded.

## Tactics lessons and puzzles (Lichess, 47,000)
- Right: at every solver move the stored move wins and the second best does not (or also wins and is accepted by the app's check).
- About its lesson: the motif is on the board in the solver's FIRST or SECOND move, found by code, and what is won comes from it. Lichess tags the whole line, so a "fork" can be a side
  detail on move 4. A lesson takes only puzzles whose motif is the point; general puzzle practice may keep the rest if they are right.
- Easy ones first: the lesson's worked example must show the motif in the first solver move, in at most 4 plies.

## Where the reading is kept
`tests/fixtures/review/<set>.json`: `{ "<item id>": { "h": "<hash>", "ok": true, "by": "<reader>", "note": "" } }`. `tools/lesson_gate.mjs` exports `itemHash(item)` (sha256 of the
canonical JSON of the item, first 16 hex) and the list of sets with how to read them; `tests/lessongate.test.mjs` fails when an item that the app shows has no matching yes, and for the
puzzles when a lesson can pick a puzzle outside the checked list. That is how it stays right: a new or changed item cannot be shipped unread.
