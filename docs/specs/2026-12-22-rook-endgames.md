# Rook endgames (Endgames > Rook endgames)

A course of ten lessons for the rook endings that cost a 1700 rapid player the most points. It extends the Endgames page (it does not replace
`js/endgames.js`, whose older Lucena, Philidor and rook-behind lessons stay in their track).

## What a lesson has
- an idea of three to six short sentences, one to three demos to step through (the lesson's key moves, with a note on the important ones), and three to
  six positions he plays out against the engine until the result is reached.
- ten lessons, from the essential to the practical: cutting off the king, the Lucena position, the Philidor position, back-rank defence (king on the short side,
  rook on the long side), the Vancura position, Tarrasch's rule, an active rook (the seventh rank), rook and four against rook and three, when to trade into a
  pawn ending (counting), and "find the move" cards from his own games (rook endings where he dropped 1.5 pawns or more and the result changed).

## Where the answers come from
- 7 pieces or fewer: the Syzygy tablebase (`https://tablebase.lichess.ovh/standard`, User-Agent `chess-trainer-dev/1.0`, one request a second).
- 8 pieces or more: Stockfish at depth 24 or more (`/opt/homebrew/bin/stockfish`, python-chess).
- `tools/rookc_build.py` asks both once and keeps the answers in `data/rookc-tb.json`; `tools/rookc_cards.py` finds the cards in his games and writes
  `js/rookccards.js`. The app needs no network for any of it. `tests/rookc.test.mjs` fails if a stored position and the file disagree, if a demo line
  loses its verdict, or if a practice position cannot be played to its end with the cached moves alone.
- A lesson with `follow` (the Philidor position) promises that its hint holds when taken literally: `tools/rookc_build.py` tries every move the hint
  suggests against the reply the app plays, for the whole hold, keeps those positions and the test walks them. A new practice position of that lesson must pass it.
  Where the hint picks no move, the king stays in front of the pawn. It is a check against the app's replies, not against every defence.
- A node of the file: `c` the result for the side to move (`w`, `d`, `l`; the 50-move rule counted), `b` the best move (a defender's longest
  resistance, an attacker's strongest try in a drawn position: Stockfish chooses among the drawing moves), and for the player's turns `m`, the result
  after each legal move. `sf` holds the positions Stockfish judged: centipawns, depth and the best move.

## How a position is played
- The player's moves are graded by the file (`R.judgeMove`); a move that gives up the result fails at once, with the tablebase's word, the engine's
  punishing reply on the board and Retry. A win ends with a queen, a mate or a bare king; a draw ends after 12 moves held, or earlier in a dead draw (no
  pawns left).
- The engine's reply is the cached best move. A position the cache does not hold (a move off the main lines: the cache has the best line to the end and
  the other good moves one step deep at the first three turns) goes to the app's own Stockfish at full strength, and its verdict to the engine's
  evaluation (win: +2.5 or more, hold: -1.2 or more). Rook and four against rook and three (8 pieces or more) is always the engine's.

## Wiring
- `#rookc` the course, `#rookc-<lesson>` a lesson, `#rookc-<lesson>-<n>` its nth position. Progress: `S.meta.rookc[lesson] = { seen, ok: [positions solved],
  first: [solved on the first try], at }`.
- Endgames page: a card at the top. Me > Skills: the Endgames skill shows the course as evidence (lessons done, positions solved) and the minutes it
  trains (`js/skills.js` KIND_SKILL `rookc`, `rookend`); the skill of the week can start the next lesson. Today: one lesson a day in the Endgames block
  while the Endgames skill reads below his level.
- Hebrew: `js/i18n-he-rookc.js` (docs/he-glossary.md). Rebuild the cache after any change of a position: `tools/rookc_build.py`.
