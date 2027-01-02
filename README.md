# Chess trainer

A personal chess-training web app: game review with Stockfish 19, puzzles, calculation, endgames, step-by-step lessons and opening trees.

Progress is saved per account in Firebase (Google, or an email address and a password). Sign-in is limited to approved addresses.

## Sign-in with email and password (what the owner switches on)

The code is `js/mailsign.js`. It works only after this is set in the Firebase console; until then the form says "Email sign-in is not switched on yet."

1. Authentication > Sign-in method: enable **Email/Password** (not "Email link"). Leave new sign-ups allowed (Authentication > Settings > User actions), or nobody can create an account.
2. Keep one account per email address (Authentication > Settings > User account linking, the default).
3. Project settings > General > Public-facing name: a name people will recognise, for it is what the emails are signed with.
4. Authentication > Templates: look at "Email address verification" and "Password reset". The app sets the language (`auth.languageCode`).
5. Authentication > Settings > Authorized domains: the live host is listed.

The rules do not change: an address must be on their list, in small letters, and confirmed. An account by itself opens nothing.

**Before you add an address to the list** (and, once, for every address already on it that has no account), look in Authentication > Users for an account with that address which the invited person did not make. Anyone can create an unconfirmed account with anyone's address. If there is one and it has no data, delete it; never delete an account with data. Tell the invited person to open a confirmation email only after they created the account themselves.

## Opening trees

