# Structure of the week

The goal: understand positional chess and pawn structures. One structure is taught over seven short days
(about 25 minutes each). There are six, taught in this order:

1. **The Open Sicilian** (`sicilian`): White has a pawn on e4 and no d-pawn, Black has no c-pawn and a pawn
   on d6 with e6, e5 or g6. He meets it from both sides (English Attack as White, Dragon and Najdorf as
   Black). Only for a profile with a Sicilian tree switched on.
2. **The isolated pawn** (`iqp`): a pawn on d4 with no c- or e-pawn beside it, or the same for Black on d5.
   For every profile: it comes from many openings, so everybody meets it, with it and against it. The point:
   the pawn is strong while pieces are on the board (space, e5 or c5, open files, the d5 push, the attack)
   and weak once they are swapped (the square in front of it, it needs piece defence).
3. **The Caro-Kann pawns** (`caro`): White has a pawn on d4 and no e-pawn, Black has no d-pawn and has pawns
   on e6 and c6 (or c7, the same structure one move earlier). For every profile: it comes from the Caro-Kann
   and the Scandinavian. The point: White has more room, a knight on e5, and the c4 and d5 pushes; Black has
   no weakness, frees himself with c5 or e5, swaps a pair of minor pieces and gets the light bishop out
   before e6 (or to b7).
4. **The pawn chain** (`chain`): White has pawns on d4 and e5, Black on d5 and e6 (a c-pawn may be at home,
   on c3, c5 or c6, or gone). For every profile: it comes from the French Advance and the Caro-Kann Advance, and
   he plays the Caro-Kann. The point: each chain points to the side where that player has room (White the king
   side, Black the queen side); a chain is attacked at its base (c5 against d4) or at its front (f6 against e5),
   and White has f5 against e6; Black's light bishop is shut in unless it gets out before e6; the f5 and f4
   squares for a knight; what changes when the chain is broken up.
5. **The Dragon and Najdorf pawns** (`sicblack`): the Open Sicilian again, from Black's side only, with the
   same rule for who gets it and none of the first course's positions. The point: the g7 bishop's long line;
   the c-file, a knight on c4 and the rook for the c3 knight; the d5 break; after e5 the d5 square is guarded
   by pieces only; b5 and b4; what to do when White's g and h pawns arrive first.
