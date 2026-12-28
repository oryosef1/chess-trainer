# Three more opening sets (2026-12-28)

For players of about 400 to 1200 who do not play what the starter repertoire teaches (1.e4 with the Italian; 1...e5 and the Queen's Gambit Declined).
The shape, the tone and the checks are those of `2026-12-22-starter-repertoire.md`. This change adds the lines, their Hebrew and their tests; choosing a set in the app is separate work.

## What it is

| Set | File, exports | Lines |
|---|---|---|
| The Queen's Gambit, White with 1.d4 2.c4 | `js/starter-qg.js`: `SQ_PIECES`, `SQ_ORDER`, ids `sq-*` | 20 |
| The Sicilian, Black against 1.e4 | `js/starter-sic.js`: `SS_PIECES`, `SS_ORDER`, ids `ss-*` | 20 |
| The King's Indian set-up, Black against 1.d4, 1.c4 and 1.Nf3 | `js/starter-kid.js`: `SK_PIECES`, `SK_ORDER`, ids `sk-*` | 19 |

Hebrew: `js/i18n-he-openings2.js`. The first line of a set tells the whole plan in a few sentences: where the pieces go, which pawn break to look for, what to do when the known moves end.
Every line has a quiz with two wrong moves that are real mistakes, and a plan that names a typical mistake. A chess word (fianchetto, pawn break, pin, fork, gambit, isolated pawn) is explained where it first comes in the order.

## Breadth first

At this level opponents leave the known moves very early, often on move 2 or 3. So the first six lines of each set are short (4 to 6 moves, the start of the Sicilian 7) and answer the common replies; no line goes deep before that. A deep line (8 to 12 moves) starts from
a short one, so nothing learned is learned twice. Numbers in brackets: moves in the line.

**Queen's Gambit.** Short: the start (6), 2...dxc4 (5), 1...Nf6 with ...g6 (5), 1...e6 with ...Bb4 (5), 1...e5 (4), 1...c5 (5).
Deep: 3...b5 with ...c6 (8), 3...b5 with ...Bd7 (10), 2...dxc4 and castling (9), 2...Nc6 (11), 2...Nf6 (12), 2...e6 and ...c5 (11), 2...c6 (10), ...g6 with d5 (10), ...Bb4 with a3 (10), 1...c5 (9), 1...e5 with ...Nxe5 (9), 2...e5 (8), 1...d6 (9), 1...f5 (9).

**Sicilian.** Short: the start (7, up to castling), 2.Bc4 (6), 2.Nc3 (6), 2.d4 with 3.Qxd4 (5), 2.Qh5 (4), 2.Qf3 (5).
Deep: 2.Bc4 with Ng5 (10), 2.Bc4 with c3 and d4 (9), 2.Nc3 with Bc4 (9), 2.Qf3 (8), 2.Qh5 (8), 3.Qxd4 (9), 2.d4 and 3.c3 (9), 5.Nxc6 (10), 7.Bc4 (12), 7.f3 (12), 3.Bb5 (9), 2.c3 (9), 2.d3 (8), 2.f4 (8).

**King's Indian set-up.** Short: the start with 2.Nf3 (5), 2.Bf4 (6), 2.e3 (6), 2.e4 (6), 2.Nc3 (6), 2.c4 (5).
Deep: the London (11), 5.e5 (10), Bc4 (10), Bd3 (10), Bg5 (12), 2.f3 (9), 2.e3 (9), 2.c3 with Bg5 (10), 2.c4 with 7.d5 (9), the queen trade on d8 (10), 2.c4 with Bd3 (9), 1.c4 (9), 1.Nf3 with g3 (8).

Which replies are common was read from the app's own opening data (`data/explorer/`, all rating bands together, so a guide and not a measurement of this level):

- After 1.d4: d5 56%, Nf6 12%, e6 11%, e5, g6 and d6 3% each, c5 3%, c6 2%. After 1...d5 2.c4 dxc4 3.e3: b5 26%, Nf6 20%.
- After 1.e4 c5: Nf3 44%, Bc4 17%, d4 10% (then 3.Qxd4 in 79% of the games that take), Nc3 7%, d3 4%, f4 3%, c3 3%, Qh5 2%.
- After 1.d4 Nf6: c4 37%, Nf3 13%, e3 13%, Nc3 11%, Bf4 10%, Bg5 4%, d5 3%, f3 2%, c3 1%.

## The choices, with their reasons

**The Sicilian is the Accelerated Dragon set-up** (...Nc6, ...g6, ...Bg7).
- One set-up answers almost everything, and it is the set-up of the King's Indian too: a player who learns both learns one way to put the pieces.
- After 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4, in the games of players rated 1000 to 1400 in the opening data, 4...g6 scores best for Black (Black wins 54%). Next come 4...Nf6 (53%), 4...e6 (51%), 4...e5 (49%) and 4...d6 (49%). It is a small difference.
- In the open lines Black often plays ...d5 in one move, because he has not spent a move on ...d6.

The set-up has exceptions, and each is taught as a rule: a white bishop on c4 is met with ...e6, ...Nge7 and ...d5; an early white queen is met by looking at what she attacks before ...g6; 2.c3 is met with ...d5.

**The King's Indian set-up is taught by White's e-pawn.** A pawn on e4: ...d6 at once (or e5 comes with a threat), and the break is ...e5. A pawn on e3: the break is ...c5, then ...cxd4 and ...e5. The London, the quiet e3 and the centre without c4 come
before the main lines with c4 and e4, which have three lines and the short one.

**White's Queen's Gambit uses 3.e3 against 2...dxc4.** It wins the pawn back with a simple move and punishes 3...b5, the usual way to hold the pawn. Against 1...Nf6, 1...e6 and 1...d6 White plays c4 and Nc3 as always, so the player has one picture. Against 1...c5 and against
...e5 with a pawn on d6 he pushes d5; 1...e5 is simply taken.

**Mistakes that are punished**, each checked by the engine. By the opponent: holding the c4 pawn with ...b5, and 4...Bg4 against the Queen's Gambit; the early queen (3.Qxd4, 2.Qh5, 2.Qf3) and 5.Qf3 against the Sicilian; dxe5 in the London and 9.Nxe5 in the main line against the King's Indian set-up.
By the player: 4.Bf4 and the queen trick after 1...e5, 5.e3 in the 2...e5 gambit, 2...g6 against 2.Qh5, 3...Bg7 (instead of ...d6) against 3.e4. The player's own typical mistake is also named in every plan.

**Left out**, because they are rare at this level or the set-up already answers them: 1...b6 against 1.d4; in the King's Indian 2.Bg5, 2.d5, the Austrian attack with f4 and the Stonewall; 1.f4 and 1.b3.

## Checks

    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/starter-qg.js SQ_PIECES w --sf --depth 18 --ends
    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/starter-sic.js SS_PIECES b --sf --depth 18 --ends   (and js/starter-kid.js SK_PIECES b)

Result (2026-12-28, Stockfish at depth 18, 59 lines): 0 errors, 8 warnings. The worst line end for the player is −0.11 in the Queen's Gambit, −0.20 in the Sicilian and −0.66 in the King's Indian set-up. The warnings, each looked at and accepted:

- **A move that costs 0.6 or more, kept for the one set-up.** 2...g6 against 2.f3 (−0.54, and 2...d5 is +0.49) and against 2.Nc3 (−0.67, and 2...d5 is −0.05). The set teaches one way to put the pieces; both lines end inside the limit. In the Queen's Gambit, 9.O-O-O in the 1...e5 gambit (+1.84, and 9.Bd3 is +2.55): White is far ahead with both.
- **A line that stops before a trade.** The start of the Queen's Gambit (6...dxc4), 2...Nf6 (Black takes the new queen on d8; the plan says what to do), 2.Qh5 (9.Bxc6), the London (12.Bxe5) and 1.c4 (10.exf5). In each the engine's value after the trade is within 0.2 of the value before it.

`tests/starter2.test.mjs`: structure and legality, the first six lines short and covering the common replies, one answer in each position of a set, every move taught by an earlier line or by this one, Hebrew for every string with every move and square kept, the files in `SHELL`, and the engine
results (`tests/fixtures/starter2-check.json`). The general tests on opening texts (`plantruth`, `fairquiz`, `quiz-answerable`, `openfair`) and `tools/check_opening_texts.mjs` and `tools/check_claims.py` read the three files too.

Two checks cover the three sets and the 1.e4 set for White (`tests/opening-texts.test.mjs`):

- **Who attacks and guards what.** `aimProblems` reads "attacks the knight on c6", "looks at f7", "nothing guards e5" and tests them on the board, with no piece in between. A sentence about a position a move or two later needs a row with those moves.
- **What happens after the last move.** `tools/plan_ends.py` plays each sensible reply at the end of a line and tries castling and the first move the plan names (depth 18, `tests/fixtures/plan-ends.json`). Where one of them costs 1.0 or more and leaves the player below +0.5, the plan has to say what to do, or the test lists the reason why not. After a plan changes, run the tool again with the id.

**The limit for the end of a line is −0.3 pawns for the player's side, and −0.8 for the King's Indian set-up.** That opening gives White the centre and more space at first; engines like White there by nature (about +0.5 after 5...O-O), and at this level it does not decide a game.

## Not done

The sets are not in the app's catalogue (`js/repcat.js`) or on the Openings page here. The preload lines in `index.html` go in with that change, because `tests/perf.test.mjs` allows only files that `js/app.js` loads.
