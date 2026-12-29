# The starter repertoire (2026-12-22)

For a new user at about 1000 (and later anyone who buys the app): an opening repertoire that is simple, principled, low in theory and easy to
play at 800 to 1400, checked move by move with Stockfish. The owner's own trees (`js/white.js`, `js/dragon.js` and the others) and the second profile's stay as they are.

## What it is

Three trees, 61 lines: `js/starter-white.js` (White with 1.e4, 42 lines), `js/starter-black.js` (Black against 1.e4, 11; against 1.d4 and the rest, 8).
A line is 8 to 12 moves deep, except the short lines (5 to 7 moves, both sections below); the first piece of each tree is the start (3 moves). Every group has a plan in plain words (what to aim for, the typical tactic,
the typical mistake), every line has a quiz on its key decision (the wrong options are real mistakes, checked) and a plan question; eight lines have a trap
card, each only where the line really arises.

| Tree | Lines |
|---|---|
| White, 1.e4 | The Italian (3.Bc4): Giuoco Piano with c3 and d4 (7.Bd2, and 7...Nxe4 with Bxb4 and Bxf7+), 4...d6; 3...d6 with **Legal's mate**; 3...Nd4 with the **Blackburne Shilling**; the Two Knights with the calm 4.d3 (4...Bc5, and 4...d5 with Nxe5). The Petrov (6.Bd3, then 7.O-O and 8.c4) with the **queen trap** (3...Nxe4? 4.Qe2). The Philidor (3.d4). The Alapin against the Sicilian (2...d5, 2...Nf6). The Advance against the French (5...Qb6, 5...Bd7) and the Caro-Kann. The Scandinavian (2...Qxd5 3.Nc3 Qa5, 2...Nf6). |
| Black vs 1.e4 | The Two Knights Defence (3...Nf6): 4.Ng5 d5 5.exd5 Na5 with the **Fried Liver danger**, 4.d3 Bc5, 4.d4 exd4 5.e5, 4.Nc3 Nxe4. The Berlin against the Ruy Lopez. The Scotch (4...Nf6, 5.Nc3 Bb4 and 5.Nxc6). The King's Gambit (2...exf4 3.Nf3 d5). The Bishop's Opening (2.Bc4 Nf6 3.d3 c6). **Scholar's mate** (2.Qh5 Nc6 3.Bc4 g6). |
| Black vs 1.d4 | The Queen's Gambit Declined: the Tartakower (2.c4 e6 ... 7.Bh4 b6), the Exchange, 3.Nf3. A London-proof set-up (2.Nf3 Nf6 3.Bf4 c5 and ...Nc6, ...Bf5; 5.c3 e6). |

Decisions (reasons): **White's Sicilian is the Alapin** (2.c3), not the Closed: the Alapin has less theory against the three answers a 1000 player meets, and its
plans (d4, take back with a pawn) are the Italian's. **Black's 1...e5 goes into the Two Knights**, not the Giuoco Piano: it carries the Fried Liver danger and 4.Ng5 is
what a 1000 opponent plays; the Berlin is the simplest answer to the Ruy Lopez. **Black against 1.d4** is the QGD Tartakower and a London-proof set-up, not the Slav, so
the 1.d4 tree has no pawn grab to remember. **Two Black trees**, because the app keeps one slot per tree (`slotOf`: 1.e4, or 1.d4 and the rest); they are called
"Starter repertoire — Black vs 1.e4" and "— Black vs 1.d4". Every line ends at −0.3 or better for its side at Stockfish depth 18 (Black's lines are −0.0 to −0.25: White's
first move is worth about 0.3, and the lines were chosen where Black is nearest to equal).

## Breadth before depth (2026-12-28)

At this level the opponents leave the known moves in the first few moves, so one long line helps less than a short answer to every common reply. `SW_ORDER` now
starts with 14 lines (the start and 13 short ones, 5 or 6 moves), and the first deep line comes after them:

1. the start; 2.c3 Nc6 (the Sicilian); 3...Nf6 4.d3 Bc5; 2...d6 3.d4 exd4; 1...d5 with 3...Qd8; 1...e6 with 3...c5
2. 3...Bc5 4.c3; 3...h6 and other slow moves; 1...d5 with the check 3...Qe6+; 2.c3 d6; 1...c6 with 3...Bf5
3. first moves that had no line at all: 1...d6, 1...Nc6 and 1...Nf6 (the plan of 1...d6 also covers 1...g6 and 1...b6)