6. **The Carlsbad pawns** (`carlsbad`): White has pawns on d4 and e3 (or e2) and no c-pawn, Black has pawns on
   d5 and c6 and no e-pawn (the Queen's Gambit Exchange and its relatives). For every profile. The point: the
   c-file is White's road and the e-file Black's; White's minority attack (b4, b5, take on c6) leaves a pawn no
   pawn can guard; the knight on e5 and the king side; White's other plan, f3 and e4; Black's knight on e4, b5
   with a knight to c4, king-side play, and stopping b5.

## The seven days

| Day | What | Screen it reuses |
|---|---|---|
| 1 Read the pawns | The bare pawns, then one fact at a time with arrows and marked squares, then 4 questions | the board |
| 2 A master game | Guess the moves (Sicilian: White; isolated pawn: the side that has it; Dragon and Najdorf: Black; the others: White) | the Master games screen |
| 3 Two master games | The other side; both games are Black wins (isolated pawn: Black plays against it; the others: Black) | the Master games screen |
| 4 Your own games | His positions where the plan matters: pick a plan out of three, then the move, then why. The Dragon and Najdorf and the Carlsbad use positions from master games, with the players named, and the day is called so. Up to 2 are replaced by positions from his last 60 days (below) | the board |
| 5 Play it out, side one | A set position against the bot, goal in one line | Play it out |
| 6 Play it out, side two | The same from the other side (Dragon and Najdorf: Black again, day 5 the Dragon pawns, day 6 the Najdorf pawns) | Play it out |
| 7 Check | 8 new positions, no hints. A miss goes into the review deck. Up to 3 of the 8 are from his own games (below) | the board, the existing scheduling |

Goals of days 5 and 6 (`judgeGoal` in `js/struct.js`): `outpost` (a knight stays on a square nothing small can
take it from), `break` (the pawn push happens and he is not worse two moves later), `blockade` (a piece stays
on the square in front of the pawn for three of his turns, or he takes the pawn and is clearly fine).
A goal is judged only in a quiet position: not while he is in check, and not while he can still take back, without
losing material, on the square where the bot has just taken. A lost position is called at once.

## More than one structure

- The current structure is the first one of the profile not finished (`currentId`). When its seven days are
  done the next one starts on a later date: there is one new day per calendar date across all structures.
- Misses of the day-7 check come back for every structure together, also while the next one runs.
- When all are finished the page says so in one line and lists each one to do again. Today then has no
  structure entry except due reviews.

## The master games

The annotated master games (`data/models.json`, `#models`) come up with their structure.

- **Which belong.** `MODEL_STRUCTS` (`js/struct.js`) says for each kind of master game which structures it may belong
  to; the big centre belongs to none, opposite-side castling only to the Sicilian two. A new kind fails the tests
  until it has a line. A game then belongs to a structure only when those pawns stand on its board by the same
  definition and for the same stretch as in his own games ("His games"). So a structure may have none.
- **On the structure's page** one row "Master games with these pawns, N of M played" opens the next one not played
  (all played: the first). `#structure` also keeps the row to all of them.
- **After the week.** The finished structure's next game not played is suggested until the next structure's first
  day is done: on the day of finishing it is the page's one main button, after that a quiet row above the days.
  The finished structure's own page has it as its main button, and with every structure finished `#structure` does.
  It is never a condition for anything. Today does not have it: it would make the plan longer.
- **On an opening's page** (`#caro`, `#dragon`, `#najdorf`, `#white`, `#evans`) a kind with a `tree` (`MODEL_KINDS`,
  `js/app.js`) is offered in one quiet row, "Master games in this opening, N of M played" (`mastersRow`): the next one not
  played, and it closes back to that page. Games the page's side won come first. On a page that already has its 12 actions, the row is the first thing under More. Only a game that follows one of the page's lines for six moves or more is
  offered (`reachesTree`, `js/spar.js`); `tests/models.test.mjs` holds every such game to it. Progress is kept by the
  game's place in `data/models.json`, so games are only ever added at the end.
- A game opened from a structure's page (`#model-<i>-week`, `#model-<i>-<id>`) closes and ends back on that page.

## His games

The course is tied to the games he plays (`js/gamestruct.js`, pure; the board definitions are the ones of
`tools/check_struct.py`, and `tests/gamestruct.test.mjs` holds the two together on the positions of the data files).

**When a game had a structure.** The board matched after at least 8 half-moves in a row (4 moves of each side),
starting before the endgame (6 or fewer queens, rooks, bishops and knights left on the board). One half-move out
between two matches is an exchange being answered and does not break the stay. If several stood, the longest one
(the isolated pawn first at a tie). The Open Sicilian is `sicilian` when he had White and `sicblack` when he had
Black, and neither without a Sicilian (`idsFor`). Why 8: on the 803 games shipped with the app the number of games
found falls smoothly (at least 4 half-moves: 279, 6: 234, 8: 202, 10: 177, 12: 153, 16: 118), so the data has no
natural break. 8 is a judgement: 4 moves of each side is long enough for a plan to be played in it.

**At the end of a game review** (`js/keyrevui.js`), one quiet link under "Remember this": "Pawns: <structure> (you
had it | he had it).", one plan sentence for his side and, when the board proves it, one sentence of what he did.
It links to `#structure-<id>`. No structure: nothing. The screen keeps to 40 words and to what fits above the
buttons: what does not fit is left out, the fact first, then the plan. It is on the end screen only, so a review
with no key moment (it starts and ends on its first screen) does not show it, and neither does the full game.

