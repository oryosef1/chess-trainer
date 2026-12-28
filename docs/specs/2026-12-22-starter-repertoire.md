# The starter repertoire (2026-12-22)

For a new user at about 1000 (and later anyone who buys the app): an opening repertoire that is simple, principled, low in theory and easy to
play at 800 to 1400, checked move by move with Stockfish. The owner's own trees (`js/white.js`, `js/dragon.js` and the others) and the second profile's stay as they are.

## What it is

Three trees, 38 lines: `js/starter-white.js` (White with 1.e4, 21 lines), `js/starter-black.js` (Black against 1.e4, 11; against 1.d4 and the rest, 6).
A line is 8 to 12 moves deep; the first piece of each tree is the start (3 moves). Every group has a plan in plain words (what to aim for, the typical tactic,
the typical mistake), every line has a quiz on its key decision (the wrong options are real mistakes, checked) and a plan question; seven lines have a trap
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

## How a profile gets it

`S.meta.repMode` is `'starter'`, `'own'` or unset (`js/starter.js`). Unset follows the profile: a profile with picks of its own (the owner's and the second profile's `S.meta.rep`)
has its own; a profile without (a fresh one, a stranger with a username, a friend who has not picked) has the starter trees. A switch at the top of Openings,
"Your repertoire: Starter | My own", changes it at once (`applyRep` again; the cards and progress of the other trees are kept; the profile's own picks and its
prep trees are never changed). "My own" is off for a profile with no trees of its own. The owner's and the second profile's profiles stay on their own. The device copy of
the config (`ctCfg`) carries `repMode` (`CFG_FIELDS`). The trees fill the keys `white`, `caro` and `d` through the catalogue (`REPCAT`: `starter-w`, `starter-e4`,
`starter-d`), the way the second profile's trees do, so everything that works on a tree (learning, move cards, sparring, scouting, the opening panel, the daily plan) works on them with
no new code. Their move cards are keyed by position and move, so a move the owner's tree and the starter tree share is one card.

## Checks

`tools/check.py` (depth 18, `--ends`): 0 errors, a few warnings (one line ends before a reply it names; one move 0.87 worse than the best, and still +1.2). `tests/starter.test.mjs`:
structure, legality, Hebrew coverage and spelling, the default and the switch. `e2e/starter.mjs`: a fresh profile sees the three trees, learns a line and gets a quiz;
the owner profile still shows his own, the switch to Starter and back keeps his picks and progress; English and Hebrew, phone and 3440 px.

## Not done

A starter player chooses between the starter's own sets (`2026-12-28-choose-openings.md`). Not done: a picker that lets a new user choose among all the catalogue's trees (D4 of `2026-12-19-new-users.md`) and a Black tree against 1.c4 and 1.Nf3 (they leave the book at move 1).