A 14th short line, 2...d6 3.d4 Bg4? 4.dxe5 with the double attack Qb3, comes just after the first deep ones. The order inside follows the reply frequencies of the explorer data
(`data/explorer`, ratings 1000 to 1400). In that data 1...Nc6 is met about as often as 1...g6 and 1...b6, and 1...Nf6 more rarely.

Nothing was taken away. The first 21 lines keep their ids, moves, start and requirements (a test holds them), so learned lines and their move cards stay, and nothing that was open is
locked. A short line that is the beginning of a line the player already knows is still offered once, as a very short lesson, because the app counts lines and not only moves.

## Replies seen at this level (2026-12-29)

Common replies that had no line. Each has one short line now (5 or 6 moves), placed after the first six short lines; no older line changed its moves or its id. White now has 42 lines and Black 11 against 1.e4 and 8 against the rest.

| Reply | The line | Reason |
|---|---|---|
| 1.e4 e5 2.Nf3 Bc5 | 3.Nxe5, then 4.d4 | the pawn is safe to take; the trap shows what ...Bxf2+ gives White |
| 2...f6 | 3.Bc4, then d4 | 3.Nxe5 is strong too, but it needs exact moves after it; 3.Bc4 is a move the player already knows |
| 2...Qe7, 2...Qf6 | 3.Bc4, then castle | simple development; the queen is in the way of Black's own pieces |
| 2...d5 | 3.exd5 Qxd5 4.Nc3 | the knight chases the queen and develops at the same time |
| 2...Bb4 | 3.c3 Bc5 4.Nxe5 | the bishop is chased first, then the pawn is taken |
| 1...g6 | 2.d4, 3.Nc3, Nf3, Be2 | the set-up of the 1...d6 line, so one plan covers both |
| Black, 1.e3 | 1...d5, then ...c5 | the set's moves against 1.d4 work here too |
| Black, 1.Nc3 | 1...d5, then the Queen's Gambit set-up and ...c5 | the same pieces on the same squares; White's knight blocks his own c-pawn. It also answers 1.d4 d5 2.Nc3. The plan says what to do against 2.e4 |

Against 1.g3 and 1.d3 (and, as before, 1.c4 and 1.Nf3) the Black set against the rest has no line. `tests/starter-gaps.test.mjs` holds the replies above.

## How a profile gets it

`S.meta.repMode` is `'starter'`, `'own'` or unset (`js/starter.js`). Unset follows the profile: a profile with picks of its own (the owner's and the second profile's `S.meta.rep`)
has its own; a profile without (a fresh one, a stranger with a username, a friend who has not picked) has the starter trees. A switch at the top of Openings,
"Your repertoire: Starter | My own", changes it at once (`applyRep` again; the cards and progress of the other trees are kept; the profile's own picks and its
prep trees are never changed). "My own" is off for a profile with no trees of its own. The owner's and the second profile's profiles stay on their own. The device copy of
the config (`ctCfg`) carries `repMode` (`CFG_FIELDS`). The trees fill the keys `white`, `caro` and `d` through the catalogue (`REPCAT`: `starter-w`, `starter-e4`,
`starter-d`), the way the second profile's trees do, so everything that works on a tree (learning, move cards, sparring, scouting, the opening panel, the daily plan) works on them with
no new code. Their move cards are keyed by position and move, so a move the owner's tree and the starter tree share is one card.

## Checks

`tools/check.py` (depth 18, `--ends`): 0 errors, a few warnings (one line ends before a reply it names; one move 0.87 worse than the best, and still +1.2). The 14 short lines of 2026-12-28: 0 errors, 3 warnings (two moves 0.8 worse than the best, still +0.6 and +1.2; one line that stops before a trade). The run of 2026-12-29 (the 42 White lines and the first 7 against 1.d4): 0 errors, 5 warnings, all on lines from before (three wrong options that are about as good, one move 0.63 worse than the best, one line that stops before a trade). `tests/starter.test.mjs`:
structure, legality, Hebrew coverage and spelling, the default and the switch. `e2e/starter.mjs`: a fresh profile sees the three trees, learns a line and gets a quiz;
the owner profile still shows his own, the switch to Starter and back keeps his picks and progress; English and Hebrew, phone and 3440 px.

## Not done

A starter player chooses between the starter's own sets (`2026-12-28-choose-openings.md`). Not done: a picker that lets a new user choose among all the catalogue's trees (D4 of `2026-12-19-new-users.md`) and a Black tree against 1.c4 and 1.Nf3 (they leave the book at move 1). The Black set against 1.d4 has no line for 1.g3 or 1.d3 either; its 1.e3 line says to start with ...d5 against 1.g3 and 1.d3.
