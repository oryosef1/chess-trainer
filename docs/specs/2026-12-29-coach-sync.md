# An unfinished game against the coach or a bot continues on another device

## How it worked (versions 101 to 104)
- Coach: one game per profile in `localStorage['coachSave:<profile>']`, rewritten after every move, never sent. It held the game id (`gid`), colour, mode,
  clock and both times, moves, the line being taught. Not kept: the mistakes found, the strength, the time spent per move. Starting a new game dropped it.
- A bot (Me, a Chess.com player): the same in that player's place (`js/resume.js`), for a day.
- A finished game goes to the games list as `otb-coach-<gid>`; ended twice, the longer ending wins (`2026-12-30-coach-games-kept.md`).

## Now (`js/coachopen.js`; `openGames` in `js/store.js`)
One document per profile, `users/<uid>/data/coach-<app|p-id>`, beside the settings: the present rules already allow it, and versions 101 to 104 never
read it. It holds `{ games: { gid: game }, done: { gid: endings } }`. This device keeps the same record in `ctCoach:<uid>:<profile>`, written at every move.
A game carries all that is needed to go on: moves, mode, clock, both times and the time spent, strength, mistakes with their lines, checks, hints, the
bot's state. An open game is kept 7 days, an ending 21 days.

**Joining two copies** (`join`, pure). Only the player's own moves count: the reply after his last one can be made again.
- One copy continues the other: the longer. The same moves: the later. A place is always kept as later than the copy it goes on from, so a device whose
  clock is behind does not lose its time or "play on" to the older copy.
- They went different ways: both stay, the second under `<gid>_<hash of its first other move>`, so every device gives it the same name. The page shows
  both with their last moves and one sentence.
- An ended game is no longer open, on any device, unless he played on from there. A game already in the games list counts as ended (an older version
  finished it).
- Different games: both stay. "New game" no longer drops the old one; only Discard does.

**On the page.** Play the coach shows the newest game in the card it always had, others below it; a bot's games are on its own page. In an open game, moves
from another device come in with one sentence. If it was ended elsewhere, he is told once; a new move here keeps it going.

**Writes.** Each is a transaction joining what the server has; nothing changed = no write. When: 20 s without a move; while he plays on, 3, 5, 8, then
10 minutes after the last one; when the page is hidden or the game left; at the end or Discard; at the start, on reconnecting and at sign-out if
something is unsent. The document is read only while a page that shows it is open. `tests/coachopen.test.mjs` counts a 40-move game.

**Finished games.** The end goes to `done` with its score, so a second device that ends the same game counts it once. Two devices that ended one game in
different ways, both offline: two games in the list, the second under its own id (`otherGame`, `partGame`).

**Accounts.** The record is per account and profile. At sign-out what is unsent stays in it for that account's next sign-in here; the copy older versions
read (`coachSave`) is removed. Deleting the data removes the document. The epoch of the settings is on it, so a device that was away does not bring back
games of an erased profile, and a page still on the erased profile writes nothing over the new one's document.
`coachSave` carries the account's id (`uid`): written by a second tab still open on the account before, it goes to that account's record, never to the
next one's. One without an id, on a device where nobody is signed in (a version up to 104 left it at sign-out), is marked `unsure`: it is offered on this
device, as before, is not sent, and is not pushed out by another game. Continuing it makes it that account's; Discard drops it and tells no account.

## Older versions on the other device
They read and write only `coachSave` on their own device: they do not see the synced game. A game begun there comes along once that device updates. This
version still writes `coachSave`, so a page that goes back to an older version finds its game.

## Limits
- A tab closed at once may not reach the server: its last moves stay on that device until it opens the app again. Played on elsewhere meanwhile, the game
  is then there twice, never shortened.
- A `coachSave` left on a shared device by an older version's sign-out is still shown to the next account on that device, as it was before.
- A big mistake is kept with its lines: about 3 KB for a 20-move game, 7 KB for 40 moves with 8 mistakes. The document's limit (1 MB) is some 140 such games
  left open within one week; over it nothing is lost on the device, but nothing is sent until the oldest are a week old.
- A device whose clock is a week ahead drops the open games of the others from the account when it writes. A day either way is safe.
- News from the other device waits while a question is on the screen (the blunder check, "Retry"): a move made then starts a second copy, and both stay.

## Tests
`tests/coachsim.test.mjs`: random days on two devices with two accounts (`CT_SEEDS`, `CT_SEED`). `tests/coachopen.test.mjs`: the single cases.
`e2e/coachsync.mjs`: two devices in the browser, against the coach and a bot.