- Every plan sentence is one the course teaches, shortened, and leans only on what the definition guarantees
  (or asks the board: a knight plan needs his knight, the b4-b5 plan his b-pawn).
- A fact is only said for something the board alone proves: he pushed the break, or his knight reached the square
  safe from knight, bishop and pawn, or his piece stood in front of the isolated pawn, for 3 of his turns.
  Nothing is said about what he did not do, and nothing about why the game was won or lost.

**On the structure's page**, one row "Your games with it: N / The last 60 days" (no row when N is 0) opens
`#structure-<id>-games`: the same day-by-day rows as the Games list, each opening its review. The games are
scanned only when this page asks, in slices of about 10 ms with the page free between them, and each game's
answer is kept for the session.

## His positions on the practice days

Days 4 and 7 use moments from his own games with the week's structure (`js/ownstruct.js`, pure): the position,
his move, and the moves the review or the game check had already stored as good (`g.ev`). No engine is ever
started to find one (only to judge a move of his that the stored answers do not name, below).

**Every such position is about the structure, not about tactics.** Most mistakes in a game are tactical or
defensive, so a mistake is not what picks a position: every move he made with the structure on the board is looked
at, the ones he got right too. A position qualifies when all of this holds:

- the game is from the last 60 days and had this week's structure (as above);
- he was to move, the structure was on the board at that moment, and the analysis of the position before and after
  is stored;
- the game is open: 25 to 75 winning chances for him;
- it is quiet (`quiet()`): not in check; no exchange under way; no piece or pawn either side can win by taking it;
  no mate in one and no mate threat; the stored best line ends with the material it began with; no threat found in
  the stored "what if he passed" search (`g.thr`, where the game check looked);
- a move within 3 points of the best is **a move of the plan the structure's lesson teaches** (`PLAN_MOVES`: a
  pawn break, a piece to its square, a rook to its file, a trade the lesson wants), and it is no check and takes
  nothing back.

Right answers are the plan move (first: it is the one shown), the stored best, and the move he played when the
analysis of the next position shows it cost 3 points or less. The other stored lines of the quick search are not
listed (checked against a deep search, they were the ones that fell short): any other move is judged by the engine
when he plays it.

**The sentence after the answer** says what the plan move does, in the lesson's words ("Rc1 puts a rook on the
c-file, its open road."), and that one sentence is all there is: the move he played in the game is kept with the
position (it is a wrong answer, see below) and not said. Each sentence is tied to a test of the board, so it is true
whenever it is shown; a move the lesson has no words for is not asked. Every sentence has its Hebrew.

Limits of the rule: the lines are the ones stored by a quick search, so a deep tactic can slip through, and "good"
means within 3 points by that search (measured with a deep search, about 1 shown move in 50 is 5 or 6 behind).
A structure whose games hold no such position uses its set positions only.

**A move as good as the best is never marked wrong.** The stored analysis often holds one line, so another good move
is not in it. In these positions (days 4 and 7, and their later reviews) a move that is neither a stored right
answer nor the one he played is judged by the engine before anything is said, scored or added to the review: the
position after his move and the one after the stored best are each searched with 150,000 nodes (`judgeOwnMove`), and
his is right when it is within 3 points. "Checking your move…" shows when this takes a moment. When it is right:
it counts, with "Yes, that works too. The engine's first choice is <best>." The move he played in the game is
wrong without a search. If the engine fails, answers nothing or takes more than 10 seconds, his move is not called
wrong: "Couldn't check that move." with the better move, not counted in the day's score (7 of 7, not of 8), no
review item, and a review that was due stays due. Leaving the step during the check records nothing. The written
positions of the days are judged as before, by their listed answers.

**How many.** Day 4: up to 2 of its positions. Day 7: up to 3 of its 8. Each takes the place of one hand-written
position (the last ones); with none the day is as before. The newest games first, one position per game (the one he
got most wrong), and no position twice in a week (also not one the hand-written days show).

