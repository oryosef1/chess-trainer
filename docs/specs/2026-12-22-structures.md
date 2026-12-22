# Structure of the week

He asked to understand positional chess and pawn structures. One structure is taught over seven short days
(about 25 minutes each). The first one is the **Open Sicilian**: White has a pawn on e4 and no d-pawn,
Black has no c-pawn and a pawn on d6 with e6, e5 or g6. He meets it from both sides (English Attack as
White, Dragon and Najdorf as Black).

## The seven days

| Day | What | Screen it reuses |
|---|---|---|
| 1 Read the pawns | The bare pawns, then one fact at a time with arrows and marked squares, then 4 questions | the board |
| 2 A master game (White) | Guess White's moves at the key moments | the Master games screen |
| 3 Two master games (Black) | Guess Black's moves; both games are Black wins | the Master games screen |
| 4 Your own games | His positions where the plan went wrong: pick a plan out of three, then the move, then why | the board |
| 5 Play it as White | A set position against the bot, goal in one line | Play it out |
| 6 Play it as Black | The same from the other side | Play it out |
| 7 Check | 8 new positions, no hints. A miss goes into the review deck | the board, the existing scheduling |

## Screens

`#structure`: the seven days with what is done, one main button that starts the next day (or the due
reviews), one line of why. `#structure-d<n>` opens a day, `#structure-review` the due misses. The entry is a
row on the Train page (Lessons group). The Today screen is not changed; `structTask(meta, deck, today)` in
`js/struct.js` says what today's structure task is, for Today to call later.

## Data

- `data/struct-sicilian.json`: every position, game and sentence of the structure. A new structure is a new
  file of the same shape plus one entry in `STRUCTS` (`js/struct.js`). Planned later: Dragon and Najdorf
  from Black's side only, isolated queen's pawn, pawn chains, Carlsbad.
- Master games are real games from the Lichess broadcast database (CC BY-SA 4.0), with the source link kept
  per game. His own positions come from his games.
- Progress: `S.meta.struct[<id>] = { d1..d7: date of the first finish, n: days finished (only grows),
  best: best check score, last: date }`. Every field can be merged between two devices on its own.
- Check misses: deck items `{ id: 'st-<id>-<k>', kind: 'struct' }`, scheduled by `js/srs.js`.

## Truth

`tools/check_struct.py` reads the data file and checks every claim it can: legal moves, the structure of
each position, squares and attacks named in facts, the master move and every accepted move against
Stockfish at depth 22, the right plan clearly ahead of the wrong ones (at least 0.7 pawns, or 8 points of
winning chances), no two positions equal up to mirror or colour swap. Results are cached in
`tools/check_struct_cache.json`, so a rerun only searches what changed.
