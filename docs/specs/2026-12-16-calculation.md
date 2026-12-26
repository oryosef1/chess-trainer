# Calculation and blunder checks (Part 3, module 1)

Approved 2026-12-16 (first teaching module). The teaching audit: a key skill at the next level,
checking his replies before every move and calculating forcing lines, is not taught; the method is a help box
in the calculation session and the pre-game checklist is ungraded text. Starts after lane 0 (tests), fixes lane A (`js/srs.js` with the ladder, `calc` items) and move
cards have merged. Reviewed against the code; the review's points are folded in below.

## What he learns

1. **The blunder check**: before you move, look at his checks and captures (and threats) after your move.
2. **Forcing moves first**: list your checks and captures before choosing a move.
3. **The end-of-line check**: at the end of a calculated line, look again at his checks and captures.

## Pieces

- **Lesson "The blunder check"** (course format of js/courses.js, keeping its show → find → pick → summary
  steps): the idea in plain words; three worked examples from the owner's own games (his move, the reply he missed, the
  check that finds it), picked from drill A's blunder items with the largest swings; then drill A practice.
- **Drill A, "Is it safe?"** (deck kind `bc`, ladder from `js/srs.js`). A position from his games just before
  one of his moves; his move is shown as an arrow: "You want to play X. Check his replies first." He taps his
  best reply (from-to) or "It's safe".
  - *Blunder items*: events with `sev === 'blunder'` and `kind` in {hung, ignored, tactic} (not missed, slip,
    endgame, deep), in games that have `g.ev`. The answer is `g.ev[e.ply + 1].l[0].pv[0]`, used only if it is a
    legal move for the opponent in the position after his move. The label comes from that move itself:
    "a check" (+), "a capture" (x), otherwise "a quiet move with a threat". **Offered only where he had 30% or more
    before the move** (2026-12-26, `UNSAFE_FROM`): from a lost position the question teaches nothing.
  - *Safe items*: his moves whose win chance after the move stayed within 5 points of `wb` (as `goodMoves`
    judges), where after his move the opponent had at least one check or a capture with `seeGain >= 2`
    (js/explain.js): a real temptation that still does not work, so "safe" is a real decision. **The tempting reply must
    be a capture** (2026-12-26): the best-paying capture, or else the first check only when that check takes something.
    A check that just gives a piece away tempts nobody.
  - A stored `bc` record whose position is no longer offered is kept; it is not asked and not counted as due.
  - Ids `bc-<gameId>-<ply>`; the item stores gameId and ply, the position and lines are re-read from the game.
  - Mix about half and half; if fewer than 20 of either kind exist, use what exists (no padding).
  - Right: what he had to see (or why it is safe: his tempting reply and why it fails, from the stored line).
    Wrong: the refutation played out (up to 6 plies of the stored PV), then the item again at the end of the
    session. Saying "safe" on a blunder costs more rating than missing the reply (K × 1.5).
  - A drill rating (Elo against the item's swing as difficulty) shown in Calculation (`S.meta.calcDrill`).
- **Drill B, "Forcing moves first"**: a puzzle (rating 1300-1800, data/puzzles*.json). Step 1: tap every check
  and capture you have (from-to; "Done"); the screen shows the ones missed. Step 2: solve it as a normal
  puzzle. Threats are not graded (no reliable static definition); the text mentions them. Shared pure helper
  `forcingMoves(fen)` in `js/forcing.js` (chess.js only).
- **Calculation puzzles**: the help box near app.js:3129 becomes a three-line checklist shown before every
  puzzle while `S.meta.calc.solved < 20`, then behind "How to calculate"; the "look at the end of your line"
  prompt stays.
- **Transfer**: the game review adds, for each blunder that drill A would accept, "The blunder check finds
  it: his <label> X." The warm-up shows 3 `bc` items instead of its 3 blunder positions when 10 or more `bc`
  items exist; otherwise it stays as today. The 4-rule checklist text stays. Its blunder positions are one a game first, and only where there was still
  a game: a winning chance over 25% before the move and under 75% after it (`warmList` in `js/truth.js`).

## Acceptance tests

Unit (`npm test`):
1. `forcingMoves` on 10 fixed FENs equals the checks and captures in `tests/fixtures/forcing.json`, made by a
   committed python-chess script (`tools/make_forcing_fixture.py`, venv `~/chess-trainer-tools/.venv`).
2. The drill A builder on a small fixture game: blunder answers equal the stored PV's first move and are legal;
   safe items meet the safe rule; missed/slip/deep events are excluded.
3. Real data (`CT_BACKUP` set, else skipped): drill A gives at least 20 blunder items from the owner's games.
E2E (`npm run e2e`, the private backup):
4. The lesson runs end to end; drill A right, wrong and "safe on a blunder" paths; drill B with one missed
   capture shown.
5. Phone and computer, English and Hebrew (strings in `js/i18n-he-calc.js`): no console errors, no horizontal
   scroll, no English sentence in the Hebrew sweep.
6. Screenshots `calc-lesson`, `drill-a-ask`, `drill-a-wrong`, `drill-b-missed`, judged by the lead before merge.

## Changes after the learning review (2026-12-17)

The review (`learning.md`): a main leak is not checking the reply (hung, ignored, tactic, miscount and trade events), drill A had about a
hundred unsafe items, the calculation board moved the pieces for him, and drill B was never planned.
- **Drill A from puzzles.** A Lichess puzzle's `moves[0]` is a mistake its solver punishes with `moves[1]`: drill A asks "Is it safe to play
  {moves[0]}?" from that side, on the position after it (as for his own items), and `moves[1]` (or any mate in one) is the answer. Rated
  1300-2000, not veryLong, at least 3 legal moves; mates in one, answers to checks and recaptures stay. Ids `bc-pz-<puzzleId>`; the puzzle is
  marked seen (never a tactics puzzle after); right once and it retires, missed and it stays on the ladder until right on a later day.
  A new session (10): half safe items from his games (as before), half unsafe: at most 2 of his own blunders, the rest puzzles.
- **The day.** The Calculation block opens with drill A (due, the lesson once, 10 new a day), then drill B (5 a day, one session
  `#bforce-5`, kind `bforce`, 100 s an item), then the due calculation puzzles; the block's minutes are unchanged (`js/plan.js`).
  Drill A's end screen shows "Reply blunders per game" over his last 20 games and the 20 before.
- **The line in the head.** In a calculation puzzle the board keeps the start position; the line is entered by tapping a piece where it
  stands in the line, then its square, and is listed as text. Peek shows the line's position for 3 s: a solved line then gets half the
  rating gain and half the XP, does not count as solved, and comes back tomorrow.

## Measure

- **Prep blunders** (added by His threats, docs/specs/2026-12-18-his-threats.md): the share of his counted blunders (blunder, not `deep`) whose
  stored refutation needed the opponent's last move (`classifyGame` event field `prep`), by week; `tools/threat_measure.mjs` prints it
  (`prep %`). Drill A owns these: before his move the refutation did not work, so only checking his replies after the move finds them.