**The exercise** is the find-the-move step of those days: the same look, "From your game against <name>" above
the buttons (nothing when the game has no name), and the sentences above with the answer. Day 4 asks only the move
for his own positions: there is no written plan to choose for them.

**Positions an earlier rule picked do not come back.** Each kept position carries the number of the rule that picked it
(`rv`, `OWN_RULE` in `js/struct.js`; raise it when a change of the rule makes older positions wrong). One without it
(or with an older one) is left out of a kept day, so the day looks again when nothing is left, and its missed item is
not due for review (the week page, Today, the review). The stored items are not deleted: an older device that sends
them again changes nothing. One exception: a day he had begun (his place in it is kept on this device for a day) goes
on with the same positions to its end, so the count in its header holds; a miss there adds no review. Days done and
his answers on the set positions are not touched.

**When they are looked for.** Only when day 4 or 7 is opened, in slices of about 12 ms, so Today never waits for
it. What is found (also nothing) is kept with the date the day started
(`S.meta.struct[<id>].own = { d4, d7: { date, items } }`), so a day begun does not change. A missed one in the
check goes into the review deck with its position kept in the item (`pos`), so it comes back after the game
itself is gone.

## Which game to review

When Today's next step is a review and several games wait (`reviewPick` in `js/day.js`):

1. A game just played (it ended less than an hour ago) comes first, as before: he remembers it best.
2. Else the newest waiting game that had this week's structure, with one line in place of the "Why" line:
   "Has this week's structure: <name>".
3. Else the newest, as before.

It changes which game, never the steps or their number. With one game waiting, or all seven days of every
structure done, Today says nothing about it. The Games page keeps its own order (the newest).

## Screens

`#structure`: the current structure's seven days with what is done, one main button that starts the next day
(or the due reviews), one line of why, and below it a quiet list of the finished structures.
`#structure-d<n>` opens a day of the current one, `#structure-review` the due misses, `#structure-<id>` and
`#structure-<id>-d<n>` a structure by name, `#structure-<id>-games` his games with it. The ways in: the Structures tile on the Learn page ("N of 7
done"), a row in the Lessons group, and on Today the structure's day or review is the first entry of the
second learning block, with the structure's name in the "This week" line.

## Data

- `data/struct-<id>.json`: every position, game and sentence of one structure. A new structure is a new file
  of the same shape, one entry in `STRUCTS` (`js/struct.js`), its names and day titles in `PER`
  (`js/structtext.js`), its board definition in `tools/check_struct.py`, its Hebrew in
  `js/i18n-he-struct.js`, the file in `sw.js` and its source in `LICENSES.md`.
- Master games are real games from the Lichess broadcast database (CC BY-SA 4.0), with the source link kept
  per game. His own positions come from his games.
- Progress: `S.meta.struct[<id>] = { d1..d7: date of the first finish, n: days finished (only grows),
  best: best check score, last: date, own }` (own: the day's own positions, see above). The date is the one the day was started on: a day begun before
  midnight and finished after it leaves the new date its own day. Every field can be merged between two devices on its own.
- Check misses: deck items `{ id: 'st-<id>-<k>', kind: 'struct' }`, scheduled by `js/srs.js`. A miss of one of his
  own positions has the key `own-<game>-<ply>` and keeps the position in `pos`.

## Truth

`tools/check_struct.py` reads every data file and checks every claim it can: legal moves, the structure of
each practice position, squares and attacks named in facts, the master move and every accepted move against
Stockfish at depth 22, the right plan clearly ahead of the wrong ones (at least 0.7 pawns, or 8 points of
winning chances), no two positions equal up to mirror or colour swap, also across files. Results are cached
in `tools/check_struct_cache.json`, so a rerun only searches what changed (`--only <id>` for one file). The
tool cannot tell whether an explanation is true: every sentence is also read against its board by hand.