Five trees (and the starter repertoire, below), each a list of pieces (`id, name, requires, moves, from, why, quiz, plan`, optional `group` and `trap`; the header of `js/caro.js` explains the shape):
White with 1.e4 (`js/white.js`), the Caro-Kann (`js/caro.js`) and the Accelerated Dragon (`js/dragon.js`) against 1.e4,
the Slav tree (`js/dtree.js`) and the Grünfeld (`js/grunfeld.js`, built from the second profile's tree in `js/rep_bini.js`) against 1.d4 and the rest.
`TREES` in `js/app.js` lists them; a game goes to the tree of its first moves (Black's reply decides between two trees for the same move).
Progress is kept per piece id, so a changed line gets a new id.

His White against 1...c5 is the **Open Sicilian** (2.Nf3 and 3.d4): `TREES.najdorf` (`js/najdorf.js`; Hebrew `js/i18n-he-najdorf.js`), since 2026-12-22.
It started on 2026-12-18 as a prep tree for one game against a Najdorf player, and the tree key `najdorf`, the routes (`#najdorf`, `#najline-<id>`) and the
piece ids (`nj-*`) stay, because a card's id holds the tree key: `tests/fixtures/najdorf-ids.json` pins the ids his progress is saved under. It goes with
his White (`js/repcat.js`: `white.with`), in the White slot, so games go to it from 2.Nf3 on (`treeForGame` looks at three plies first).
The **Alapin** (2.c3, the `w-al-*` pieces of `js/white.js`) left his daily plan the same day: `applyRep` moves it to `TREES.white.parked`, where its lines can
still be opened and read, its progress stays saved, and nothing from it comes up (no new moves, no due moves, no spar). Under "More" on the Openings tab,
"The Alapin (2.c3)" has the switch "In your daily plan" (`S.meta.alapinOn`) that puts it back.

A prep tree (none today) is for one game against one opponent, next to the repertoire, not in it: a `TREES` entry with `prep: true`, `slot: 'prep'` and its key
in `PREP_KEYS`. It gets its own row on the Openings tab (with its switch under "More"): a switch (`S.meta.prepOff[key]`, default on) that puts it in the daily plan
(`planTrees()`) or leaves it out (`activeTrees()` is the repertoire, `allTrees()` adds the preps).

The Open Sicilian is checked like the other trees, and the result kept for the unit test; `tools/check_open_sicilian.py` checks the claims in its texts (the claims are in `tools/open_sicilian_claims.py`: a new or changed sentence needs a claim there, or the check fails):

    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/najdorf.js NPIECES w --sf --depth 22 --ends --json tests/fixtures/najdorf-check.json [--cache FILE]
    ~/chess-trainer-tools/.venv/bin/python tools/check_open_sicilian.py
The second profile's Dragon is the owner's through another move order (`binisDragon` in `js/dragon.js`, his `dragon-b` in `js/repcat.js`): 1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Nxd4 Bg7 5.X Nc6
is the owner's 4...g6 5.X Bg7 (5.Nc3, 5.c4, 5.Be2), so every piece from there is shared (same id and cards; `BINI_FIFTH` gives his 5...Nc6 its reason and quiz);
his own pieces (`BINI_DR`, ids `adg-*`) add 4.Qxd4, 3.c3 d5, 3.Nc3, 3.Bc4, 3.c4, 5.Be3 and 5.Nb3, and the 2...Nc6-only lines are left out.
Check them with `tools/check.py js/dragon.js BINI_DRPIECES b --sf --only <ids>`.
The Smith-Morra Gambit (1.e4 c5 2.d4 cxd4 3.c3) is one group of seven pieces, `ad-morra*`: the owner accepts with 3...dxc3 (Stockfish: -0.2 for White, against +0.1 for 3...e5 and +0.1 for 3...Nf6), and the pieces cover 4.Nxc3 Nc6 5.Nf3 d6 with 6.Bc4, 6.Bf4, 6.Bg5 and 6.Bb5, and 4.Bc4. The game note from a real rapid game (3...e5, 7...h6? instead of 7...dxc3) is the `trap` of `ad-morra`; it reads the same for the second profile, who shares the pieces.
`ad-6nxc6-bg5` (6.Nxc6 bxc6 7.Be3 Nf6 8.Bc4 e6 9.Bg5 h6) teaches "Bg5 pins Nf6, so check e4-e5 before ...d5": Stockfish d18 has 9...d5? at +4.3 for White (10.e5!) and 9...h6 at +0.5 for Black; the game note on it is a real game, where White missed 10.e5 with 10.exd5. The second profile reaches it through 5.Nc3 Nc6.
The Anti-Sicilians (second moves other than 2.Nf3 and 2.d4) are four groups of their own plus the four rare ones (`ad-2bc4`, `ad-2b3`, `ad-2b4`, `ad-2c4`, "Other second moves"): Grand Prix 2.f4 (`ad-f4*`, five pieces), Alapin 2.c3 (`ad-alapin*`, five), Closed Sicilian 2.Nc3 (`ad-closed*`, `ad-gp`, four) and the King's Indian Attack 2.d3 (`ad-d3*`, two). One set-up against all of them: ...Nc6, ...g6, ...Bg7, then ...e6/...Nge7 or ...d6/...Nf6, short castling and a central ...d5 (or ...Rb8 and ...b5 against the Closed Sicilian). Against 2.f4 he plays 2...Nc6 3.Nf3 g6 (Stockfish d20: 2...Nc6 +0.09 for White, 2...d5 -0.08, 2...g6 +0.05, so equal; 2...Nc6 keeps the Dragon set-up and transposes into the 2.Nc3 f4 piece, and one move per position rules out 2...d5 beside it, so the old `ad-2f4` is gone). The root piece of each group carries the group's plan in `plan.text`. Two game notes: `ad-f4-h4` (5.h4 d6? instead of 5...d5!, and 14...O-O-O?? instead of 14...Na5!), `ad-alapin` (2.c3 g6 3.d4 c4? 4.Bxc4; the 8...Nxd4? trap moved to `ad-alapin-2`). `tests/antisic.test.mjs`; check with `tools/check.py js/dragon.js DRPIECES b --sf --depth 18 --ends --only <ids>`.

## The Openings pages

Step 4 of the UI plan (`docs/specs/2026-12-22-ui-plan.md`). Pure logic in `js/openpage.js` (chapters, which line is next, which surprise follows a
line), HTML in `js/openui.js`, styles in `css/openings.css`, wiring in `js/app.js` (`vOpenings`, `vTree`, `vCaroLine`, `surAfter`, `vScout`,
`vPrepList`, `vPrep`). The tab has one row per opening, one main button, "Next opponent" and a closed "More". Every opening has the same page: progress
in one line, chapters as closed rows, one main button. The Open Sicilian is a chapter of White on these pages only (its tree, routes and ids are as
before; `#najdorf` opens White with that chapter open). A line page is the board screen with one sentence of the plan and a closed "More". Surprises
follow lines: after a line is learned or reviewed, at most one due surprise that starts from it is one more question, with Skip, 3 a day at most
(`followUp`, `S.meta.daily.surFollow`); nothing counts them as due anywhere, and `#surprise` still asks all due ones. Tests: `tests/openpage.test.mjs`,
`e2e/openings4.mjs` (`CT_E2E=openings4`, needs `CT_BACKUP`; `CT_SHOTS=<dir>` saves every screen).

Gambits to try (spec: `docs/specs/2026-12-24-gambits.md`): the Evans (`js/evans.js`) and the Vienna (`js/vienna.js`; Hebrew of both in
`js/i18n-he-gambits.js`) are two small White openings under White on the Openings page, each off until started (`S.meta.gambits`). Where one has
another move than White's lines, a drill says which opening is asked and the other move is not a miss; a game check counts both as book
(`otherOpening` in `js/truth.js`). Check them like the other trees: `tools/check.py js/evans.js EPIECES w --sf --depth 22 --ends --json
tests/fixtures/evans-check.json` (the Vienna: `js/vienna.js VPIECES`, `vienna-check.json`). Tests: `tests/gambits.test.mjs`, `e2e/gambits.mjs`.

Starting an opening over ("Start over" under More; `js/openreset.js`, wiring in `js/app.js` under "an opening started over", `tests/openreset.test.mjs`,
`e2e/openreset.mjs`): the picked openings lose their learned lines and move cards. `S.meta.opReset[<tree>] = { at, start, undone }` is the record (the key ends in
`-s` for the starter repertoire); anything of that opening learned at or before `at` is dropped on every device (`applyResets`, `pruneResets`), in memory only, so
a stale device cannot bring it back and nothing learned again is deleted. What went is kept 90 days in the deck document `opundo-<tree>` ("Undo" right after,
"Bring back" in the sheet). The day's new moves stay his setting; while lines he knew are left the young-opening cap is off. Nothing kept counts as known: every line is taught like a new one
(the guided step, one run from memory, the plan; after a slip only the missed moves again until each is right once without help, and the whole line is not run again). A line learned before the reset has one item in its ⋮ menu during the guided step, "I remember it: play it
from memory": from memory at once, one clean run is enough, and a slip goes back to the three steps (`piece(…, fromMemory)`).
Lines that are switched off at that moment (the Alapin, under More) are not part of it: they keep their lines and cards, and so does a card they share with the
others (the first move, a few transpositions), which may then still be due there. The record lists them (`keep`), so they also stay on the other device and after they are switched on again; the sheet does not count
them. A record made before this rule has no list and took them; Undo and Bring back give them back.

## The starter repertoire

What a profile with no trees of its own gets, and what a new player at about 1000 starts with (spec: `docs/specs/2026-12-22-starter-repertoire.md`).
Three trees, 61 lines (`js/starter-white.js`: 42 for White with 1.e4, in `SW_ORDER` the short answers to every common reply first, then the deep lines; `js/starter-black.js`: 11 against 1.e4 and 8 against 1.d4 and the rest; the shape of a piece is
`js/starter-make.js`, the same as `PIECES` in `js/caro.js`, ids `sw-*`, `sb-*`, `sbd-*`): the Italian (c3 and d4, or the calm d3) with Legal's mate and the
Blackburne Shilling, the Petrov and the Philidor, the Alapin against the Sicilian, the Advance against the French and the Caro-Kann, the Scandinavian;
as Black the Two Knights (the Fried Liver danger), the Berlin, simple answers to the Scotch, the King's Gambit, 2.Bc4 and Scholar's mate, and against
1.d4 the Queen's Gambit Declined and a London-proof set-up. Each line is 8 to 12 moves, every group has a plan, every line a quiz, about a third a trap
card. Names: "Starter repertoire — White", "— Black vs 1.e4", "— Black vs 1.d4" (the app keeps one slot per tree, so Black has two).

Openings > Choose your openings (`docs/specs/2026-12-28-choose-openings.md`, `#choose`) adds three sets a starter player can pick: the Queen's Gambit
(`js/starter-qg.js`, White, beside 1.e4 or instead of it), the Sicilian (`js/starter-sic.js`) and the King's Indian (`js/starter-kid.js`). The choice is
`S.meta.gambits` by catalogue id; a set switched off keeps its cards. The first three trees are checked like the others:

    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/starter-white.js SW_PIECES w --sf --depth 18 --ends
    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/starter-black.js SB_E4PIECES b --sf --depth 18 --ends   (and SB_DPIECES)

(0 errors; every line ends at −0.3 or better for its side at depth 18). After a changed plan in `js/starter-white.js`, `-qg`, `-sic` or `-kid`: `tools/plan_ends.py` with that id
(does castling or the plan's first move lose something at the end of the line? its head says how; the test reads `tests/fixtures/plan-ends.json`). The trees fill the keys of other trees by the catalogue (`js/repcat.js`:
`starter-w` is the `white` tree, `starter-e4` the `caro` tree, `starter-d` the `d` tree; `starter: true` keeps the other trees' crests off them), so their move
cards are `c-<key>-<hash>` of the position and the move, like the second profile's. `js/starter.js` (pure) decides which trees a profile has: `S.meta.repMode` is
`'starter'`, `'own'` or unset; unset follows the profile (its own picks when it has any, the owner's and the second profile's, else the starter trees). `effRep` is the rep
`js/app.js` builds its trees from (`hasRep`, `applyRep`, `metaEarly`); the profile's own picks (`S.meta.rep`) are never changed by the switch and are kept,
switched off, with their progress. The switch is "Your repertoire" under "More" at the bottom of Openings (Starter | My own; My own is off for a profile with
none). Hebrew: `js/i18n-he-starter.js`. Tests: `tests/starter.test.mjs`, `e2e/starter.mjs` (`CT_E2E=starter`, with `CT_BACKUP` for the owner profile).

### More opening sets

For players of about 400 to 1200 with other first moves (spec: `docs/specs/2026-12-28-more-openings.md`), in the same shape: `js/starter-qg.js` (`SQ_PIECES`, `sq-*`: the Queen's Gambit
for White, 21 lines), `js/starter-sic.js` (`SS_PIECES`, `ss-*`: the Sicilian with the Accelerated Dragon set-up, 22) and `js/starter-kid.js` (`SK_PIECES`, `sk-*`: the King's Indian
set-up against 1.d4, 1.c4, 1.Nf3 and the other first moves that are not 1.e4, 27). In each order the first six lines are short (4 to 7 moves) and answer the opponent's common replies; the deep lines come after. Checked like the starter
lines (`w` for the first, `b` for the other two; the King's Indian lines may end at −0.8). Hebrew: `js/i18n-he-openings2.js`. Tests: `tests/starter2.test.mjs`.

## Your own openings: moves from your games, and saving as PGN

Spec: `docs/specs/2026-12-27-own-openings.md`. The changes live in one `own` document per tree (`js/own.js`: moves changed, lines added or imported, answers), laid over the built-in lines.

**Names and groups of his lines, and lines cut short** (`js/ownname.js`, display only: the stored document is not changed). A line of his goes under the group its moves belong to (3.exd5 in the French under "Against the French"): the app group that shares the most first moves with it, with at least one move of each colour. It is named by the file's title or chapter when that says something, else by the opening from `data/openings.json` and its distinguishing moves ("French: 2...d5 3.exd5"); names the app made up ("Chapter 1", "Main line") count as nothing said. A built-in line cut short by a change takes a new name when the old one speaks of a move it no longer has, and lines cut at the same place are shown once; their cards are kept, and Undo brings lines and names back. A group that holds a line of his own is the last to be folded into "Other lines" (`chaptersOf`, `js/openpage.js`).

**After an import** (`js/ownimportui.js`): "Learn the next line" opens the first of the lines just added that still has something to learn (`addedToLearn`); when all are known it says so and offers "Open the opening". When the import will end lines early, one sentence above "Add" says how many ("12 of your lines stop at 4.c3. Their progress is kept."), counted by applying the import to the lines (`planImport`, `js/ownimport.js`).

**Words a newcomer may not know** (`js/words.js`; `tests/words.test.mjs`, `e2e/starter.mjs`): the first of each on a page has a dotted line, and a tap on it shows one short meaning (English and Hebrew are both in that file). The page's text is not changed, so the translator is not in the way; a word inside a button or a link keeps the button's action. The arrow and close buttons' screen-reader names are translated in `js/i18n.js` (`ariaName`).

**A move often played** (`js/keepmove.js`; `tests/keepmove.test.mjs`, `e2e/keepmove.mjs`): one quiet row on an opening's page, above More (two short lines: "You often play 4.d3 (8 games)." and "After 3...Bc5. Keep it?"; on a page that already has 12 actions, such as White with its chapters, it sits at the top of More, and the closed "More" line says "You often play 4.d3"). Opening a page writes nothing to his data: the engine's words for the row are kept on this device only, per account and profile, at most 200, and go with sign-out and "Delete my data"; words a lesson kept in the deck are read too. A move counts when it was played in 5 games or more that the app has (his own games from the start position; not games against the app), differs from the lines' move there or the lines have no answer, and was played in half or more of the last 10 games that reached the position (by game date). Counted by position. The engine looks first; with no answer there is no row. A move 10 points of winning chances or more weaker than the engine's is never offered; the row says the line's move is better only when one search of both moves puts it at least 10 points ahead, and otherwise there is no row. The sheet is the one for changing a move, with the position on a board. One row per opening, the most played first; after "Keep" or "No, keep my line" the next comes a week later at the earliest (an answer dated more than an hour ahead does not count for this), a refused move never comes back, and Undo takes the answer back. Answers are `keep` entries of the `own` document, merged entry by entry. A "no" later than a change on another device wins over it (`heeded`), and a line added there ends before the refused move; a change made from the board after the "no" stands, and Undo right after it goes back to what was in force, not to the refused move.

**Save as PGN** (More on an opening's page; `js/ownpgn.js` with `js/pgn.js`): one chapter (game) per group of lines, the lines as variations (a Lichess study holds 64 chapters, so not one game per line), his notes as comments, his colour in `Orientation`, the app's key of the opening in `CtOpening` (a gambit's lines come back to it, not to White), moves that also count as right as variations after the asked one. The app puts no name of a person, no game and no link into it: `White` and `Black` are "?". The names of the openings and of their groups, and his notes, are written as they are. So a group that came from an imported file can carry a person's name into the saved file. It is named by the file's `ChapterName` or `Event` (an `Event` can itself be "Ann - Bob"), or by `White` in a game nothing marks as played between people. The marks, judged game by game: a result, a rating, a time control or a termination, or a name in such a game, or a name that is `White` in one game and `Black` against someone else in another. A file with `Result "*"`, no rating, no clock and no name on both sides can still give a `White` name. A line title that is exactly a chapter's name reads as a name on both sides, and that chapter gets a neutral name. Groups imported before this rule may carry a name; they cannot be told apart and keep it. Read back into an empty account it gives the same lines and notes, except in the built-in White (both sets) and Caro-Kann trees, where the built-in lines answer one position differently by two move orders (4 and 5 lines come back cut short).

**Your changes** also lists notes a file brought without a new line, with Undo.

## The seed games name no opponent

The repository is public, so `data/games-seed*.json` carry no opponent: `opp` is empty and `term` says "Opponent won ..." (`tools/seedlib.mjs`
`writeSeed`, which every seed tool writes through; `tests/oppnames.test.mjs` guards it). The signed-in profile still sees the names: `js/oppnames.js`
reads them from Chess.com's public month files, once per device, behind the new-games check, and keeps them in this browser per account and profile
(gone at sign-out). A name read this way is never written to the account or to a file (`asStored`, `ownName`), and the fair-play check is not asked
about it unless it already has an answer. Until it is known the screens say "Opponent" (`oppName` in `js/i18n.js`). `e2e/oppnames.mjs` fakes Chess.com.

## Profiles and their config

Each profile's choices live in its saved data (`S.meta`; spec `docs/specs/2026-12-19-new-users.md` section 0): `rep` (its trees by catalogue id,
`js/repcat.js`: `{ w, e4, d, prep, kept }`), `games` (rapid, or rapid and blitz), `rules` (the game rules), `seed` (games analysed offline that ship
with the app), `owner` (the lessons' own-game positions are his: they ship without the opponents' names, his own games name them), `legacy` (the
claude.ai version's texts) and `cfg` (the config's version). `js/profile.js` `configure` writes it once (`applyConfig` in `js/app.js`): a legacy
profile's own, else the defaults (no trees of its own, no seed, rapid, no rules) once the profile has a username or progress; a profile with no trees of its own has the starter repertoire (below); a fresh profile sees a welcome
card on Today (the username form, a backup file) until the first run is built. A save without a username takes the one its games name
(`inferUser`). The device keeps a copy of the config (`ctCfg:<profile>`) for a start whose saved data does not load. `js/legacy.js` is the one
file that knows the owner's and the second profile's names (`migrate`); `tests/deor.test.mjs` fails when another file in `js/` names them. `?dev` opens as the owner (the
backups' player), `?dev&fresh` as a stranger, `?dev&loadfail` as a start whose saved data did not load (`CT_E2E=stranger,deor npm run e2e`).

A release has its own steps (below, "The service worker"); after it, `node tools/live.mjs [backup.json]` checks the published files against
`shell.json` and plays them as a new visitor and as a returning player.

## The first run: what a newcomer meets

Spec: `docs/specs/2027-01-01-first-run.md`; `tests/firstrun.test.mjs`, `e2e/firstrun.mjs`.

- **Is this you?** (`js/whois.js`) A typed Chess.com or Lichess name shows the public name, rating and number of recent games before anything is imported. Each entry is kept (`meta.entries`, with the device) and each game it brings is stamped (`g.via`), so that correcting a name on the same device can remove what the wrong one brought: never a game reviewed, typed by hand or brought by another device. It asks first; removals are marks in the synced settings (`wrongDel`, merged like `otbDel`).
- **Straight to the newest game** (`js/firstrunui.js`, `#first`): a puzzle at the newcomer's level while the first game is read, then "Your last game is ready" with the button "Review your last game". Today leads with it until a first review (3 days at most); a newcomer's games step reads "Play 1 game".
- **"Your line"** (`js/starter.js isYourLine`): said only of an opening he chose, learned a move of, or added; a starter set he was only given is not his (reviews, the opening panel, surprises, the coached game).
- **Over the board** (`js/addgameui.js`, `#addgame`): from the welcome and from Games, both sides' moves on a plain board, "Review this game" from 10 moves each.
- **A newcomer** is a profile whose config was made with nothing saved (`meta.simple`, `js/profile.js`). Their level is the games', else the rating given, else the site's, else 600; lessons are one list with a level on every row (`js/lessonlevel.js`).
- **Less to meet** (`js/lite.js`, the one list): newcomers are not shown the drills and pages listed there; Settings has "Show everything". Nothing is deleted, every address works, and older profiles see every screen as before.
- The shared game page (`game.html` / `view.html`) has one quiet link to the app.

## Move cards

Opening moves are remembered one position at a time (spec: `docs/specs/2026-12-16-move-cards.md`). `js/cards.js` is pure (no DOM, no store) and holds the card ids, the registry of each tree, FSRS-4.5 (the next look comes when a move's recall has fallen to 0.95: a move always right is asked on days 1, 4, 11, 26, 56), the due rule, the run builder, the daily budget, "ensure cards" (moves old line progress over) and the game grader; `js/app.js` wires it to the tree page, review runs (`reviewMoves`, `pieceRun`), learning (`piece`), Today, sparring and games. A forgotten lead-in move counts (spec: `docs/specs/2026-12-24-remembering-openings.md`): in a review, the first wrong move on a lead-in move that has a card is a slip of that card (due tomorrow, once a day per move, asked again at the end of the session); a right one is not graded. A piece is "taught" when its `k-<id>` marker exists (unlocking, due work, sparring and surprises go by that); the schedule is in the cards, saved one document per tree in the `cards` collection (`store.putCards`, also in the backup). Hebrew for the new screens: `js/i18n-he-cards.js`. On `?dev` on localhost, `window.__ct` gives the e2e tests the state and card functions.

What you remember (spec: `docs/specs/2026-12-24-remembering-openings.md`): the Openings rows, an opening's page and its chapters, Profile > Lines, the "Start over" sheet and the end of a review count the lines you remember, not the ones taught: "You remember 12 of 125 lines, 3 more to prove." (the last part and the lighter part of the bar only while some are taught and not yet remembered). A move is held (`held` in `js/cards.js`) when you got it right on a day after it was taught, its next look is 2 days or more after the last one, and its recall today is at least 0.8; a line is remembered when all its own moves are. A line's "recall n%" is the product of its moves; the sheet shows the average of the taught lines' numbers. Nothing is saved for it: it is computed from the cards, once per redraw (`rememberedIn` in `js/app.js`), so the number can go down.

Clean runs (spec: `docs/specs/2026-12-24-remembering-openings.md`): the day's record counts `runs` (review runs played to their last card, first asks only, with "I play them") and `clean` (those with no slip on any of your moves, lead-in included). Both stay in `S.meta.hist`, the larger number wins in a merge, and no page shows them.

## The Human opponent

"Plays like a human" (spec: `docs/specs/2026-12-19-human-bot.md`): Maia-1 (CSSLab, GPL-3.0), the nine nets 1100 to 1900 in `models/maia1/` exactly as published, read and run by `js/maia.js` (our own protobuf reader and 6x64 SE-ResNet in plain JS, no onnxruntime; 1.3 MB a level, about 60 ms a move, 240 ms at the phone's 4x CPU throttle). `js/human.js` is the API (`humanProbs`, `humanMove({ fens, level, temperature })`, nets loaded on first use, in `js/maia-worker.js`; the service worker keeps them in `models-ct`). It is a chip row in "Play it out" (`S.meta.oppLevel = 'h1500'`) and "Like a human" after the book in sparring and prep (`S.meta.sparOpp`). How well it matches real 1400 to 1700 opponents' moves, and the other options: `tools/human_sf.mjs` (Stockfish lines, cached), `tools/human_eval.mjs [--fit]`, `tools/human_levels.mjs`, `tools/human_perf.mjs`; results in `docs/measure/`. Tests: `tests/human.test.mjs`, `e2e/human.mjs` (needs `CT_BACKUP`).

## Opening explorer

"What people play here" (spec: `docs/specs/2026-12-19-opening-explorer.md`): a month of lichess games (CC0) as static shards in `data/explorer/`, read lazily by `js/explorer.js` and kept offline by the service worker (cache `explorer-ct`). The panel is on the analysis board, the game review's step-through and the opening line screen. The data is built by `tools/explorer/` (its README); the source month and thresholds are in `data/explorer/manifest.json`.

On a phone the opening panel and the explorer stand below the rest (the review: `#rv-lower`, the analysis board: `#alower`), and that block never gets shorter while the screen is open (`keepTall` in `js/app.js`; in the review the coach too): their heights differ by up to 600 px from one position to the next, and stepping with ▶ or tapping a move must not move the page (`e2e/analyzehere.mjs` steppers and flicker checks).

The analysis board on a phone (upright or on its side) reads from the board down: the evaluation bar, the moves (one line that scrolls sideways, variations in brackets along it), one line with the engine's best move (a tap opens the three lines, a tap on one of those plays it), then the coach card, the graph and the rest. Nothing above the card changes height, so the card may grow and shrink with its words (`e2e/analysis.mjs`). "The problem only shows a few moves later" is said only when the line ends with something to see: material, mate, or a pawn about to queen (`js/reason.js`, also used by the review); otherwise what the best move would have won, if proved, or how the evaluation changed.

## Opening sparring

"Play it out" at the end of a line starts it from that line. Pick a tree, a group or a line, recall it from memory, then (Spar) play 10 moves on against "Like your opponents" (spec: `docs/specs/2026-12-18-sparring.md`). `js/spar.js` is pure: scopes, end lines, the draw, `judge`, the calibrated opponent (`clubProbs`, tuned on `tests/fixtures/spar-opp.json`, made by `tools/make_spar_opp.mjs` with native Stockfish), the play-out `verdict`, and `bookWalk` (the walk `caroMatch` uses). Its words are in `js/spartext.js`, their Hebrew in `js/i18n-he-spar.js`. The screens are `vSpar`, `sparRound` and `sparShowVerdict` in `js/app.js`; the play-out is `playOut({ exam: true, maxMoves, onDone })`. Tests: `tests/spar.test.mjs`, `e2e/spar.mjs` (`CT_SPAR=main,learn,plan,bini,screens` picks parts).

## Analyze from here

On the screens where he learns or practises moves (a tree line's guided and from-memory rounds, `piece`; move cards, `pieceRun`; surprises; sparring rounds, play-outs and the verdict; a line page and its trap; lesson and course boards; a puzzle once solved or shown, "Is it safe?" once answered) the top bar has an analysis button (A on a computer). A screen registers what its board shows with `anaHere(fn)` (`fn() -> { start, moves, color }`, or null while a question is open); `js/anahere.js` is the pure part (the moves from move 1, `anaArgs`, `lineShown`, `prefixTo`, `gameLineTo`; `tests/anahere.test.mjs`), and a step-through (`boardDemo`) on the same board counts as what it shows. `anaOpen` keeps the screen as it is (its `<main id="view">` hidden with its board, closures and counters; its flow waits in `anaIdle`/the move browser; its pace timer paused), draws the analysis board in a second `<main id="anaview">` (`anaBoard`, which the `#analysis` page uses too) and pushes a history entry: Back (the phone's, the top bar's, Esc) pops it and the screen is back at the same move (`anaClose`); going anywhere else from it leaves both (`route` calls `anaShut`). Nothing is graded meanwhile. `e2e/analyzehere.mjs` tests it (`CT_AH=line,cards,spar,puzzle,flip,steppers`), with the steppers check: ◀ ▶ of a step-through keep the page where it is.

Variations on the analysis board (`e2e/anavars.mjs`): the moves it opens with (the review's "Analyze here" hands the whole game; sparring's Analyse and the prep pages hand their line) are the main line; a move that is not the main line's next move opens a variation under the main move it replaces (`place` in `js/rvlines.js`, the review's own module, with `share` so a fork shares its entries) and never deletes a main move; the same move steps on. `anaBoard` keeps a tree of entries `{ fen, uci, san, prev, k }` (the label and coach are made once per entry) and `line` is the path shown. The list shows the variations inline in brackets (`blockHtml`), each with a ×; tapping a move jumps to it, "Back to the game" (the bar's button, Esc, Enter) returns to the branch point, ◀ ▶ and the arrow keys step the path. A free board (no moves) makes its first line the main line and a take-back plus another move a variation (button: "Back to the main line"). The variations of a handed game live as long as the page (`recOf('ana:' + start + moves)`), not in the saved data, apart from the kept board below. Promote to main line is not built.

The board is kept (`js/anakeep.js`, saved through `js/resume.js`: per device and profile, for 24 hours; `tests/anakeep.test.mjs`): opening the plain board (the tab or a link with no position) brings back the last board, with its variations, the move he was on and the side it was seen from, also after a reload. A position from another screen ("Analyze here", a game, a line) opens that position; it becomes the kept board only once he plays a move on it (or deletes a variation). A position he sets up or a PGN he pastes is kept at once. A fresh board: ⚙, New board; Set up position, Start position, Analyse does the same. The "Set up position" button stays in the bar inside a variation too (on a phone Flip is then only in the ⋯ menu). In the opening panel, "You left ... here" and "... is not in your prep" are said only on the move that left the tree.

Set up position (`js/setupview.js`; the logic in `js/setup.js`, `tests/setup.test.mjs`, `e2e/setup.mjs`): the analysis board's button opens a screen over it with the board, a row of white and of black pieces and an eraser (tap a piece then squares, the same piece again takes it off; drag onto, on and off the board), Clear, Start position, Flip, whose move, one paste field and Analyse. Castling is what the kings and rooks allow after a change by hand. A short FEN is completed (`readFen`); a position that cannot be analysed gets one sentence (`problemOf`) and Analyse is off. A pasted PGN opens at its last move with its side lines in the move list (`readPgn`, `seedVars`). His last 8 games are under "Open one of my games". The screen has its own history entry: Back returns to the board as it was.

"From a photo" on that screen (`js/photoview.js`; spec `docs/specs/2026-12-28-position-from-photo.md`; `tests/photo.test.mjs`, `e2e/photo.mjs`): a picture chosen, pasted or dropped is read on the device (the board finder `js/photogrid.js`, a small network `js/photonet.js`, weights `models/photo/` fetched at the first use and then kept) and fills the set-up board, with unsure squares marked, "Rotate the pieces" and "Fix the corners". Screenshots and camera photos of a screen or a diagram, not of a wooden board. Training: `tools/photo-train/README.md`.

PGN export and sharing (`js/pgn.js`, `js/pgnshare.js`, `e2e/pgnshare.mjs`, `tests/pgn.test.mjs`): a share icon in the game review's top bar, Share in the analysis board's ⚙ sheet (a row of the Games list is one tap to its game; Share is in there). One in-app sheet: Copy PGN, Share (`navigator.share`, text and a `.pgn` file where `canShare` allows; hidden without it), Download .pgn (`me-vs-opponent-date.pgn`), Open in Lichess analysis (`https://lichess.org/analysis/pgn/<encoded PGN>`, checked in a real browser, side lines included; names without `_`, which Lichess reads as a space; no link when over 6500 characters), Copy FEN. Two remembered options: side lines as variations (`pgnVars`, on) and labels as NAGs, words and `[%eval]` (`pgnLabels`, off). Clocks `[%clk]` are always in. A side line at the end of the game replaces no move and is left out.

Sharing a game by link (`js/gamelink.js`, `js/shareana.js`, `js/sharetext.js`, `game.html` / `view.html`, `js/gamepage.js`, `css/game.css`, `css/gameview.css`; `tests/gamelink.test.mjs`, `tests/sharelink.test.mjs`, `e2e/gamelink.mjs`; spec `docs/specs/2027-01-01-shared-analysis.md`): the first thing in the Share sheet. The link carries the whole game after `#g=`, so nothing is uploaded and the server never sees it, and it opens for anyone without signing in. With "Include the analysis" (on until turned off, pref `linkAna`) it is `view.html#g=2...`: evals, labels, accuracy, best and reply lines, clocks, how it ended and the side lines, shown with the graph, the eval bar, key moments, counts and a sentence on each bad move. Off, or with nothing analysed, it is `game.html#g=1...`: the moves, names and result. PGN, .pgn, FEN and Lichess are folded under it. Links already sent must keep opening (`tests/fixtures/gamelink-v1.json`): a new format gets a new first character, and the old one stays readable. `view.html` is `game.html` under another name; change them together.

Trying moves on the shared page (`js/linetree.js`: the side lines' tree, shared with the review; `js/linekeep.js`: lines kept in localStorage; `js/pageengine.js`; `tests/sidelines.test.mjs`, the `try-*` checks of `e2e/gamelink.mjs`): the reader moves the pieces at any position; a move that is not the next one shown starts a line of their own, kept on the device for that link. Only then is the lite engine fetched (one thread, no `SharedArrayBuffer`: GitHub Pages sends no COOP/COEP and the page registers no service worker; 1.87 MB, about 1.2 MB compressed), for the eval bar, the eval chip and the best reply. The page loads neither `js/app.js`, `js/engine.js` nor the database (`CT_ONLY`/`CT_TRY=phone-en-dark-ana` run part of the browser test).

Side lines tried in a game's review are kept the same way, by game id (key `ct-lines`: 12 lines, 100 games, moves only), so they are there after a reload and go along in Share and the PGN.

Analysis options: the ⚙ in the analysis board's top bar opens a sheet with Engine, Best-move arrow, Eval bar, Engine lines, Move feedback and Opening explorer, and a one-tap Hide engine / Show engine. Each is a pref (`anaEngine`, `anaArrow`, `anaEval`, `anaLines`, `anaFeedback`, `anaExplorer`; `ANA_PREFS` in `js/looks.js`, all on by default, migrated), kept on the device and applied at once. The engine off asks for no search at all (`engine.requests()` counts the screens' searches; `cancelOwner` stops the running one) and, because the arrow, eval, lines and feedback all come from a search, shows none of them; the other switches keep their value for when it is back on. The explorer switch is only the pref until the explorer panel lands. `e2e/anaopts.mjs` tests each switch and the request count.

◀ ▶ under the board (`boardNav`, `navHtml` in `js/app.js`): on a tree line (`piece`, every step), move cards (`pieceRun`), a surprise after its answer (`viewWalk`), the line page and lesson/course lines (a step-through's steps); ← → Home End on a computer. ◀ looks back (read-only, `lineBrowser`/`Board.view`), ▶ comes back and stops at the move he is asked; in the learn step ▶ on the live position plays the line's next move for him. "Back to the current move" while he looks back. On a phone the review's move list sits right under the board.

Flip board: the top bar's Flip (F on a computer) on every screen with a board turns it (`Board.flip()`: cm-chessboard's `setOrientation`, never during a drag; a half-made tap move is dropped, input comes back). `FLIPPED` lasts while the screen is open, and a new board of the same drill session comes turned too (`flipHook` in `js/board.js`); `route` turns it back. The analysis board turns itself (`#aflip`, `noFlip` boards; a set-up position takes the set-up screen's side); what a screen paints over its board by square registers in `ONFLIP` (the review's badges).

## Game review

`#game-<id>` is a short review (spec: step 3 of `docs/specs/2026-12-22-ui-plan.md`): up to **3 key moments** on the board screen, opening on the first, and a short **end** (one thing to remember, on its board; under the lesson, what the better move does or only its name, never where each move left him; when he left his own opening line, one more line says where and opens that line, `leftOwnLine` in js/app.js). A **start** page (the result, one sentence on what decided the game, one button) stands in front only where there is something to ask or say: a game reviewed already, one with no moment, one with a fair-play note, the game a computer's Games list opens by itself, and while nothing can be asked yet. `#game-<id>-full` is the **full game**: the summary, move by move with labels, the graph, engine lines, Retry, Fix my mistakes, Analyze from here and share (`docs/specs/2026-12-16-game-review.md`). Full game is in the "..." menu of the start, of each moment and of the end, and is a button at the end. A deep link with a ply (`#game-<id>-<ply>`) opens the move by move there; a game still waiting for its analysis opens on the summary.

The moments are his own mistakes, the biggest result changes first (`keyOrder`), shown in move order; left out: a game already lost (under 30% before his move; a Miss also when he was under 30% before the opponent's slip, unless he stood at 50% or more just before his own move), a played move within the rule (by the stored line of its position, or by the position after it), and the same missed move twice within a few plies. A clear missed win is always one of them. While the deeper check runs, a moment is shown only once the positions it rests on are checked (the one before his move, his, and the one after: `sureMoments`), and the check takes the moments' positions first (`checkNext`), so the first question opens after about three searches; the rest is checked behind it, and a moment the check does not confirm is never shown. A game pasted or imported by itself is ready as soon as its first moment is checked (`restCheck` in `js/app.js` finishes it). Each shows the position before his move and asks for one better than the move he played; Hint marks the piece, a second Hint shows the answer, and two wrong tries show it too. A try is graded as Retry grades one (`gradeKey`, `gradeMove` in `js/retry.js`, `engine.retryDepth()`): a mate and the stored best move are right; another move is settled by the stored lines only when they reach the depth floor, else by the engine, with "Checking…" and the board locked meanwhile; a failed or late search says "Couldn't check that move", never wrong; leaving the moment drops the check. The move he played in the game is wrong and says so. A move that is not the best is right too when it passes `goodEnough` (`js/retry.js`): it repairs the mistake (`repairs`: under 10 win % from the best and at least 70 % of what the played move lost won back; not on an only move where it changes the result, win to draw or draw to loss), or it is clearly better than the played move (`closer`, more than 7 win % above it) and keeps the result of the best (`keeps`: the best wins, 70 % or more, and his move still wins and is under 15 from it, so a forced mate is not traded for a much smaller win; or the best is level and his move is not lost and under 10 from it): "Good", "<the best move> is stronger.", Next. A move clearly better than the played one that keeps neither is neither wrong nor a try: "Closer", "Better than X, but there is a stronger move.", Hint and Show me, and he looks on. Then one word, one sentence and Next. The sentence names the better move first ("Better was Nd5: after e5 he answers dxe5, …", `betterSay`; not the sentence why the move he tried is wrong, which he got after his first try), and every caption under a move in "Show me" is about that move. "Show me" first plays the move of the game and his best reply, with one caption (what the reply mates, wins, forks or threatens, when the board and a long enough line prove it; else where he stands), then "Better move" and its line, one move per tap. The menu has "What happened after …": the moves of the game.

A game is **reviewed** when its key moments are answered (`kp` and `km` in its `reviews` document; `right` lists the moments answered right without the answer shown, merged between devices as a union and ignored by a version that does not know it; `reviewState` in `js/review.js`, which still counts a review finished under the earlier rule), so the Today plan's rated-game gate reads it as before. A game with no real mistake to go through says so and is reviewed by opening it. Picking, state and every sentence are pure (`js/keyrev.js`, proved from the board and the stored lines; `tests/keyrev.test.mjs`), Hebrew in `js/i18n-he-keyrev.js`, the screens in `js/keyrevui.js`, styles in `css/keyrev.css`, the browser test `e2e/keyrev.mjs`.

**A game typed in by hand (over the board)** (`js/otb.js`, `js/otbui.js`; `tests/otb.test.mjs`, `e2e/otb.mjs`): on the analysis board, when the main line starts from the normal position, has 10 full moves and is not a game handed over to the board, a quiet "Review this game" stands beside the move strip (on a computer, above the move list). Its sheet asks the side (preselected: the bottom one), the result (preselected only for mate, stalemate or too little material), if he likes the opponent's name, and the date it was played (today unless he picks an earlier day; it is the date in the review, the list and the PGN, and is not part of the id); then it is a normal saved game with `otb: true`, analysed by the same queue, and he lands in `#game-<id>-full`, which says it is being made until the analysis is done. It has no site, link, clock, time control or rating (those fields are '' or 0), so it stays out of rating numbers, clock and time-control statistics, site counts, the fair-play check and every request to a site, is never hidden by the speed filter, and reads "Over the board" where others show the speed. It counts for his mistakes, missed moments, opening checks and waiting reviews. The id comes from the moves alone, so the same game typed again opens the one he has. Its link carries no name where none was given (the page it opens says White or Black); its PGN says White or Black. Only these games can be deleted (the review's menu, with a confirm and Undo; its practice cards go with it). A deletion leaves a mark in the synced settings (`otbDel`, id -> `{at, off}`, the newest `at` wins, the latest 200 are kept), so that another device that still holds the game neither shows it nor writes it back; Undo, or typing the game again, switches the mark off. Only typed games are ever marked, and older versions of the app ignore it. While it waits it goes to the database like any waiting game, never over a finished copy (another device may have analysed it already: that one is taken), and this device keeps it until it is analysed, through a reload or a time offline.

## The review's Retry

Retry (and "Fix my mistakes", which reuses it) grades the move he tries against the best one with both values from one search, so both are at the same depth (`js/retry.js` `gradeMove`, `tests/retry.test.mjs`): the stored lines when they hold his move and reach the depth floor, else one search of his move and the best one together (`engine.search(fen, { depth, movetime, multipv: 2, only: [best, uci] })`, UCI `searchmoves`), again to the floor if it stopped shallower; a stored value counts only at the floor or deeper. Right within 5 win % of the best (the rule of `goodMoves`); a grade from that search allows 2 more (`MARGIN`), except for the move he played in the game: a wrong "Not this" on a good move is worse than a slightly weak move passing. A search that fails, comes back empty, stays below the floor, or has not answered 15 s after the engine was up ("Show me" is offered after 3 s) says "Couldn't check that move. Try again.", never "Not this one". The review's deep check, stopped by a Retry's search, goes on after it with the engine's hash and the lines it already had, at most 1.25x its nodes in all (`engine.search(..., { resume: true })`, `tests/resumesearch.test.mjs`; only the review's check asks for it, other background searches start over). Wrong: his move stays on the board with his opponent's best reply as an arrow and one sentence why (`whyNotText`), then Try again (Enter) or Show me; right: "Yes, that works", the engine's move as "Also good", Next mistake (N). A move that passes `goodEnough` is right here too ("Good." and "<the best move> is stronger."), and one that is not right but clearly better than the one he played gets "Closer" with Show me (the key moments' rules above): no try spent, also in Fix my mistakes. **Fix my mistakes** speaks only about the move just played: no label, chip or loss figure of the game stands above it, the move of the game is named once, quietly ("In the game: Qf3"), and Show me says "Best was X." without calling anything wrong. A mistake answered right (there, in a Retry or among the key moments) is in `right` and is not asked again (a best move played after Show me or Show line does not count): the button counts what is left, and with none left the drill moves to the "..." menu. Off his mistakes the button reads "Retry a mistake" and opens the nearest one. `e2e/retry.mjs` tests it.

**A move typed in an opening line** (learning, review by card, the line's question, Play it out) that is not the line's goes through the same `gradeMove` (`alsoGood`, `js/openfair.js`: 15 s from the moment the engine is up, one restart) and `waited` ("Show me" after 3 s). Couldn't check, or "Show me", is never a miss: no error counted, nothing graded, the card stays as it was.

A narrow yes is looked at once more (`js/retry.js` `confirmRight`, Retry and the key moments): a move that is not the best, about to be called right although it loses more than 5 win % (`TOL`; it was 6 when measured) (the margin or the repair rule), gets one more search of the two moves to depth 22, at most 6 s, and the same rule on those values. A deeper search that fails, is late or stops below depth 18 changes nothing. Measured 2026-12-26 in the app's engine on the 34 of 178 accepted answers that a second engine put above 6: the first search itself puts 11 of the 25 it accepts above 6, and the deeper pair takes back 5 of those 11 (wait: median about 3 s, at most 6 s, on a loaded computer). Some stay right that the other engine refuses.

The depth (`engine.retryDepth()`): depth 16, floor 14, on both engines (lite was 14 / 12 until 2026-12-24); at most 1.5 s. Measured by `tools/retry_depth.mjs` (24 positions of real mistakes from the private backup, a two-move search, one thread, fresh hash, in Chromium, 2026-12-18), median / 90th percentile ms to finish a depth:

| depth | full (1 thread) | lite (1 thread) |
|---|---|---|
| 12 | 73 / 137 | 38 / 89 |
| 14 | 160 / 584 | 103 / 212 |
| 16 | 515 / 1339 | 349 / 737 |
| 18 | 1286 / 3167 | 823 / 2039 |

Depth 16 fits 1.5 s at the 90th percentile on both; 18 does not.

The margin and the lite depth were chosen on every legal move of 47 review moments of 30 games, against native Stockfish depth 18 (834 moves graded by a search: 98 good, within 5; 590 mistakes, 10 or more below). Good moves refused / mistakes accepted:

| margin | +0 | +2 | +3 | +4 | +5 | +7 |
|---|---|---|---|---|---|---|
| full, depth 16 | 14 / 0 | 0 / 0 | 0 / 2 | 0 / 7 | 0 / 16 | 0 / 57 |
| lite, depth 14 | 17 / 3 | 4 / 16 | 3 / 19 | 3 / 30 | 1 / 49 | 0 / 94 |
| lite, depth 16 | 17 / 0 | 3 / 4 | 2 / 9 | 0 / 21 | 0 / 38 | 0 / 88 |

A phone (full, 6 threads, 1.1 M nodes/s) is faster than these single threads. `tests/fixtures/retry-reject.json`: two real moves the lite engine must grade wrong at its depth, one that hangs a piece (game phr8le7, a4?) and one that loses the exchange only at the 6th ply (game p19bv8s0, ...Nf6?).

## An unfinished game on another device

A game against the coach or a bot, left unfinished, goes on from the same move on the player's other devices (`js/coachopen.js`, pure rules and the sending;
spec: `docs/specs/2026-12-29-coach-sync.md`). One document per profile, `coach-<app|p-id>`, written after a pause and at the end, never at every move. Two
copies that went different ways are both kept.

    node --test tests/coachopen.test.mjs tests/coachsim.test.mjs      # the second: random days on two devices with two accounts (CT_SEEDS=<n>, CT_SEED=<n>)
    CT_E2E=coachsync node e2e/run.mjs      # two devices, one account, on the fake database

## Play the coach teaches your lines

In a coached game, a repertoire move you don't know yet is shown before you have to guess it (the move, a green arrow, its reason), the engine stays in that line, and a line reached by another move order is taught too, and when no move of yours is left in it, it is learned exactly as after its lesson in Openings (`keepLearned` in `js/app.js`, shared by both). Leave early and the moves you were shown keep their cards; the line is not marked and goes first in the openings queue. After the book, up to move 15, the ⋯ menu has "Show me a move": the engine's move with a true sentence, and the move you make then is not checked. Spec: `docs/specs/2026-12-29-coach-teaches.md`; `js/coachteach.js` (pure), `tests/coachteach.test.mjs`, `tests/coachteach-sim.test.mjs`, `e2e/coachteach.mjs`.

## Questions during the game

In a game with the coach, "What is he threatening?" is asked only when he really threatens something clear (`directThreat` in `js/truth.js`); there is no "Nothing" answer. The text says why it asks ("He threatens something. Tap the piece in danger."), "Show me" shows the threat (counted as not spotted), and the answer is one word, one sentence and the threat's move on the board.

A waiting question, before or after a move, is marked: a frame on the board (under the coordinates and pieces, so the board keeps its size) and a tinted box labelled "Question". A drag then is not an answer and not a move: the box flashes and says to answer first. The same for a tap that cannot be an answer (his piece when yours is asked for, yours when his is, an empty square). Any other tap answers.

Mate in one (read off the board with no engine search, `matesInOne` in `js/weakbot.js`): "Tap the piece that gives it", right for any piece of his that mates at once. It beats "Critical moment", "Did he just blunder?", the limit and the spacing, but not "Line learned", the plan box or "Off". A longer mate gets no question, only the line "Careful: he threatens mate." (at most once in 5 of your moves, `sayMate`; seen only on turns where the engine searches for a threat anyway). The setup page's choice (`coachPrefs.asks`): "Off"; "A few", the default (coached games only, at most 3 a game and 5 of your moves apart, 6 and 3 at level 1200 or less, never on a turn where the coach says something else: `askThreat` in `js/level.js`); "Every move" (before each move whenever there is a threat, after it "what can he win?" with "Safe"). The ⋯ menu of the game has "Stop asking": off for this game and as the choice. A kept game holds `asks` and `routine` (true for "Every move", which is what older versions read); one kept before has `routine` alone.

## Coach voices

Settings > Sound and coach: Classic (today's coach, the default), Savage, Calm GM and Friend (spec: `docs/specs/2026-12-19-coach-voices.md`). `js/voice.js` is pure (no imports) and holds each voice's lines in English and Hebrew (the Hebrew is written, not translated: the Friend speaks Israeli teenage chat), the slots (`open.<label>`, `his.<label>`, `retry.*`, `key`, `won`/`lost`/`drew`, `roast.in`/`roast.out`, `drill.*`, `sign`), `tone`, `opener`, `signoff`. A voice is a tone layer: its lines never state a chess fact (no square, number or piece: `tests/voice.test.mjs` scans them), and the generators of the facts (`js/explain.js`, `js/reviewtext.js`, `js/retry.js`, `js/roast.js`, `js/roasttext.js`) never import it. `PREF.voice` (`js/looks.js`) is the pick; `app.js` `voiceBits`/`voiceLine`/`vsay` put the lines in the review's coach box and summary, the analysis board's move feedback, Retry's verdict, the roast's cover and fix cards and the drills' "right / second try / not quite". Classic adds nothing. `e2e/coachvoice.mjs` tests each voice in both languages and the picker.

## Beginners

`js/level.js` (pure) is the one place that says how strong the player is: his games' median rating, else what he said himself (not a number the app assumed), else a puzzle rating ten puzzles have settled. Unknown, or above 1200, changes nothing. At 1200 or less: the drills with no answers yet start near his level and move in double steps for 12 answers; in a game with the coach, "What is he threatening?" comes more often (see Questions during the game); five misses in a row bring an easier question. Under 1000: the coach and the play-outs are `js/weakbot.js` (it leaves pieces to be taken, misses one-move threats, takes a free piece most of the time, never moves at random; its ratings are estimates, `node tools/coach_levels.mjs` measures the levels against each other), and a move that keeps a clearly winning position or loses little counts as right. Under 800 the warm-up is mates in 1 or 2 and pieces that hang. Under 1000 Today's plan also holds less (`beginnerDay` in `js/day.js`): safety questions a day are half the learning minutes (10 to 30), one new opening line, and a part ends after one answer a minute (three cards). Its calculation lines are two moves long (not three) and start near his level, and the warm-up's puzzles are picked near his games' level, none that turns on zugzwang. In a game against the coach, a decisive advantage does not end it at once: "Play on" lets him win it ("Take the win" ends it, as it does from 1000 up). Only the plan: every drill and line stays open from Learn and Openings. Three or more games waiting for review are not counted out either ("Some games need a review."). Tests: `tests/level.test.mjs`, `tests/weakbot.test.mjs`, `e2e/level.mjs`.

"Count the swap", "His threats" and "Punish his mistake" have easy questions of their own for a low level (`easyDrill`: level at most 1200, until that drill's rating reaches 1100; above it nothing changes, and these drills start from the level, not from the puzzle rating). `data/easy-swap.json`, `data/easy-threats.json` and `data/easy-punish.json` are in the offline shell and read only when such a question is asked or a saved card holds one. While they are asked, the harder cards of those drills wait; punishments keep their quiet positions from his games. Every row comes from the bundled CC0 puzzles (no player's games) and is computed, never typed: `node tools/make_easy.mjs swap|punish|threats --raw <file>` (native Stockfish; the raw file resumes a run). Every swap row, easy or not (`data/swaps.json` too), passes `tools/swap_check.mjs` on a stored 1M-node search (`tools/swap_engine.json`, held by `tests/swap-engine.test.mjs`): no forced mate, the material of the engine's line is what the count says, every recapture the count plays is playable, a "you win" or "even" capture is close to the best move and a "you lose" one is clearly worse (`node tools/swap_filter.mjs` does this for `swaps.json` and fills it up). A punishment is left out when it is just the forced answer to a check. `tests/easy.test.mjs` proves every shipped row again from the board and the stored lines. A saved card names a swap row by its number: the builder keeps the number of an unchanged position and never gives a number to another one (`next` in the file). A card whose row or puzzle a rebuild dropped is kept but is not due, not counted and not shown.

## Checking lines

Needs Stockfish (`brew install stockfish`) and python-chess (`python3 -m venv ~/chess-trainer-tools/.venv && ~/chess-trainer-tools/.venv/bin/pip install chess`).

    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/caro.js PIECES b          # shape, legal moves, quiz answers
    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/dragon.js DRPIECES b --sf # plus Stockfish on every taught move, wrong option and line end
    ~/chess-trainer-tools/.venv/bin/python tools/check.py js/dragon.js DRPIECES b --sf --ends   # plus the line-end check (below)
    node tools/he_missing.mjs js/dragon.js DRPIECES                                     # English with no Hebrew yet (keys as js/i18n.js looks them up)

Line ends (`tools/check_line_ends.py`, notes in `docs/notes/2026-12-18-line-ends.md`): a line must not stop right before the opponent's forcing reply.
At each line's end (the opponent to move; Stockfish depth 22, MultiPV 2) a piece is flagged when his best reply is a capture or a check and
in the next 4-6 plies the material changes by a pawn or more (`material`), the eval moves 0.6 or more from the line end's (`swing`), or it is the
move the app's "Like your opponents" search plays first and not a plain recapture (`tricky`). A reply another piece plays from that position counts
as shown. When his reply wins material from you, go on through it to a quiet position (the piece keeps its id: only the new moves get cards);
otherwise naming the reply by its SAN, written as his move ("...Nxe5", or "12...Nxe5" when that SAN is also an earlier move of his in the line), and your
answer in the plan text (or the why of your last move) is enough, and `--ends` reports it as ok. Every tree,
in the background (cache `tools/.ends-cache/`):

    ~/chess-trainer-tools/.venv/bin/python tools/check_line_ends.py --shard 0/4    # ... to 3/4 (resumable); --status shows what is left; --all adds the trees that are off
    ~/chess-trainer-tools/.venv/bin/python tools/check_line_ends.py --report lineends.md --strict   # exit 1 while a line end still needs moves or a sentence

Hebrew for a tree lives in `js/i18n-he-<tree>.js`, wired in `js/i18n-he.js`. New files also go in the `SHELL` list of `sw.js` (every release bumps `V` and is stamped: "The service worker" below).
The Hebrew words are one list, `docs/he-glossary.md` (its banned words are code in `tests/he-glossary.mjs`, tested by `tests/he-glossary.test.mjs`). `js/i18n.js` isolates every move left-to-right (`isolateMoves`, with its `?` and `!`), keeps player names untouched (`nm()` in app.js: `<bdi data-notr>`) and makes the queen's predicate feminine (`queenFix`). A Hebrew string for an English singular that exists only for 1 ("⟦0⟧ new move") has no number: "מסע חדש אחד". `e2e/he.mjs` reads the phone screens in Hebrew with the private backup (`CT_HE_DUMP=<file>` writes every line for reading); every other e2e file's Hebrew sessions are watched too (`HE_WATCH`, printed by run.mjs).

## The opening fixer

What your games get wrong in the first 15 moves, and the right move (spec: `docs/specs/2027-01-02-opening-fixer.md`). Every position with you to move
is joined across your games; a move is judged only after a search from that same position (the best move and the played one, never two
neighbouring positions: most of what the stored evaluations suspect is not a fault). A fault is your own line forgotten, a position you keep
getting wrong with no line there (a line is then added, as "Play X from now on" does), or a first choice you learned and do not play. Recent
games weigh strongly, and a way you stopped playing is not taught. The lesson starts from the wrong move you play most: the board plays it and the answer, stopping only where there is something to say, one short
sentence a stop and no move named (`js/openfixwhy.js`: only what is on the board or proved against every reply); a move that lost nothing is not
played, the right move's line is. Then why the right move is better, and at most one rule. A fault right the last two times, or a single slip
in 4 visits, is not taught. It shows as one card on top of Openings, the list (`#fixes`), one fix a day in
Today, a line in the game review and on an opening's page in By opening, and "Since you learned it" afterwards (also in the week).
`js/openfix.js` (the rules, pure; 3,000 games: read in slices, then a few ms), `js/openfixcheck.js` (the check, in the background), `js/openfixwhy.js` (the reasons), `js/fixer.js`
(what is kept, the lesson), `js/fixui.js` (the screens), Hebrew `js/i18n-he-openfix.js`. Kept in the deck as `fix-checks` (at most 400 positions)
and `fix-log`, merged between devices entry by entry. Tests: `tests/openfix*.test.mjs`, `e2e/openfix.mjs` (`CT_E2E=openfix`, `CT_ONLY=phone-he`
for one variant). On `?dev` the background check runs only when a stand-in engine is given (`window.__ctFixSearch`).

## The day plan

Today is four steps: Learn 1, rated games each reviewed straight after, Learn 2, one more game (specs: `docs/specs/2026-12-22-ui-plan.md`,
"Step 2"; the fitting: `docs/specs/2026-12-16-day-plan.md`). One main button does the next thing. `js/day.js` (pure) maps the planner's
queues onto the steps and picks the next one; `js/todayui.js` draws Today, the game's page (`#dayplay`) and Day done (`#daydone`). The hours
(Settings > Training) pick the shape of the day. A session started from the plan takes its planned count
(`S.planCap`, `planTake`), says "3 for today (20 waiting)" and ends on "Next in plan". A prep tree's new moves (none today) come first in Openings, paced to a dated
prep's game (`treeBudget`). `js/plan.js` is pure: `plan({ hours, queues, pace, mustDos, done })`, `ewma`, the active-time timer. `js/app.js` builds the queues in `dayState`, and every session calls `paceStart(kind, items)` / `paceStop(items)` (`resultScreen` and a route change stop it). The day is credited while the session runs, not at its end (`paceCredit`, `creditDay` in `js/plan.js`): an answer counts when it is given (`paceCount` says how many; saved with its own save or by `paceTick`), time is saved every 45 s and when the page is put away, and nothing is added twice. A reload or a killed app loses no answer and under a minute of time. An endgame position without a move of his is skipped, not failed. Saved in `S.meta.dayHours`, `S.meta.pace` and `daily().blockSecs` / `blockItems`; all default safely when absent. Calculation drill A plugs in at `bcDueCount` in `dayState`. Hebrew: `js/i18n-he-plan.js`.

## Games, Learn and Profile

Three pages of one design (`docs/specs/2026-12-22-ui-plan.md`, "Step 5"): a title, at most one main button, then plain rows; long lists folded.
`js/gamesui.js`, `js/learnui.js` and `js/profileui.js` are the pure HTML, `css/pages.css` the styles, the wiring is in `js/app.js`.

- Games (`#games`): the newest first, by day, 15 at a time and "Show more". A row is result, opponent, opening, reviewed or not; a tap opens the
  review. "Review your last game" only when a game waits. Filters and search behind "Filter and search"; Analysis board and Import are rows.
  Two views, "By day" and "By opening" (the last one is kept on the device; spec `docs/specs/2027-01-01-games-by-opening.md`). By opening:
  "As White" / "As Black", a row an opening with its games, a bar of wins, draws and losses and the score; under 3 games folded. An opening's page
  (`#games-opening-<w|b>-<name>`): score, the median evaluation after move 12, the position where his first slip came back in 2 or more games
  ("Practise this" asks it on the Missed positions screen and makes the deck's own cards), the variations and its games. `js/byopening.js` is the
  pure part (names, rows, numbers; `openingGroup`, which `js/roast.js` uses too). Nothing new is stored: it is worked out from the games in memory
  (3,000 games into rows: a few ms). Tests: `tests/byopening.test.mjs`, `e2e/byopening.mjs` (`CT_E2E=byopening`, `CT_SHOTS=<dir>`).
- Learn (`#train`): the next thing to learn (the planner Today uses, `js/day.js`) and five rows: Puzzles (`#puzzles`: the drills in four folded
  groups), Structures (the structure of the week, `#structure`, "N of 7 done"; each structure's page offers its own master games, and `#models`, all of them, is a row there; an opening's page offers the master games of that opening), Endgames
  (`#endgames`) Lessons (`#lessons`) and Play the coach (`#play`). The old `#tr-` addresses land on these.
- Profile (`#me`, the round button): rating and level, this week in three facts, at most 3 weak spots (a tap trains one), the skills card, rows.

Tests: `tests/pages.test.mjs`, `e2e/pages5.mjs`.

## One truth about him

Every number the screens show about the player, and the one name of each weak spot, come from `js/stats.js` (spec: `docs/specs/2026-12-19-one-truth.md`). It is pure: `snapshot(save)` gives This week (Sunday to Saturday, the weekly summary's week, its dates shown) and Last week, the rating line of the last 40 games (`ratingRecent`), the villains (each weak-spot kind this week against usually) and Past weeks (calendar weeks, `calWeeks`, which the roast's cover and trend read too). The rating of a window is A → B: after the last game before it, then after its last game (`ratingSpan`; `myElo` is the rating after the game). "blunders a game" is `blundersOf` (labelCounts); a weak spot's "times" are costly moves by `FIX_KEY` (`kindOf`, `kindCounts`). `NAMES` is the glossary (one name per idea, Hebrew in `js/i18n-he-stats.js`), `mustLabel` Today's Must chip, `lvText`, `LV_NOTE` and `MUST_NOTE` the level and Must wording. `app.js` builds the save (`saveOf()`) and formats; it counts nothing itself (`tests/stats.test.mjs` guards that). Profile (`#me`) is the rating and level, This week, Your focus (`focusSpots()`, one tap to each drill), the skills card and rows (`#me-spots`, `#me-weeks`, `#me-ratings`, `#me-level`, `#me-lines`, `#me-data`, `#extras`, `#settings`). Tests: `tests/stats.test.mjs` (the owner's numbers with `CT_BACKUP`), `e2e/truth.mjs` part 2.

Skill ratings and insights (spec: `docs/specs/2026-12-18-skills.md`). Each game's facts (both sides' loss in each lens, the duel inputs) are made by
`js/skills.js` `factsOfGame` in a module worker (`js/skillwork.js`; idle slices where workers fail), kept on the game document as `skf` with `skfv`
(SKV.CLSV.LABV) and its labels' signature; `setLabels` asks for them again. `js/stats.js` owns the window ("your last 4 weeks", `SKILL_DAYS`), the week
ends (`weekEnds`) and the names (`SKILL_NAMES`), and gives `skillsNow` (every row, the trend, Converting's rate), `skillDuels`, `skillWeek` (the skill of
the week and the insights, once at the week change, `S.meta.skillWeek`) and `skillHistory` (`S.meta.skillWeeks`). Profile has a compact card after Your
focus; the rows are on `#me-skills`, each skill's detail on `#skill-<id>`. The day plan's entry is `skillEntry` (first in its block, never a
must-do), added through js/plan.js's one hook (`withSkill`). Words: `js/skilltext.js`, Hebrew `js/i18n-he-skills.js`. Seeds: `node tools/seeds_all.mjs` (below).
The Skills page `#me-skills` is a card per skill (an estimated rating, its trend, the moments behind it, one action): `js/skillui.js` (pure) and `skillWeekly` / `skillMoments` in js/stats.js.
Tests: `tests/skills.test.mjs`, `tests/skillui.test.mjs`, `tests/skills-he.test.mjs`, `e2e/skills.mjs`, `e2e/skillsui.mjs`.

## Looks

Four looks (Club Night, Arcade, Study, Classic), each light and dark, picked in Settings > Look and text (`docs/specs/2026-12-17-looks.md`). A look is `css/look-<id>.css`:
tokens under `[data-look=<id>]` (Classic's also under `:where(:root)`, the fallback); `css/base.css` uses only those tokens. `js/looks.js` holds the names, boot
colours, font links and the prefs migration; the head script in `index.html` sets `data-look`/`data-theme` before first paint. `CT_LOOK=<id>` runs any e2e file under a look.

Board and pieces (Settings > Board and pieces): 23 sets drawn in code in `art/` (artgen2, exported by `art/export_app.py`; the app never runs Python): sprites `lib/cm-assets/pieces/<id>.svg`,
boards `img/boards/<id>.webp`, tiles and the list `img/sets/` (`sets.json`, gallery order), move-label badges `img/marks/<label>.webp`. `PREF.set` is `look` (the look's own:
club, arcade, study, or Classic for the Classic look), `classic` (the old pieces on `PREF.board`) or a set id; `js/board.js` resolves it with `data-look`, shows the board image
under transparent squares and restyles the boards on screen when the set or the look changes (`assetsCache: false`). `sw.js` caches sprites and boards when first used in
`ART` (kept across versions): bump `ART` when the art is re-exported. `e2e/art.mjs` tests it.

Set skins: with "Match the app to the set" on (`PREF.setSkin`, default on; Settings > Board and pieces) and one of the 20 extra sets chosen, `<html data-skin=<id>>`
(the head script for the first paint, `applyPrefs` on a change) gives the whole app that set's colours over the look (`css/set-skins.css`, one hand-written block
per set in plain hex, plus the looks' private colours mapped to it), the set's mode (`data-theme`; Settings > Look and text, Colours, says "Set by <set>") and a display font for
page titles, headlines and big numbers (`#skinfont`, a Google Fonts family with Hebrew). `SKINS` in `js/looks.js` holds each set's mode, boot colour and
font; `tests/skins.test.mjs` checks every skin against the looks' contrast rules and the head script against `SKINS`; `e2e/skins.mjs` tests it (shots `skin-<id>-*`).

Our own pictures (drawn in `art/`, exported by `art/export_app.py`): the weekly roast's stickers `img/stickers/<card id>.webp` (256 px), the opening crests
`img/crests/<id>.webp` and the coach, a knight with a teal scarf, `img/mascot/<face>.webp` (192 px). `js/pics.js` is pure: which picture goes where (`crestOf`
a tree: the owner's caro, d, dragon, gr, white, the second profile's Scandinavian and Grünfeld, the Open Sicilian reuses e4; `faceOf` a move label, read from his side on the review;
`scoreOf`/`endFace`/`cheers` an end screen's headline), the alt text in English and Hebrew and the `<img>` (lazy, its width and height, `data-pic`); styles
`css/pics.css` (frames and borders in tokens; the pictures keep their colours). Each roast card has its sticker; the tree cards, the opening panel (beside the
tree's name) and the prep page's part titles their crests; the coach sits in the coach box of the review and the analysis board (one `<img>` per box, its
picture swapped: `coachFig`), on end screens (`resultScreen`: proud from 80%, happy from half, thinking below) and empty states; Settings > Sound and coach ->
"Show the coach" (`PREF.coach`, default on; `body[data-coach=off]`). The effects are in `js/motion.js` (off under reduced motion, and under webdriver
without `?motion`): the sticker's slap, sparkles on a Brilliant badge and a crack on a Blunder badge (once per move), confetti (a drill session with 80% or
more right, a lesson's first finish or a repeat at 100%, a rank-up (once per rank), a won sparring play-out), a flame on the Day done page; CSS animations from a few nodes, no work per frame.
The service worker caches the pictures when first used (ART), never in the precache. Tests: `tests/pics.test.mjs`, `e2e/artwire.mjs` (shots `artwire-*`);
`node tools/perf.mjs --parts cold,fx --devices phone --runs 1` fires each effect with motion on and reports its long tasks.

## Games from Lichess

A profile's games come from Chess.com, Lichess or both (Settings > Your chess accounts, Games to bring in: `S.meta.source`, `S.meta.ccUser`, `S.meta.liUser`; a new Lichess
name is checked with `GET /api/user/<name>` first). Spec: `docs/specs/2026-12-19-new-users.md` D2. `js/sites.js` is pure: the export's URL
(`gamesUrl`: the first import asks for the last 90 days, 100 games, newest first; a sync asks `since` the cursor, 30 games, oldest first; `pgnInJson`,
`clocks`, `evals`, `accuracy`, `opening`, `perfType` from the speed setting), the NDJSON body read as it arrives (`readNdjson`, which also says whether
the body came whole), one request to Lichess at a time shared with the scout (`LIQ`: a 429 waits a minute, Today and Import say "Lichess asked us to
slow down", then one more ask; a second 429 stops it for 10 minutes, then one ask goes and another 429 stops it again; an answer that brings nothing for 20 s ends, `js/neterr.js` `fetchIdle`; `?dev&li429=ms` shortens the wait), a game mapped to the app's shape (`gameOf`
from the export, `gameOfPgn` from a pasted or downloaded PGN: id `li-<id>`, `createdAt`, `site: 'lichess'` so fair play leaves it alone, the
termination in Chess.com's words, Lichess's opening name in `g.opening`) and Lichess's own evaluations (`evalsOf` -> `g.lev`, the app's line format:
centipawns and mates from White's side, one position later than Lichess numbers them). The cursor is by creation time, as Lichess's `since` is
(`S.meta.liCur`, `sinceOf`), and moves only after a whole export (`nextCursor`: as many games as asked, or a body that ended cleanly); a new name or
new speeds ask as a first import again. `g.lev` orders a batch (`queueOrder`) and seeds the deep check (`levPlies`: the positions Lichess flags and
the quick pass does not); the app's own analysis always runs and replaces it. Each site is its own rating series: every rating number (Me, This
week's A -> B, the rating line, the skills' anchor, the roast's cover) reads the main site's (`mainSite()`: the only site, or for a player on both
`S.meta.mainSite`, the Main site row of Settings > Your chess accounts, by default the one with the most rated games in 90 days, kept); Me shows the other site's rating small beside
it (`js/stats.js` `onSite`, `siteRating`, `mainSiteOf`). Tests: `tests/lichess.test.mjs` (the recorded fixture
`tests/fixtures/lichess-penguingim1.ndjson`; no network), `e2e/lichess.mjs` (lichess.org mocked).

## Desktop mode

From 1600×760 px (`DESK_QUERY` in `js/desk.js`; `docs/specs/2026-12-19-desktop.md`), tuned for a 3440×1440 monitor: board screens put the board top to bottom on
the left and the top bar, text and action bar in one 72ch column on the right (the bar right under the text; the board stays left in Hebrew); lists in a session
are one 72ch column with their bar; Today puts the steps beside the day's details and its button (`.t2cols`); Games and Profile show their page in an aside beside the
detail it opens (`deskSplit`/`deskAttach` in `js/app.js`: a game's summary, the weekly report and the `ME_PAGES`). Text scales with the height: every font size
is `calc(Npx*var(--desk-scale,1))`, 1 below desktop mode, so after adding CSS with a px font size run `node tools/desk_scale.mjs` (`tests/desk.test.mjs` fails
until then). `e2e/desktop.mjs` checks every route at 3440, 2560 and 1920 (shots `desktop-<screen>-3440[-he]`).

## Lessons are read before they are shown

Spec: `docs/specs/2026-12-31-lesson-check.md`. A position or question a lesson asks is shown only after a fresh reader (not its maker) said yes to it.
The yes is kept in `tests/fixtures/review/<set>.json` with a hash of the item; `tools/lesson_gate.mjs` lists the sets (where the items live, what the
reader sees), and `tests/lessongate.test.mjs` fails when an item has no matching yes. A changed item has another hash and must be read again. A set in
`NOT_READ` (same file) only warns: take it out once its review file is complete.

    node tools/lesson_gate.mjs                                the sets and how far each is read
    node tools/lesson_gate.mjs --sheet <set> [--todo]         the reader's sheets (board from the solver's side, question, answers, explanation)
    node tools/lesson_gate.mjs --stamp <set> <verdicts.json>  write the verdicts into the review file

Hand-made sets need a yes per item. Machine-made sets (swaps, the punishments, the easy questions) need a yes for the file as it is, after reading 30
random rows with at most 2 poor; a row read as poor must be gone.

## Tests

    npm install                                  # playwright 1.64.1 (Chromium comes from ~/Library/Caches/ms-playwright, or: npx playwright install chromium)
    npm test                                     # unit tests (node --test tests/*.test.mjs): the five opening trees, legality, Hebrew coverage
    npm run e2e                                  # Playwright: smoke (every route, phone and computer, English and Hebrew, about 2 minutes), e2e/fixa.mjs (practice queues), e2e/cards.mjs (move cards; CT_CARDS=7,8,9,11 picks tests) e2e/fixb.mjs (lessons, endgames, the Hebrew sweep) and e2e/plan.mjs (the day plan; `CT_E2E=plan,smoke` runs just those files, `CT_ONLY=phone-he` picks devices)
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json npm run e2e    # the same again after loading a backup
    npm run test:rules                           # firestore.rules against the Firestore emulator (needs Java 11+; skips with a message without it): own docs only, approved verified emails only, and the ready-but-off open sign-up mode. Nothing is deployed from the repo
    CT_E2E=ready npm run e2e                     # the daily calendar reminder (js/remind.js: an .ics download, daily, Asia/Jerusalem) and Delete my data (Settings > Account and data, only on localhost with ?deldata)

`e2e/` serves the repo on a free localhost port and opens `?dev` (memory mode, no sign-in; Firebase still loads from gstatic, so it needs network).
On `?dev` the "Bring over your progress" card (Today) and the backup input (Settings > Account and data) load a backup into memory (`loadBackupMemory` in `js/app.js`, `importBackupMemory` in `js/store.js`); in `db` mode they work as before. Screenshots go to `e2e/shots/` (ignored). Helpers (`launch`, `openApp`, `loadBackup`, `errors`, `noHorizontalScroll`, `shot`, `hebrewSweep`, and for Today `openBlock`, `startBlock`, `setHours`, `todayRows`) are in `e2e/helpers.mjs`.

Games that arrive by themselves (`js/sync.js`, `fetchNew`/`pumpQueue` in `js/app.js`): in memory mode (`?dev`) the fetch only runs with `?dev&sync` and after a backup is loaded; chess.com is mocked in the browser tests by request interception (`e2e/sync.mjs`). `engine.search(fen, { bg: true })` is a background search: screens are served first, `engine.hold()`/`release()` keep background work out while a coach game or a timed drill is open.

Fair play (`js/fairplay.js`, pure; wired by `fpKick`/`fpNotice` in `js/app.js`): after the sync, his opponents' Chess.com profiles (`/pub/player/<name>`) are asked in the background,
one request every few seconds (`GAP_MS`), each answer cached in `S.meta.fp` (`name -> { s: status, t }`, per profile, so the second profile's opponents are his own). Never-asked accounts go
first, newest game first, at most 200 a day (`FIRST_CAP`); an account that was `basic` or `premium` in a game of the last 30 days is asked again at most once a day; a closed one
never again; offline stops the pass quietly; a 429 or a server error backs off (1, 2, 4, 8, then 10 minutes) and goes on in the same session. Only games with a Chess.com marker
(Link, ECOUrl, or a Chess.com Site: `onChessCom`, `pgnOnChessCom`) are asked about or left out. In a browser no header is set (the browser's own User-Agent); node tools send `chess-trainer/1.0 (personal study app)`. A game against an account closed for
`fair_play_violations` (not `closed` or `closed:abuse`, which get a neutral note in the review) shows the badge wherever it is listed and in the review, and its result is left
out (`resGames`, `FP.tally`): win/draw/loss counts, points, rating and score trends, the opening scores, the price of 1...d5, the roast's results lines (`roastWeek`/`weekRows`
`voidIds`) and the expected-score numbers; his mistakes in it stay (weak spots, drills, His threats, villains, the review, the roast's move cards). A one-time toast
(`S.meta.fpSeen`) and a line on Today for 7 days; Settings > Your chess accounts: "Count games against closed cheaters" (`S.meta.fpCount`, off). Memory mode only with `?dev&fp` (`&fpgap=ms`, `&fpbackoff=ms`).
Tests: `tests/fairplay.test.mjs` (mocked fetch), `e2e/fairplay.mjs` (Chess.com mocked by request interception; shots `fairplay-list-*`, `fairplay-review-*`, `fairplay-toast-*`, `fairplay-today-*`).

Engine lines (`js/pv.js`): a node-limited search often stops on a bound info line (`lowerbound`/`upperbound`) whose PV is 1-2 plies; `pickLines` keeps the last exact line of the same move and multipv instead when it is at most 2 plies shallower, else the bound line stays, flagged `bnd: 'lower'|'upper'` (White's point of view). `engine.search(fen, { full: true })` (the stored analysis: `analyseQuick`, `deepCheck`) searches a bound first line again (`exactFirst`) and extends any line still under 6 plies from where it ends (`lineOk`: 6+ plies, a tablebase line, or it ends the game); a failing extra search leaves the search's own answer. The quick pass gives his and his opponent's positions the same budget (`first`: 0.35 s a position, at most 500,000 nodes, `FIRST_CAP`; the other short looks use `quick`, without that cap; `tests/budget.test.mjs`), and the deep re-check also takes his moves by the rule for the owner's (`recheckPlies` rule 3, at most 4 extra positions a game). Stored games analysed before carry no `anav`: `repairKick` in `js/app.js` extends their short first lines in the background (`repairGame`; stamped when none is left, else tried again at up to 2 later starts, `anavTry`; memory mode only with `?dev&repair`, `e2e/pvfix.mjs`). The seed files are repaired offline with native Stockfish:

    node tools/repair_pv.mjs --shard 0/6   # ... to 5/6, in the background; resumable (tools/.pv-cache/)
    node tools/repair_pv.mjs --status      # short lines left without a cached search
    node tools/repair_pv.mjs --apply       # extends the seeds' lines, stamps anav, classifies again (cls, lab, labm); --cache DIR reuses another checkout's searches
    node tools/make_pv_fixture.mjs         # rebuilds tests/fixtures/pv-bound.json (the app's lite engine in node, tools/sfnode.mjs)

Analysis of many games (a new profile's import, or the second profile's 300): the profiles with a seed (`SEEDS` in `js/app.js`) never analyse the games the seed has. A game a device queued before the seed had it (saved pending) leaves the queue when the seed loads, analysed (`loadSeed`, `seedQueued`; its pending copy is deleted, or kept as a finished game when it had a field of his own); nothing is fetched or analysed while the seed loads (`seedHold`), and `enqueue` never queues a seed game (`e2e/seed.mjs` queueCase). The second seed holds every game his Import pulls (rapid and blitz of this month, `tools/seedgen.mjs`: `fetch` the month files as the import reads them, `quick` and `deep` in shards with the app's own steps (lite 100000 nodes, then native 2M nodes at the key moments, rule 3), `merge`; then `node tools/seeds_all.mjs --thr <cache>` and the threat searches as above). Make it again before a release when his month has moved on: `node tools/seedgen.mjs fetch --user bi-p --mode blitz`, ..., `node --test tests/seed-bini.test.mjs`, `CT_E2E=seed npm run e2e`. A phone's cost per game (the app's own loop, a phone stand-in): `node tools/phone_cost.mjs`. The import queue goes newest first (`newestFirst`), only the newest 30 games get the deep check by themselves (`deepAuto`; an older game is deep-checked when it is opened); while more than 10 games wait, the pill and the Import screen say how many are ready and how many wait (`runState`), the threat searches of the newest 10 go before any older game (`threatsFirst`), and past the newest 50 (`FIRST_RUN`) the checks over the games no longer wait for the rest of the queue, and the pill and the Import screen show a time left from the games timed on the device (`etaMs`, `etaText`, kept in `anaMs1`).

Calculation and blunder checks (Part 3, module 1, `docs/specs/2026-12-16-calculation.md`):

    node --test tests/forcing.test.mjs tests/bc.test.mjs tests/calc-he.test.mjs         # forcingMoves vs python-chess, the drill A builder (CT_BACKUP adds the real-data count), Hebrew for every sentence
    ~/chess-trainer-tools/.venv/bin/python tools/make_forcing_fixture.py                # rebuilds tests/fixtures/forcing.json
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/calc.mjs        # lesson, drill A (right, wrong, safe on a blunder), drill B, checklist, warm-up, review line; CT_ONLY=phone-en,computer-he picks variants; CT_E2E=calc,smoke does the same for `npm run e2e`

`js/forcing.js` (checks and captures), `js/bc.js` (drill A items, pure), `js/bctext.js` (every sentence, one finite sentence each; Hebrew in `js/i18n-he-calc.js`). Drill A items are deck kind `bc` (`bc-<gameId>-<ply>`); the drill rating is `S.meta.calcDrill`. `__ct.bcCounts()` returns `{ due, blunders, safeCandidates, pool }` (the safe count is an upper bound until each candidate is tested).
Since the learning review (2026-12-17): drill A's unsafe items also come from Lichess puzzles (`puzzleItem` in `js/bc.js`: the position before `moves[0]`, rated 1300-2000, not veryLong, 3+ legal moves; id `bc-pz-<puzzleId>`; about 14,000 in `data/puzzles.json`; one leaves the drill once answered right). A new session is half safe items from his games, half unsafe (at most 2 of his own blunders, the rest puzzles); drill A opens the Calculation block every day, then drill B (`#bforce-5`, kind `bforce`). The calculation puzzle's board stays still while the line is entered by taps (`js/calcline.js`); Peek shows the line's position for 3 s for half credit. Must-do positions are fixed after right answers on two different days (`fixStep` in `js/srs.js`); tactics lessons pick puzzles from 100 under to 150 over his puzzle rating (`pickLesson` in `js/puzzles.js`).

His threats (Part 3, module 4, `docs/specs/2026-12-18-his-threats.md`): "what does his last move want?", put as a move.

    node --test tests/threat.test.mjs tests/thr-he.test.mjs                  # threatOf on hand-checked positions, CLSV 5 (thr, prep), spotKey, ownerOf, the items, the first seed counts, the day cap, Hebrew
    ~/chess-trainer-tools/.venv/bin/python tools/make_threat_fixture.py       # rebuilds tests/fixtures/threats.json (Stockfish 19, depth 20; names of positions search only those)
    node tools/threat_plies.mjs nm > nm.json                                   # the seeds' moments to search (threatPlies); then the shards, the merge, the real positions:
    ~/chess-trainer-tools/.venv/bin/python tools/threat_verify.py nm.json --shard 0 --of 4   # 1M nodes, MultiPV 3, resumable; --merge folds the shards into ~/chess-trainer-tools/thr-cache.json
    node tools/threat_plies.mjs r ~/chess-trainer-tools/thr-cache.json > r.json   # the real positions step 2 may need, searched the same way
    node tools/reclassify_seeds.mjs --thr ~/chess-trainer-tools/thr-cache.json    # writes g.thr into both seed files and classifies them (clsv 5)
    CT_BACKUP=~/Downloads/chess-trainer-backup-<date>.json node tools/threat_measure.mjs --merge <date>   # the Measure: missed and created shares by week

`threatOf`/`quietOf`/`spotKey` live in `js/core.js` (a threat is the top line of the null-move search, with four rules); `js/threat.js` is pure: the
searched plies, the one owner of a moment (`ownerOf`: drill D, His threats for a missed threat, drill A, Missed positions, His threats), the items, the
coach's facts, the day cap (`thrQueue`) and the move of the old "Find his reply" items (`refMoves`, once, `S.meta.refMig`, only after drill D's file is loaded; what moved, stayed or
was dropped with a deleted game is in `S.meta.refMigLog`). A game's searches are
`g.thr = { v, k, p: { ply: { nm, r } }, done }`: the seeds carry them; other games get them from background searches (`thrCatchUp`, after the first
screen; on `?dev` only with `?thr` or from the e2e). Deck kind `thr` (`thr-<gameId>-<ply>`), drill rating `S.meta.thrDrill`, habit log `S.meta.thrLog`.
Two regimes in the stats: a missed threat counts under "ignored" (`spotKey`) only where `g.thr` has searched that moment; games without a
threat search count by their old kind, so the weak spots, the villains and the roast's fix shift as the catch-up pass fills games (each pass bumps
`S.thrVer`; those screens read `S.cls` afresh). A stored game whose classification is older than `CLSV` (and a stored copy that took the seed's
searches) is classified again one game per idle slice after the first screen (`clsLater`); until then it shows what it had, and is stored as stale.
Sentences in `js/thrtext.js`, Hebrew in `js/i18n-he-thr.js`. E2E: `CT_E2E=threats npm run e2e` (with `CT_BACKUP`; the engine is stubbed through
`window.__ct.thrEngine`).

Lessons and Hebrew (fixes lane B):

    ~/chess-trainer-tools/.venv/bin/python tools/check_endgames.py --tb     # Stockfish depth 30 (and the Lichess tablebase): for each replaced endgame position the taught move holds/wins and every other legal move does not
    CT_GAMES=40 CT_STEP=3 node tools/explain_cover.mjs                      # every sentence js/explain.js makes on real games (and CT_BACKUP games) that has no Hebrew yet
    node --test tests/facts.test.mjs                                        # the coach and the lessons tell material and pieces as the board has them (content review 2026-12-17)
    node tools/make_facts_fixture.mjs ~/Downloads/chess-trainer-backup-2026-12-15.json   # rebuilds tests/fixtures/facts.json (the review's examples from the backup)
    node tools/explain_diff.mjs --a-code <ref> --a-seeds <ref> [--bc] [--all]  # what the coach (and with --bc drill A and its lesson) says before and after a change, on every seed event: texts that turn into "beyond what you can see", change a material claim or use the amount words
    node tools/acc_calibrate.mjs --fetch --cache DIR      # chess.com's accuracies for the owner's and the second profile's games (cached; plain User-Agent, one request at a time)
    node tools/acc_calibrate.mjs --shard 0/4 --cache DIR  # ... to 3/4, niced in the background: Stockfish for the games not in the backup or the seeds
    node tools/acc_eval.mjs --cache DIR [--fixture 15]    # accuracy formulas x objective tests (who won, a reference game, one player's spread, chess.com); rebuilds tests/fixtures/acc-games.json
    node tools/quick_labels.mjs [--redo] [--apply]        # strict Brilliant and Great: the quick search for the seeds (tools/quicklib.mjs, cached), counts, every Brilliant

The seeds' labels and skill facts: one command, `node tools/seeds_all.mjs [--thr <cache>]`, runs `repair_pv.mjs --apply` (longer lines),
`reclassify_seeds.mjs` (`--thr <cache>` when his threats were searched again; without it the seeds keep their `g.thr`), `quick_labels.mjs
--apply` and `reclassify_seeds.mjs --skf` (the skill facts of the analysis as it now is), in that order. Each of them also stamps the skill
facts (`skf`, whose signature hashes every stored line, so a changed line never leaves them stale; tests/skills.test.mjs checks them). Each of them
fills the quick search (`ev.q`, tools/quicklib.mjs: the app's own lite engine, one thread, a cleared hash, depth 4) before it stamps the labels,
so any one of them alone leaves no Brilliant or Great waiting; `quick_labels.mjs --redo --apply` searches every stored `q` again.
It also fills the deep second line (`ev.s2`: native Stockfish, 2,000,000 nodes, the top 2 lines; cached in `tools/.quick-cache/s2-n2000000.jsonl`) of every Brilliant whose stored second line is in the gray zone (js/review.js S2_LO..S2_HI).

How much material a line wins is said by one helper, `js/trade.js`: a trade is named by its pieces ("a bishop for a pawn", "the exchange (a rook for a knight)", "an even trade"), a clean win too ("a rook", "a rook and a pawn"; a lone knight or bishop is "a piece"), never told as a bare net count, and the piece your own move took counts. A loss he can see at once counts even when the engine line gives the material back later (`visibleLoss` in js/core.js: the end of the capture sequence, confirmed by the evaluation and in its size band, not won back by force); the coach, drill A and `classifyGame` (CLSV 6) all use it, and when the line gives part of it back the text says so and names where the line ends (`giveBackLines` in js/explain.js). "Better" and "worse" in the coach are the absolute bands of `stands()` in js/explain.js. Hebrew: `js/i18n-he-facts.js`.

`e2e/fixb.mjs` checks the shuffled course answers, the lesson headers ("From a master game: ..."), the new endgame positions, `<html dir="rtl">` and the Hebrew sweep (`hebrewSweep`: lessons, endgames, review and game review, English left over except player and opening names). Hebrew for what the engine says is generated in `js/i18n-he-explain.js` (one key per way the sentence can be put together); the rest of lane B is in `js/i18n-he-fixb.js`.

## Lessons from games (positional play and pawn structure)

`data/positional.json` feeds the lessons with `source: 'games'` (`js/lessons.js`; `vGameLesson` in `js/app.js`) and the trades of the converting lesson (`simplify` in `data/conv-lesson.json`). A position is shown only when it is **about** its lesson (`docs/specs/2026-12-31-lesson-check.md`): the answer is the best move or within 0.10 pawn of it (Stockfish, 2,000,000 nodes, 4 lines); nothing is hanging and nothing is hit at once, so it is no tactic; the idea holds on the board and in the engine's line; and no check or capture that misses the idea is within 0.40. The question names the idea (`CONCEPT_ASK`), so a quiet developing move nearly as good is fine (the app says it is good and asks again), and every move that answers the question within 0.10 of the lesson's move is in `accept`; when every other move is over 2.5 pawns worse, tactics decide and the position is turned down. Fewer good positions beat more weak ones, so a lesson can be short of 12. `tools/lesson_concepts.mjs` is that test (pure), `tools/lesson_mine.mjs` runs candidates through the engine, `tests/fixtures/lesson-lines.json` keeps the lines each position passed with, and `tests/lessonconcepts.test.mjs` checks every position against them again. A set holds at most one position of a game, both colours, `level` 1 (easy) to 3; the lesson asks up to 8, easy to hard, with his own misses among them (`gamePick`). A position carries `game` (from the owner's games: his move there and what it cost), `src: 'master'` with `title`, or `src: 'real'` (another player's game: shown as "A real game"; with `book: true` and `line` it is a position those opening moves lead to, from no one game: shown as "A known opening"). Its words are written by hand about that position; their Hebrew is at the end of `js/i18n-he-lessons.js`.

## Rook endgames (the course)

Endgames > Rook endgames (`#rookc`, `js/rookcui.js`, spec `docs/specs/2026-12-22-rook-endgames.md`): ten lessons (`js/rookcdata.js`), each with a short idea, demos to step
through and positions he plays out against the engine until the result is reached (a queen or a mate; a draw held 12 moves). Every position's verdict is the Syzygy
tablebase's (7 pieces or fewer, lichess API) or Stockfish's at depth 24+, kept in `data/rookc-tb.json` so the app needs no network; the engine's reply is the cached best
move, or the app's Stockfish off the cached lines. The pure logic is `js/rookc.js` (`tests/rookc.test.mjs`: every stored verdict equals the cached one, every position can
be played to its end with the cached moves alone, the Philidor hint holds when followed literally, and a card's move changed the result), the words `js/rookctext.js`, the Hebrew `js/i18n-he-rookc.js`. The course trains the Endgames skill (Me > Skills, Today).

    ~/chess-trainer-tools/.venv/bin/python tools/rookc_build.py [--only lesson,...]    # asks the tablebase (1 request a second) and Stockfish, writes data/rookc-tb.json
    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json ~/chess-trainer-tools/.venv/bin/python tools/rookc_cards.py   # the "find the move" cards from his games -> js/rookccards.js (only moves that changed the result)
    CT_E2E=rookend node e2e/run.mjs        # phone and 3440, English and Hebrew



## The service worker (sw.js): one complete version

The rule: an installed app starts from one complete saved version, never from a mix of old and new files, and never from the network.
(`tests/swnet.test.mjs`, `tests/stamp.test.mjs`, `e2e/boot72.mjs`, `e2e/relmix.mjs`.)

- **The page and code** (every `SHELL` file and every navigation) come from the cache of the worker's version, `ct-vN`, at once. A file the
  cache does not hold comes from the network, the whole body under a limit (20 s without a byte, 120 s in all).
- **A damaged cache heals.** The install keeps the release's list in the version's cache (`./__list`). A `SHELL` file the cache has lost is put
  back when it is asked for, and once a first screen is up everything else that is missing is fetched (the whole cache too): only what is byte
  for byte that release's. With the list gone as well, the server's is taken while the server still has this version. Else the page gets the
  server's file once, unkept, and the next release makes the cache whole.
- **An install is all or nothing.** Every `SHELL` file must arrive whole (30 s without a byte, 280 s in all) and be byte for byte what
  `shell.json` lists (GitHub Pages can serve a new `sw.js` beside old files for a while after a push). The three Firebase SDK files must be in
  `firebase-ct`, fetched if they are not. Else the install fails: the old worker and its cache stay, and the browser tries again later. Files
  gather in `stage-ct-vN` first, so the next try downloads only what is missing.
- **The worker under a running page does not change by itself.** A new one waits. It takes over when a page that is just starting asks
  (`index.html`, before `js/app.js` is loaded; it then loads again once, waits 3 s at most, never twice in 20 s), or at a page change from one
  tab's first page to another when no exercise, game, review or analysis board is open (`js/app.js`, after the journal is on the device). No
  popup, no banner. The app asks for a newer version itself,
  after the first screen of every start and when it comes back to the front (at most every 30 minutes): the browser's own look on opening
  a page can wait until that page is closed.
- **Never under a page that is loading.** A worker that takes over while another page is still being loaded leaves that page with files of both
  versions, or with no answer (two tabs restored together). So the page that would let one in asks the running worker first (`ct-alone`): every
  page is asked for through it, and each says when its first screen is up. While another is loading (15 s at most), this tab starts on the old
  version, and the new one gets in at a later start or page change. A lock taken by the page (`navigator.locks`) does not do this: a page holds
  none before its script runs, which is after it was asked for. No answer in 1.5 s counts as "not alone"; nothing ever holds up a start. A released worker (to
  `ct-v71`) cannot be asked (it leaves no `pins-ct`): under one, the new worker is let in without asking.
- **Two tabs.** When one tab lets the new worker take over, the other goes on getting the files of the version it started with (`pins-ct`; that
  version's cache and its SDK stay as long as a page is on it) and reloads at its own next change between two tab pages. No file changes under
  a running page, and nothing reloads in the middle of an exercise.
- **Data files and images outside `SHELL`** are served from the cache and refreshed behind. The data files the older version had saved come
  along at an install, each as the new release has it (by its hash in `shell.json`: the kept copy when it matches, else downloaded, 90 s at
  most), so an offline start right after an update has them. One that does not arrive does not fail the update: the page fetches it again when
  idle.

**One page, one release** (`e2e/relmix.mjs`, in WebKit). Safari hands a page the modules it still has in memory, by address, without asking
the worker: after an update a reload ran the old `js/app.js` beside new files. So every release asks for its modules under its own addresses.
`tools/stamp.mjs` writes into `index.html` and `game.html` the release (`window.__page`), an import map (`./js/x.js` to `./js/x.js?v=ct-vN`,
every `js/` and `lib/` module of `SHELL`) and `?v=ct-vN` on the preloads and the entry script. It needs nothing of the page that reloads, so it
holds for every older release. The caches keep their files without the query. A mix that happens all the same is noticed three ways: the worker
answers `?v=` only with that release's bytes and else marks the file (`self.__ctMix()`), the start compares `js/version.js` with `__page`, and
an import that does not fit is caught by its message in each browser's words. The page repairs itself once a tab (`sessionStorage ctFixed`), then
shows the card. Safari before 16.4 has no import maps: there the page fetches its modules again before a repair or a start after a change.
Never load a module by an address the map cannot see (a query of its own, a path built as a string). Workers get no import map: they ask for
plain addresses.

| State | What a page gets | Changing version | Offline |
|---|---|---|---|
| No worker (first visit, a reload past it, a browser without one) | the server's files (the browser may keep one for 10 minutes). The worker is registered after the first screen | a reload reads the server | does not open. A stylesheet or script that never answers: after 8 s a card with a button, in his language |
| Old released worker (ct-v69 to 71: network first, takes over at once) | the server's files, its own cache when the server has not answered in 2.5 s | the new worker installs beside it and waits; the next start (the new `index.html`, or all tabs closed) takes it over | its old cache |
| New worker active | page and code from `ct-vN`; data outside `SHELL` cached, refreshed behind | a release arrives only as a new worker | the whole start, from the cache |
| Installing | the active version, unchanged | not yet | as active; with no active worker, as no worker |
| Waiting | the active version, unchanged | at the next start, or the next change between two tab pages, when no other page is loading | the same; a waiting version can take over offline (it is complete) |
| Failed install | the active version, unchanged | the browser tries again at its next check | as active; with no active worker, as no worker |
| Two tabs, one moved on | each tab its own version | the older tab reloads at its next change between two tab pages | each from its own cache |

**Offline after the first visit** (`js/warm.js`; `tests/warm.test.mjs`, `e2e/leftovers.mjs`): once the worker controls the page and it is
idle, the page fetches what the core pages need and the install does not hold (the set on screen, the pictures, the sounds, the puzzles and
lesson data, the small engine, the profile's shipped games), one file at a time and only what no cache holds: about 10 MB on disk, about 5 MB
compressed, none with the data saver on. Not fetched ahead: the other sets, the fonts, the explorer's shards, the Human opponent's nets, the
full engine. Kept across versions: the Firebase SDK (`firebase-ct`), fonts, sounds, nets, set art, explorer shards, the small engine.

**When the start cannot go on.** The sign-in code from Google is missing and does not come (a first visit behind a block or a dead link):
after 8 s a card says so, with "Try again". The page's code does not start for another reason: "Try again" (`__fixCode`) deletes the saved
copy only when the server answers with a whole `js/version.js`, Google's code is there, and no newer version is installing or waiting (that one
takes over instead). Offline it only reloads. A broken release is cured by the next one: the browser checks `sw.js` itself, even when the page
never starts. A Hebrew dictionary that is slow to come holds the first screen until 3 s after the page began, and the device's database holds
a read 3 s at most (the unsent changes stay in it, and a later start merges them).

**Release**, in this order:

1. Bump `V` in `sw.js` and `js/version.js` (every release: an installed app takes new files only with a new `V`).
2. `node tools/stamp.mjs` writes the release into the two pages and then `shell.json` (the hash of every `SHELL` and data file). Commit them
   with the release. Any later change to a listed file needs a new stamp. After adding a module to `SHELL`, `node tools/stamp.mjs --pages`
   writes the pages alone (`tests/shell.test.mjs` fails until it is run).
3. `node tools/stamp.mjs --check`, the last thing before the push. It reads the commit (`HEAD`), not the files on disk, and fails when
   `origin/main` is missing, `V` is not newer than its `V`, `sw.js` and `js/version.js` differ, `shell.json` is not what the commit's files are,
   or anything is uncommitted.
4. Push, then `node tools/live.mjs [backup.json]` from the same checkout: it fails until the site serves that `V`, and when a file is not what
   `shell.json` lists. A list that does not match the published files makes every install fail: installed apps stay on the old version until a
   release with a right list.

`shell.json` is written only at release, so branches do not conflict on it; on localhost the worker does not ask for it (and carries no data
files over, and heals nothing).

## Performance

How fast the app loads and runs with the owner's save, as one command (`tools/perf.mjs`; the report of 2026-12-18 and what was changed: `docs/notes/2026-12-18-perf.md`):

    CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node tools/perf.mjs                  # this checkout: phone, 1440 and 3440 wide, 3 runs, medians
    node tools/perf.mjs --root /path/to/other --label v42 --root . --label now --runs 3              # several checkouts, run back to back (same load)
    node tools/perf.mjs --budget                                                                     # exit 1 when the last checkout misses a target
    node tools/perf.mjs --devices phone --parts cold,warm --after 10                                 # fewer parts: cold,idle,warm,nav,mem; --idle 120 --use 300 --out DIR

Each run is a fresh Chromium; `tools/perf/server.mjs` serves the checkout over HTTP/2 like GitHub Pages and emulates the network for the page,
its service worker and its workers; `tools/perf/fakefb.js` stands in for `js/fb.js` so the app runs signed in (db mode, every background job)
with the backup as its database. The phone is 390x844 with a 4x CPU throttle and Fast 4G; the computers are 1440 and 3440 wide, unthrottled.
It writes a JSON and a markdown report (`tools/.perf-out/`): first paint, Today usable, bytes and the waterfall of a cold and a warm load, the
long tasks with their JS functions (from a trace), the screens from the click to the next frame, memory after 5 minutes, the engine workers.
Targets (`--budget`): phone cold load 3 s, warm 1.2 s, no task over 200 ms after Today is usable nor over 100 ms while idle, every screen
in 300 ms; the computers three times faster.

Today and a big account: the weak spots read every game, so they are counted a game at a time in slices of 10 ms (`js/todaywork.js`; `todayWork` and
`todaySlices` in `js/app.js`). What is not counted within 50 ms is shown as a page with grey rows and no main button (a Today already on screen
stays; Learn, whose button is the plan's next step, holds the button's place the same way); leaving the page stops the slices and the work done waits for the next visit (tests/todaywork.test.mjs and e2e/todaywork.mjs: the same lists
and the same page as all at once). A game's positions come from its UCI moves on a plain board (`js/replay.js`, `fensOf`).

What keeps it fast (tests/perf.test.mjs checks each gives the same answers as the long way): pure chess helpers are kept by their arguments
(`js/memo.js`: swapOf, seeGainSwap, looseOf, threatOf, replyLabel); background jobs (classification, labels, the threat pass, the puzzles)
run in slices of about 25 ms when the page is idle (`js/idle.js`, the queue `bgDo` in `js/app.js`); `lib/chess.js` is patched to make a
position's legal moves once per `moves()` call and has `playUci` (a move without its Move object); the Hebrew dictionary loads only in Hebrew;
`index.html` preloads every module (keep its list in step with the imports) and registers the service worker after the first screen;
**`lib/chess.js` is patched (re-apply on a lib upgrade):** `moves({ verbose })` makes the position's legal moves and FEN once and passes
them to each `Move` (whose SAN otherwise generated every legal move again; without them it uses its piece type's moves), `move()` passes
its legal moves too, and `playUci(uci, promotion)` plays a move without making its Move; the patch is marked "perf patch" in the file and
guarded by `tests/perf.test.mjs` ("lib/chess.js patch: verbose moves, move() and playUci give what the library gave");
his games' positions and the memo caches are kept across starts in IndexedDB (`js/dcache.js`, keyed by the text of the code that makes them,
`CODE`: a change there starts it empty, a release that changes none of it keeps it), and while the first start waits on the network the trees are walked and the seed's moments worked out
(`bootWarm`). A memoised function gets an `id` (kept by dcache) only when its module, and all it imports that the function calls, are in `CODE`
(tests/dcache.test.mjs fails otherwise). A page with no worker reads the server, where a file may be 10
minutes old beside a newer one, and what such a page saved would outlast the next release, so it saves only when loaded 15 minutes after the
device first ran its V, and not while the worker keeps an older version's cache or a newer one waits. The kept data is taken and saved only
while `js/version.js` V reads as the running V (before the first save the server's copy too), and never from a newer V;
a release bumps it with `sw.js` V (the test checks they agree). The engine (`js/engine.js`): the full engine
on computers, lite on every phone and tablet however much memory it has (`handheld()`: also an iPad that calls itself a Mac, and a tablet that asks for the
computer's pages), so the full engine's 100 MB never comes to one unasked; Settings > Engine and credits chooses either, and the choice is kept. The full engine's build is decided once per
device (`engineFullBuild`: threaded where the page is isolated) and never downloaded twice; the first visit (no service worker, so no
isolation) runs lite until the full one is cached. Nothing downloads at startup: background work waits for `engine.allowBackground()` (the
first screen up and the page idle); on a returning computer whose full engine is not cached yet it may download it then, unless the
connection is cellular or saving data, while a phone's background analysis waits for the first screen that needs the engine (the analysis
board, a review, a game). `tools/engine_quality.mjs` measures the two builds at the app's budgets (docs/notes/2026-12-18-perf.md); `tools/first_pass.mjs` measures what the first pass's node budget changes in the review (docs/notes/2026-12-26-first-pass.md).
While the full engine starts (over a second: a slow device, or its first download) the analysis board's bar and lines come from a small
one-thread engine (`engine.standIn`, `#evrow[data-ev=soon]`), ended when an engine is up. `search()` never answers with it: labels, grading,
drills' replies and everything stored wait for the engine itself. An engine silent after it started (nothing for 7 s, `isready`
unanswered; or no search line for 20 s and no move when told to stop) is replaced once and the search run again; silent twice, the screen
says so. Silence is judged by the engine's output, never by how long a search takes. Tests: `tests/enginewait.test.mjs`.

## A bad mobile link (start from this device's copy)

A phone stuck on "Loading your training" on 4G (2026-12-21): the start waited for the network at every step (Firebase's sign-in check, the
saved settings with `getDocFromServer`, a page of up to 1000 games, the 3.6 MB seed, the list of profiles, drill D's file), each with a timeout
of 15 to 30 s or none, and refused the SDK's own local copy (`fromCache` was an error). Now (`js/store.js` `loadAll`, `bootUser`; `js/app.js`
`loadSaved`, `startRefresh`, `mergeServer`; `js/merge.js`; e2e `e2e/slownet.mjs`): a device that read its whole profile once (`ctFull:<uid>:<profile>`
in localStorage, with the counts of that read) draws Today from the SDK's persistent copy (`cacheSizeBytes` unlimited, so nothing is evicted; a copy
with fewer documents than the full read, less this device's own deletes, is no copy) when the server has not answered by about 1.6 s after the page
began (every other wait of the start ends by about 2.7 s: `bootLeft`), shows "Syncing…" and reads the server in the background. The sign-in check
goes on with the uid the device kept (`ctUid`) after 1.5 s; the real answer fills in the user, and another account (or none) is a lost sign-in.
**Firestore serves nothing, not even its own cache, until Auth has answered**, and Auth waits for its first `accounts:lookup` (30 to 60 s on a hung link;
measured with the real 10.12.2 SDK): `js/startfetch.js` gives that one lookup 1.2 s on a device that signed in before (not at a first sign-in, not while
a redirect sign-in is under way), then fails it like a network error, so the stored user is kept and the device copy reads at once (`node e2e/fbreal.mjs`:
the real SDK through `js/fb.js`; it needs the internet for gstatic, so it is not in `e2e/run.mjs`; `e2e/fakefb.mjs` makes its Firestore wait for its fake Auth
the same way). `getRedirectResult` only waits after a redirect sign-in; Firestore uses `experimentalAutoDetectLongPolling`; collections are read in pages
whose size starts at 40, grows to what the link brings in about 10 s (at most 1000) and halves (not under 20) after a timeout (`js/pagesize.js`), with retries and
a progress line (`#bootnote`). The loading screen adds a card with the stage and Open offline / Try again when the start has made no progress for 8 s, never
after a fixed time (a slow link still bringing files is not stuck): progress is a script or stylesheet that arrived (not the data files fetched beside the start), a step of the start (`__boot`, `__stage`), a new loading
line; once the saved games are being read in pages, which no file marks, 20 s (`index.html`; e2e `slownet`, `SLOWNET_ONLY=stuck`). The waits of a start, in order: the
guarded lookup 1.2 s, the sign-in race 1.5 s (`AUTH_WAIT_MS`), the server race for the device copy until 1.6 s after the page began (at least 0.25 s from
then), the device copy, then the seed (2.2 s), profiles (2.3 s), drill D's file (2.5 s) and the kept positions (2.7 s) each at least 80 ms.

**A start reads little (2026-12-24).** The Firestore SDK goes through its whole local copy of a collection for every page asked from the server, on the page's
own thread, and one thing at a time: on a phone the full read beside the read of the copy froze the screen for a second again and again, and held the copy up
until its old time limits gave it up, so the start waited for the server only. Now the copy is read first; the server's settings, one document, are asked for
meanwhile. When they are the ones the copy has (and none of this device's own writes of them is unsent), the last full read is under 6 hours old (`FULL_MS`)
and the card maps, one document per opening, hold nothing later (`holdsCards`), nothing more is read; otherwise the collections are read, after the copy.
Every settings save changes them and a deck or review write stamps them after itself; the maps are looked at too because two devices can write the settings over each
other's stamp and a map is written whole. A game stored without a settings save elsewhere is seen at the next full read. Asking for the settings puts the new ones in the copy beside older
cards, so the record (`ctFull`) is marked `part` first and cleared by a full read or when nothing was new (each read has its own mark, two tabs share one copy): an app closed half way reads everything next time.
A slow copy is not given up. When the settings are the copy's own and the last full read is recent it is waited for (up to 60 s a collection) and the settings
are then asked for once more, since another device may have saved meanwhile; otherwise the server is read too after 8 s and the first of the two is used
(`tests/slowcopy.test.mjs`; e2e `slownet`, `SLOWNET_ONLY=reads`).

**And older than that, or with other settings there, only what changed (`changedSince`).** With 500 stored games a full read is about a thousand billed reads of the 50,000 a day
the whole app has. So until the last full read is 7 days old (`FULL_MAX_MS`), a start that cannot take the copy as it is lays over it what changed:
the games still waiting, the games that ended within 3 days of the newest one kept (`RECENT_S`) or later, the games checked deeper since a day before the last full read (`deep.at`), and a count of each collection (one read per
1000 documents). A count that is not what the copy and those answers add up to (a game added earlier, one deleted) reads that collection whole.
Reviews and deck items carry no time of writing, so they are read whole when the settings say another device wrote: a stamp (`deckAt`, which every
version of the app sets, `itemsAt`, `cardsAt`) or the write count of another page (`acks`). The device keeps those beside its full-read record, and
its own settings writes move them on (`commitMeta`), unless another device's were there. After an erase or a restore (`epoch`), with a card map behind while the settings are the
copy's own (within 6 hours), with a write of the
settings still unsent, or with no count (`js/fb.js`), everything is read. What a start like this cannot see until the next full read: a finished game
written again by another device without a new document (analysis and labels, which each device can work out itself), and a review or item whose
settings write never arrived. Measured with 500 games, 200 reviews, 100 deck items (e2e `lightstart`, reads billed): a new device about 810; the
next morning with nothing new 45 (was about 820); after the cloud job wrote 8 games 51 (was 830); after another device played and reviewed about 350
(the games are not read again; was 820); within 6 hours 15, as before.

**Another device's deeper analysis is never written over** (`js/merge.js deeperThan`: the full engine over the lite one, then the later rule, then the
later check). A finished game taken from this device's copy may be older than the server's, so before its first whole write that one document is read
(`store.checkStored`: writes of one turn, and the lists the daily upkeep is about to write, go in queries of 30; each document is still one billed
read) and the deeper analysis goes into the write and into the page. With no answer (offline) the write waits and is tried again; a coach game is
written at once, since its moves may be nowhere else. A deeper copy that arrives with a slow start's refresh is taken too (`takeDeeper`); a game
being looked at is changed only once it is left. The checks: `tests/datasafe.test.mjs`, e2e `deeper`.

**A redraw keeps what was typed on the welcome screen.** The first screen is drawn again when the Hebrew dictionary comes late or the server's copy
arrives; the welcome card puts back the name, rating, site, day's length and cursor he had (`welcomeKeep`, e2e `welcomekeep`).

**A release does not rewrite every stored game.** A release that changes how games are read (`CLSV`, `LABV`, the skill facts) has every stored game
worked out again in idle slices. Those writes (`upkeepPut`, `js/app.js`) are at most 100 a day on a device, the newest games first; the others are
worked out again at a later start and written on a later day. Nothing in them is the player's own (e2e `upkeep`).

**A stale start never overwrites the other device.** Until the server's copy is merged in, the settings and every deck document (review items and the
move-card maps) are held, not written (`store.holdWrites`), never released by a timer; each such write is also kept on the device from the moment it is
made until the server has it (the journal: one layer per page, with the settings it started from, in the kv store under `journal2:<uid>` per profile).
**The unsent settings are kept twice**, per page: in localStorage (`ctJ:<that key>|<page id>`, written in the turn of the save, so it is there when the
database is late or silent) and in the kv store (`journal2s:<uid>`, `{ page id: entry }`, in the same transaction as the layers). Chromium writes
localStorage to disk late, so a killed browser loses its last seconds there; the database can be late or broken. A start reads both (`bothKept`): the
body with the higher write number, once, unless either says those writes are no longer unsent (`{ took: n }`: another page merged them; `{ gone: n }`,
database only: its page sent or dropped them). What is in localStorage counts against the origin's quota (about 5 MB; one record measured 17-30
thousand characters). Games and reviews are not held:
the SDK's persistent cache keeps each write it is handed, so a newer version of one is handed to it at once, not queued behind a write that waits for
the network. Closing the app offline loses
nothing: the next start merges the layers with what it loads (`applyJournal`, newest first) and writes the result. A layer goes only once a start has
merged and written it (`store.journalTaken`): in the database in one transaction; in localStorage the start first writes its own key, which holds what it
took, then cuts the other page's down to the number taken (`{ took }`, the latest 20 stay, for a page that is still open; with localStorage full, so that
it refuses the start's own key, the other's is cut once the database holds it: a shorter entry always fits). A database that answers late
or never holds no start up, and until it answers, a deck write is handed to the SDK at once as well. The merge is `js/merge.js` (pure, `tests/merge.test.mjs`):
cards and deck items go one by one to the later review (`last`; a tie: more reviews, then learned earlier; a retired item beats a live one), in place so an
open drill holds the live item; a card or item only one side has is kept; the settings go three ways (the copy the start began from, ours, the server's).
Where both sides changed a settings field: counters add the work of both (`xp.total`, `xp.today` on one day, `puz`/`calc` `games`/`solved`, `rush.runs`);
`hist`, `daily` (same day), `devs`, `rush`, `vision`, `see`, `spar` and anything named best/streak/longest key by key, the larger number; every list joins
(`converted`, `fzFixed`, `rookDone`, `bossBeaten`, `puz.seen`, the logs); another day's `daily` or `xp` day is the later day. **Still ours** (the open app's
value, written last): a rating or other number both sides changed (`puz.rating`, `calc.rating`, the drill ratings), every string, flag and setting.

**Nothing is merged twice (proof of delivery).** A write can reach the server without the page hearing of it, and merging its kept copy again would add
its counters again and put old values over newer ones. So each page has an id (`<device>.<random>`) and numbers its writes (rising time): the settings
carry `acks` (page id -> latest number; merged as the highest; the latest 16 pages and the latest of 8 devices are kept), a deck document carries `wt`
(the number of the write that made it), and `dels` names the deck documents deleted lately (100). A layer's settings are dropped when `acks` has them;
when `acks` has an earlier write of that page, only what came after it counts. A page that `acks` no longer names counts as covered only when 16 later
pages are there, which may have pushed it out (`covers`: a tab open for days does not count its own saves again). A deck document with `wt` equal to the kept number is skipped; with a
later one it wins a tie and is not deleted by the older change. A backup is imported without the three. What an older version of the app kept or wrote
has no numbers and is merged as before. Still possible: two tabs that start at the very same moment and merge the same layer can count it twice if one
of their writes is then lost; a save the server took without answering, whose proof 16 later sessions pushed out before the page that made it heard of it,
counts twice (also when a newer tab took it over and sent it while the old tab's own send still waited); a browser killed within moments of a save, before either copy is on disk, loses it; and a browser killed seconds after a start took a kept save
over, followed by a start whose database does not answer in time, can count it twice. With localStorage full and no database, a page closed before its
write went loses it. `tests/journal-proof.test.mjs` runs thousands of random histories (lost writes, no answers, a late database, two tabs,
another device, killed browsers with localStorage behind, full storage, tabs left open) over the real store, merge and `applyJournal`; the hard ones leave
out of their check the histories with a plain write (below) and never add 16 later pages while an open page holds a save whose answer was lost.
**An open app catches up** (`catchUp` in `js/app.js`): when the browser says it is offline, and at the first tap, key or return to the front after 10
minutes without one, the same writes are held. A try (`readSince`) waits for the writes already on their way (`store.writesSettled`, 10 s; the server's copy
holds them, so the base must too), then reads the settings alone, one document. As this device knows them (`merge.js equalDoc`, whatever the key order):
the held writes go out, nothing else is read or drawn. Otherwise the whole profile is read and merged as at a start. A try that fails or times out is
repeated. So that the settings tell of a deck change too (a wrong answer or a card grade earns no XP), every deck write stamps them (`meta.deckAt`,
`store.onDeckSave`). Without the catch-up the next write of the settings or of a card map replaced what another device had saved meanwhile
(`e2e/gaps.mjs`, two devices and coming back).

**The settings are saved in a transaction.** They (today's counts, ratings, preferences) are one document, written whole, so every save reads the
server's version first (`commitMeta` in `js/store.js`): the version this page last had is written over as it is, any other is merged with ours three
ways, from the version both grew from, and the result is this page's new base. A save whose answer was lost finds its number in `acks` and is not
counted again. Writes the SDK still holds (an older version's, a page's without its database) are waited for first. A transaction does not work
offline or without an answer (15 s): the save stays in the journal and goes the same way later. Where localStorage refuses the save, the database's copy
keeps it, and where that does not work either it is a plain write, as older versions make it: then only the SDK's queue can keep it, and such a
page can replace a save it has not heard of yet. A transaction leaves the SDK's local
copy as it was, so the listener brings it up to date, or the document is read. Tabs of one device take over each other's kept saves at a start: a
layer keeps a list of what it took over (`taken`), so that work is counted once whichever tab's save arrives.
**Two devices open at once** (`store.listen`, started by the first screen; `store.onMetaMoved` in `js/app.js`): an open page listens to the settings
and takes in another session's version by the same rule, filling the objects already there (`keepInPlace`), so a drill goes on with the same ones and
is never drawn again. It drops the cards of an opening started over elsewhere. It never writes; it stops while the page is hidden. A heard `deckAt`
means cards or items changed too: at the next touch here, not within 10 minutes of the last full read, the page catches up as above.
**Move cards are merged when written** (`cardsRef` in `js/store.js`). A tree's cards are one document, so it is written in a transaction that merges
card by card with the server's (`merge.js mergeCards`: the later answer), after the settings, whose start-over records take the old cards out. The
answer waits in the journal while there is no connection. The settings say which documents changed (`meta.cardsAt`), and an open page reads just those.
An answered card costs 2 writes and 3 or 4 reads, and 1 more read on each other open page. A page without its database still writes the document whole.
**Erase and restore** stamp the settings with a new `epoch`, a time, but always later than the one there (a device's clock can be ahead). A page that meets a newer one (in a save or by the listener) drops what it has not saved,
its journal too, and loads again; nothing is merged across epochs.

What a merge of two devices' answers gives: XP (total and today), the puzzle, calculation and rush totals and the day's counts (`DAY_COUNT` in
`js/merge.js`) add the work of both, where the common version has that total (the day's counts: a day record); other `daily`, best and streak values
keep the larger number; a rating both changed is this device's, except that a record with no rated answer (made by opening a drill) gives way to a
real one. Deck items, reviews and games are not listened to, and each is written whole: when two devices save the same one, the one that reaches the
server last stays. An older version of the app writes the settings without reading them and does not know `epoch`: what it writes over comes back only
with the next save of a newer page that had it, and after an erase or a restore it can put its old state back, as before.
`tests/listen.test.mjs` and `tests/settings-sim.test.mjs` (random histories of 2 to 4 pages: every answer counted once, and the writing stops).

`CT_E2E=slownet npm run e2e` (slow 4G, lossy, Firestore hanging, the sign-in check hanging, a fresh device and the way out; a stale start where the
other device saved newer cards and settings; an offline session closed and reopened; a partial copy; the sign-in answers).

## One damaged document never blocks the account (`js/shape.js`)

A stored document can be damaged (a bug, a write cut off, a hand edit). Every read of the database and every restored backup goes through
`checkDoc` / `checkMeta`: what can be used is loaded, and **nothing of the rest is deleted or written over**. Only what would break the app counts;
a missing optional field or a field the app does not read is fine. Settings, Your data says how many saved items were left aside.

| what is damaged | what happens |
|---|---|
| a game, review or deck item that cannot be used (no moves, unreadable text, wrong id) | left out; `put`, `remove`, `putPending` and the transaction of a queued game refuse to write it (`store.asideList()`) |
| a part of a game or a review (classification, opponent name, clocks, flags...) | loaded without it; the wrong value moves to `setAside` in the same document |
| a card map, whole or some cards | the good cards load; new answers go to `cards-<tree>~2` beside it, and the two are read as one (`splitCards`) |
| his own opening changes | bad entries left out; the transaction that writes them keeps them under `setAside` (beside those set aside before) |
| a settings field of the wrong kind | moved to `meta.setAside` |
| the settings document unreadable | it stays; `data/app~2` is read and written instead, then `~3` up to `~9` (the games stay under `app`). The cloud job skips such a profile |
| an unsent change kept on the device that cannot be read or merged | the others are merged; that one is kept beside the journal (`ctJbad:` in localStorage, the last 20) |
| the profile list | good entries kept, the rest saved under `aside` |

A stored game whose moves cannot be played is found when it is classified (`dropBroken` in `js/app.js`) or when a backup is brought over. Erasing a
profile deletes the damaged documents too. `e2e/damaged.mjs` feeds damaged forms of every kind through the load and restore paths.

## Puzzles and lesson puzzles

The puzzles are Lichess puzzles (CC0): `data/puzzles.json` (the main set), `puzzles-low.json` and `puzzles-high.json` (loaded only for who gets them), rows `[id, fen before his move, "his-move solver-move reply ...", rating, themes]`. Every solver move has been checked with native Stockfish: a puzzle whose answer is clearly not the best move, or does not win or hold, is taken out. Another move that also wins is not a fault of the puzzle: the app searches any other move and accepts it (`js/played.js`).

Lichess tags the whole line, so a theme alone does not make a lesson's puzzle. The 31 themed lessons (`js/lessons.js`), their worked examples and the placement test show only what `data/lesson-pz.json` lists (`PZ.lessonList`; loaded with the first lesson that needs it): puzzles where a detector finds the lesson's motif on the board in the solver's first or second move and the win comes from it (`tools/puzzle_themes.mjs`, written from the lesson's own words), with one answer up to that move by the engine (for zugzwang and defence also "what if he could pass"). Where another motif's name fits the move better (a discovered attack, a fork, a trapped queen ...) it is not that lesson's puzzle, and a puzzle is in one lesson only: the first of `ORDER` in `tools/puzzle_lessons.mjs` that takes it. At most 400 a lesson, spread over the ratings, those with the motif at the first move first; only one or two that look alike (`likeness` in `tools/puzzle_themes.mjs`: the same mating picture, the same finish, the same moves), none a reader refused (`REFUSED`), and half of "Tricks in the opening" at least are not mates. A last look (`lastLook`) then takes out the thin ones of four lessons and puts nothing in their place. Some motifs are rare (Pillsbury's mate: seven in all). A lesson with under 50 of them in what is loaded takes the easier and harder sets too. General practice by theme keeps every right puzzle.

After a change to a detector, a lesson's words or a data file:

    nice -n 15 node tools/puzzle_engine.mjs --out DIR                     # every puzzle, resumable (--first ids.json: these first)
    node tools/puzzle_lessons.mjs --work DIR                              # report; writes DIR/deep.json and DIR/null.json
    nice -n 15 node tools/puzzle_engine.mjs --out DIR --deep DIR/deep.json
    nice -n 15 node tools/puzzle_engine.mjs --out DIR --null DIR/null.json
    node tools/puzzle_lessons.mjs --work DIR --write                      # data/lesson-pz.json, and the wrong puzzles out of the data files

The lists are a set of the lesson gate (`puzzles` in `tools/lesson_gate.mjs`): a changed list fails `tests/lessongate.test.mjs` until a fresh reader has read a sample of it again.

`DIR` is outside the repo. Tests: `tests/puzzlethemes.test.mjs` (detectors), `tests/lessonpuz.test.mjs` (what a lesson can pick).

## Slow puzzles

Learn > Puzzles > Tactics > 5 slow puzzles (`#slow`, `docs/specs/2026-12-22-slow-puzzles.md`): 5 positions a day, no clock and no streak. At most 2 are missed moments of his own games, the rest come from the puzzle files at or a little above his level, more often from themes he misses, and at least one is a quiet move when the files hold one. The same day always gives the same 5, a solved puzzle rests 60 days, a set left halfway continues, and a missed position returns by the deck of missed ones. `js/slowpz.js` is the pure part (Today asks `slowStatus(S.meta, date)` -> `{ waiting, left, href }`), `js/slowpzui.js` the screens, Hebrew in `js/i18n-he-slowpz.js`; tests in `tests/slowpz.test.mjs` and `e2e/slowpz.mjs`.

## See it blind

Board visualisation without a board (`docs/specs/2026-12-19-visualise.md`): Learn > Puzzles > See it blind. Five drills, each with its own level (1 to 8, up at 80% right, down at 40%): Squares (colours, diagonals, knight moves, timed), Paths (knight, bishop and king distances), Follow the moves (a position from his games or lines, then 2 to 8 moves as text, then questions), Blind puzzles (mate in 1 or 2 and one-move tactics as a piece list) and Your lines, blind (a learned line said with no board; a clean recitation grades its cards Good once a day). A sixth mode is a whole blind game against the computer (his colour, the play-out's strengths, the normal start or a midgame from his games) that ends by revealing the board and can be reviewed on the analysis board. Shared: the move picker (`pickerPress`, `resolveMove` in `js/blind.js`), a 2 s peek that costs 3 points, a score and a streak per drill, and the summary after each round. Progress is `S.meta.see`. A switch in that group puts one round a day in the Calculation block of Today. The questions and levels are pure (`js/blind.js`, `tests/blind.test.mjs`), the words are `js/blindtext.js` with Hebrew in `js/i18n-he-blind.js`, the screens are `js/blindui.js`, the styles `css/blind.css`, the browser test `e2e/blind.mjs`.
