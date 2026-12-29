# A finished game against the coach is kept

A coach game (or a game against one of the app's bots) that ends by mate, draw, resign or time, with at least 5 of the player's
moves, is saved once and by itself, and can be reviewed later. A shorter one, and a game left unfinished, is not in the games list (an
unfinished game continues on his other devices: `2026-12-29-coach-sync.md`).

## The record
The game typed on the board (js/otb.js), plus `coach: { mode, clock, full?, bot? }`, `source` being the presence of that field:
`otb: true`, `opp` ("Coach" or the bot's name), `oppElo` (the level played; 0 at full strength), colour, result, `term`, date, moves.
The moves are the ones finally played: a taken back or retried move is not in them (the app keeps no record of those).
Same collection, queue, analysis, review and delete as a typed game. No new Firestore path, so no rules change.

One copy: the id is `otb-coach-<gid>`, `gid` made when the game starts and saved with the unfinished place. A reload, a second tab
and an offline game write the same document. One game ended twice (two tabs): the longer ending wins (same length: the later),
finished or pending, and never the reverse (js/merge.js coachBeats); the coach record, XP and daily count take it once.
Size: one document per game. Analysed it is about 250 bytes a ply at most, and a game stops at 120 moves a side, so about 60 KB
at the very longest (the limit is 1 MiB a document). The collection has no count limit; the project's free 1 GiB holds over ten
thousand of the longest games. If a write is refused, the game stays in this device's waiting list and is sent again at the next
start. Nothing older is ever dropped to make room; only Delete game deletes.

## Where it shows
The end screen: "Review this game" (main) and "New game" (quiet); Back leaves. A game too short to keep keeps the old pair.
Games: in the list by date, "vs Coach" (or the bot) with the level and "Coached" / "Exam" / "Bot game". Delete game and Undo work.

## Where it does not count
In memory it is in `S.coachGames`, not `S.games`, so whatever reads his games leaves it out without asking:
rating and level; results, streaks and the day's score; time, tilt and blunder stats; skills; "your usual mistakes" and drills made from
games; roast; weekly and year reports; openings stats and line checks (cards); surprises; lessons from own games; the personal bot;
scouting and opponents; fair play; structures; "review your last game"; the day's games to play or review.
Where the waiting queue or both lists are read, it is left out by name: the week's review pool, the weekly report's wait, the import's
"ready / more later" and deep check budget (js/sync.js), the cloud job (tools/cloud/analyze.mjs), XP for an imported game.
It is read, on purpose, by: the Games list and its search and filters, its review, delete, the backup file, the PGN share
(below), and the check that a game typed on the board is one already kept.

## Shared
Sheet, link, link page, PGN and file name name the opponent only "Coach" or "Bot" (Hebrew on screen), with no username and no
rating: it must not look like a game against a real person. The PGN event is "Coach game" or "Bot game".

## Choices
- A review of a coach game gives review XP and counts as a game reviewed today: the reviewing is real study.
- The review makes no cards by itself. "Fix my mistakes" in it drills this game's moves, as for any game. The drills that collect
  mistakes across games do not take coach games. (An exam game still grades opening cards as it ends, as before.)
- The cloud job does not analyse it; the device that opens the app does.
- An older app version sees a game typed on the board ("Over the board"): shown and deletable, out of rating and results, but in its
  mistake and opening numbers until it updates. It can write card notes (meta.devs) from such a game: this version never shows
  those whose game id is a coach game's (isCoachId) and drops them when Today or an opening tree is next opened. Its learnFirst lines are left: they name real lines and no game.
