# See it blind: board visualisation without a board (2026-12-19)

Or: "we need to add training for visualising the board without seeing it." One module, five drills and a blindfold game against the computer (added the same day), no board on screen
(except a 2 s peek, and the board when he gives up a line). Pure code in `js/blind.js` (generators, levels, scoring, the move
picker's parser; tests in `tests/blind.test.mjs`), words in `js/blindtext.js` with Hebrew in `js/i18n-he-blind.js`, screens in
`js/app.js` (`#see-<drill>`), styles in `css/blind.css`. The older Blindfold (`#blind`) and Board vision (`#vision`) drills stay as they are.

## Where it lives

- **Train** gets a seventh card, "See it blind" (group key `see`, address `#tr-see`, colour of Calculation). Its status line
  is the five levels ("Levels 3 · 2 · 1 · 1 · 2"). Its page lists the five drills, each with its level tag, and one switch row,
  **In your daily plan**.
- **Today** (optional): the switch is off by default and is `S.meta.see.plan`. When it is on, Calculation gets one entry, `see`
  (kind `see`, 1 round, 330 s, planned like any entry), that starts the drill with the lowest level of the five that he has not
  played today. The plan's block list does not change (`BLOCKS` stays as it is: a block of its own would change every plan).
- Every screen has the top bar with Home (`topbar()`), its leave arrow goes to `#tr-see`, and sessions use `enterSession`
  as the other drills do (Back leaves the round).

## The five drills

A round is the unit: a drill asks a fixed number of questions, then shows a summary, then saves. Each drill has its own level
(1 to 8, starts at 1). The generators take `level` and a random source, so every question is reproducible in a test.

1. **Squares** (10 questions, timed). Colour of a square ("What colour is f5?"), same diagonal ("Is c7 on the same diagonal as
   h2?"), and a knight's move on a given file or rank ("Which square is a knight's move from e4 and on the d-file?", four
   square buttons, one right). Level 1: colours; 2: adds the diagonal; 3: adds the knight's move; 4 and up: the far and
   near-miss pairs, rank and file variants. Par time per question: 7 s at level 1 down to 3 s at level 5 and up.
2. **Paths** (10 questions, timed). "Knight from b1 to g5: the fewest moves?" (answer: 1 to 6, by BFS), "Can the bishop on c1
   reach h6 in one move? In two?" (yes/no, on the empty board), the bishop's fewest moves (1, 2, or never), the king's
   distance, and "which of these squares can the knight on b1 reach in two moves?" (four square buttons). Level 1: knight
   up to 2 and the king; 2: knight up to 3, the bishop in one; 3: the bishop's fewest, the knight in two; 4 and up: knight up to 5.
3. **Follow the moves** (2 positions a round, 3 questions each). A position is shown for 8 s (down to 5 s), then hidden. The
   moves come as text, one at a time, with a Next tap each. Then three questions about the final position: "What is on
   e5?", "Is White's king in check?", "Which piece can take on f7?", "How many pieces does Black have?", "Is e4 attacked by
   White?". Moves in a level: 2, 3, 4, 5, 6, 7, 8, 8. Starting positions come from his own games (`S.games`, plies 8 to 30) and
   his opening trees (any position of a line with the moves after it), half and half when both exist; with neither (a new
   profile) from six built-in lines. The moves are the real continuation, so they are always legal.
4. **Blind puzzles** (4 puzzles a round). Mate in 1 or 2, or a one-move tactic, from `js/puzzles.js`, given as a piece
   list ("White: Kg1 Qd1 Rf1 a2 b2 ... Black: Kg8 ..."), the side to move, no board. He types or taps his move with the move
   picker. A mate in 2 asks his first move, then shows the reply as text, then asks the mating move. Levels (piece count is
   of the position he sees, kings included; the lowest-rated puzzles first, widening only when a level has too few):
   1 mate in 1, up to 8 pieces; 2 mate in 1, up to 10; 3 mate in 1, up to 12; 4 mate in 2, up to 10; 5 mate in 2, up to 12;
   6 a tactic, up to 12; 7 mate in 2, up to 16; 8 a tactic, up to 16.
5. **Your lines, blind** (3 lines a round). One of his learned lines (a piece of a tree he has learned), with no board.
   The opponent's moves come as text; he enters his own by the picker. A slip shows the right move and goes on. "Give up"
   shows the board at that point and ends the line. The line is his first `2 + level` moves (all of it when it is shorter).
   **Counts as a review**: a line recited with no slip and no peek grades each of its cards `Good` once a day (the same
   once-a-day rule as sparring, `gradeCard`); a slip never grades a card (blind is harder than the cards' own test), and a
   card already graded today is left alone. Any move another learned line plays at that position is accepted.

## The sixth mode: a blind game (Or, 2026-12-19)

A whole game against the computer with the board hidden. It is a row of its own on the page (`#see-gm`), not one of the five drills: it
has no level, its strength is his choice.

- **Setup**: his colour (White, Black), the strength (1500, 1800, 2100 or "Like your opponents": the keys of `LEVELS` in `playOut`,
  so the same opponent as the play-out) and the start: the normal start, or a midgame from one of his own games (a position at
  ply 10 to 24 of a game in `S.games`; fewer moves to hold in his head). It remembers his last choice in `S.meta.see.game.last`.
  A midgame start shows the board for 8 s, then hides it.
- **Play**: no board. A running text list of both sides' moves ("12.Nf3 Nc6 13.Bb5 ...", Hebrew: left to right in `<bdi>`), the
  move picker, the engine's reply as soon as he plays (a "Thinking" line). An illegal or ambiguous move says "Illegal, try again"
  and costs 1 point; nothing else happens. **Peek** (2 s, 3 points) and **Resign** are in the bottom bar.
- **Score**: a win 100, a draw 50, a loss or resignation 0, less 3 a peek and 1 an illegal try (never under 0). Saved in
  `S.meta.see.game`: played, won, drawn, lost, best, peeks, illegals. The day streak counts a game.
- **The end**: mate, a draw (stalemate, repetition, the 50 moves, no material) or a resignation reveals the board at the final
  position, the whole game as text, the result, the score, the peeks and illegal tries. **Review the game** opens the analysis
  board with the game from its start (the normal game review is for imported games, so the analysis board is the simple, safe
  link); New game, Other drills.
- **Board view** (Or, 2026-12-19: "see the board and only the opponent's / your last move"): a setup choice, saved in
  `S.meta.see.game.last.view` (+ `fade`). **Hidden** is the mode above. **Last move only**: an empty board (squares, coordinates), and after
  each move (his and the computer's reply) only the piece that just moved, on its new square, with the from-to highlight; the piece fades
  after 3 s or 5 s (`fade`) or stays until the next move (`next`; the highlight stays either way). **Ghost**: every piece, at 15% opacity
  (`GHOST_OPACITY`). In both he moves on the board by tapping (a piece, then its square) or dragging; the picker is behind "Type a move
  instead". The app knows the real position: a tap on an empty square, on the computer's piece, or on a piece with no move, and an
  illegal destination, each cost 1 point and count as an illegal try, like an illegal text move. A promotion asks for the piece. Peek,
  the text move list, the score and the summary work in every view. Pure parts in `js/blind.js` (`lastPieceFen`, `squareAtPoint`,
  `pickCheck`, `movesBetween`), the board in `js/blindui.js` (`paintBoard`, `askMoveGame`), styles `.seegb` in `css/blind.css`.
- The engine's reply comes from `engine.search` and `pickReply` through one function that app.js gives the screen; with
  `window.__ct.fixedReply` set (dev only) the e2e seeds replies, as the sparring e2e does.

## Levels, scoring, streaks

- **Level**, `nextLevel(level, { right, total })` in `js/blind.js`: up one at 80% right or more, down one at 40% or less
  (never under 1, never over 8), else the same. Shown on the hub row, the question screen ("Level 3") and the summary,
  which says "Level 3 → 4" or "Level 4 → 3" or "Stays at level 3".
- **Score**: a right answer is 10, plus a speed bonus of up to 5 (the share of the par time left), plus a streak bonus of
  up to 5 (the answers right in a row before it). A wrong answer is 0. A **peek** costs 3 points and is taken off the
  question it was used on (never under 0); a peek also stops a line from grading its cards.
- **Streak**: the run of right answers in a drill (it carries across rounds, a wrong answer or a give-up breaks it). Kept per
  drill with the best run, the best round score (at any level) and the rounds played. A day streak counts the days in a row
  with a round.
- **Saved** per profile in `S.meta.see = { v: 1, plan, days: { last, run, best }, d: { sq|pa|fm|bp|ln: { lvl, best, streak,
  bestStreak, rounds, last } } }`, with `saveMeta()` at the end of each round. `addXP` gives 2 XP a right answer, up to 20 a round.
- **Summary** after each round: the score, right of total, time, the streak, the best, the level change, and a line for the
  misses ("e5: you said a knight, it was a bishop"). Buttons: Again, Other drills (to `#tr-see`).

## Shared pieces

- **Move picker.** A display (a text field a computer can type into; no phone keyboard) and buttons: the pieces K Q R B N,
  the files a to h, the ranks 1 to 8, x, O-O, O-O-O, the promotion pieces, back, clear, Play. `pickerPress(text, key)` is
  the button logic. `resolveMove(chess, text)` reads what he wrote against the legal moves: SAN with or without x, + or #,
  `0-0`, lower-case, `e2e4`, and a promotion without its piece (queen). An illegal or ambiguous move is not an answer: the
  screen says so and he tries again (each costs 1 point; the third shows the answer and counts as wrong).
- **Peek**: a button that shows the true position (an empty board in Squares and Paths) for 2 s, then hides it again.
- **PREF**: sounds go through `sfx.good/bad/move` (PREF.sound, PREF.vibe), motion through `motion` (the reduced-motion and
  motion setting); the question card's fade and the right/wrong flash are CSS under `body[data-motion]`'s own rule.
- **Hebrew**: every sentence has a static entry in `js/i18n-he-blind.js` (kept by `tests/blind.test.mjs` the way sparring's
  are); moves and squares are masked and isolated left-to-right by the translator, the piece lists and the typed move sit in
  `<bdi dir="ltr" data-notr>`. Terms: move = מסע, file = טור, rank = שורה, diagonal = אלכסון, check = שח, mate = מט,
  line = וריאנט, take = לקיחה. Buttons say "square" colours as בהיר and כהה.
- **Desktop**: the question card is a centred panel (max 640 px, scaled by `--desk-scale`), the picker's keys larger on a wide
  screen. Phone: the picker's keys fill the width, a key is at least 44 px.

## Acceptance

Unit tests (`tests/blind.test.mjs`): the colour of every square, the diagonal rule against a brute force, knight distance
against BFS, bishop reachability, the position after N moves against chess.js, level up/down, scoring, the picker's parser, the
puzzle pool at each level, Hebrew for every sentence, the service worker's file list. `e2e/blind.mjs` (registered in
`e2e/run.mjs`) plays a round of each drill on the phone in English and Hebrew and on a 3440 screen, with right and wrong
answers, a peek, the summary and Home, with no console errors, and one short blind game (an illegal try, a peek, a resignation).
Last-move and ghost games (a tap on an empty square is penalised, a tap move and a drag from memory are accepted, one piece shows after each move, it fades, peek, saved choice). Shots: `blind-<drill>-phone-{en,he}`, `blind-game-phone-{en,he}`, `blind-game-lastmove-phone-{en,he}`, `blind-train-3440`.
