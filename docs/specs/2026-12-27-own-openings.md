# Your own openings

2026-12-27, from app version 80. The advice in section 8 is accepted. Step 1 is being built. "Read" = seen in the code. "Measured" = run with node on a busy Mac.

## The problem

Two built-in profiles have their own trees. Everybody else gets starter lines for 800 to 1400 players. A stronger player cannot train other openings. Nobody can change one move without a builder.

**The answer:** a small list of the player's own lines and changes, laid over the present trees. Learning, cards, sparring and reviews use them like any other line.

## Present numbers (measured)

Tree | Lines | Move cards | Cards per line
---|---|---|---
White, 1.e4 | 139 | 614 | 4.4
Open Sicilian | 35 | 119 | 3.4
Evans / Vienna | 31 / 12 | 103 / 28 | 3.3 / 2.3
Caro-Kann | 71 | 260 | 3.7
Accelerated Dragon | 65 | 294 | 4.5
Slav and the rest | 47 | 162 | 3.4
Grünfeld | 71 | 350 | 4.9
Starter, all three | 38 | 235 | 6.2

- A line has about 9 moves of the player. Many are shared, so it adds only 2 to 6 cards.
- The largest tree is 10 KB of moves, or 187 KB with explanations and quizzes.
- A learned card takes about 130 bytes.

**A 5 MB PGN** (made up: 24 half-moves a chapter)

Reader | Time | Result
---|---|---
`loadPgn`, with variations and comments, 4,743 chapters | 3.4 s | main lines only
`loadPgn`, moves only, 21,119 chapters | 13.7 s | main lines only
Trial reader that keeps variations, 5,164 chapters | 4.0 s | 46,457 lines

The app's reader cannot be used for this:
- It drops every variation.
- It refuses a chapter with two comments in a row, a comment after a variation, or an empty move (`--`).

So a new reader is needed. A phone will be slower.

## 1. Where lines come from, in order

1. **Change one move, or add one line,** from the analysis board or a game review. It is small, helps every player, and proves saving, syncing and undo on a few lines.
2. **A PGN file or pasted text.** This is what a stronger player needs most.
3. **The player's own games.** "You played this in 14 games. Keep it as yours?" It uses 1's button and 2's lines.

Not planned: a tree editor, fetching a study by link, sharing lines.

## 2. Data

**Where.** One document per tree, next to the move cards: `users/<uid>/data/app/deck/own-<treeKey>`. The starter version ends in `-s`, as opening resets do now. Both modes in `firestore.rules` let a player read and write everything under their own id (read), so **no rule change is needed**. Deck documents already get the offline copy, backup and "Delete my data".

```
{ id: 'own-white-s', kind: 'own', last,
  base:  { on: true, at, ks, imp },  // worked out from picks
  picks: { "<imp>" | "sw": { on, whole, plain, at, off } },
  lines: { <hash of moves>: { m: 'd4 d5 c4', n: 'Main line', g: 'Chapter 3', src: 'pgn', at, since, off, ks, bare } },
  ans:   { <position>: { san: 'h3', at, off } },
  acc:   { <position>: { san: 'Nc3', too: { Bc4: <import> }, at, off } } }
```

- `base`: are the built-in or starter lines on? They are never copied. **One rule:** the switch is what the latest choice still standing chose (an import's Turn off or Keep, or a tap on the switch; none: on). `picks` lists the choices, one entry each, merged like every other entry; `base` is worked out from them after every write and merge. Undo of an import takes its own choice out, so what a later one chose stays, and what stood before it comes back. When the last line of a file is undone, the switch is on again (it is on the page only while there is one). The app's lines are asked whole beside the file's (`base.ks`) after a tap on, a Keep on a file whose lines are here already, or a Keep that came after a Turn off still standing; a later tap off ends it. With `base.ks`, a line added by hand while the app's lines were off (`bare` on the line) replaces theirs where it has another move, as a change does, but only at a move of its own: where the file plays that move too, the file's rule decides. A line added by hand while theirs were asked never takes one of them away.
- After Undo of X the switch and the lines are those of the history without X, with these exceptions. The document keeps what each action wrote, not the file or the tap: a later import or change by hand that would have written something else without X (lines it left out because of X, lines it shared with X, a Keep that found nothing to bring back, a move he could play only while X held the app's lines off) stays as it was written; importing that file again adds its lines. And a tap off stays his choice although without X there may have been no switch to tap then.
- A document saved before `picks` keeps its meaning until something is chosen or an import is undone; its choices are then read from `base` and the lines (`so`, `ks`), and the time of an old tap is known only from `base`. The day of an old import is the earliest of its lines (one removed or brought back since is dated later), and while the app's lines are on every old Turn off counts as before what turned them on. An "on" read from a document without `base.ks` asked the app's lines beside the file's but not whole; it is marked `plain` and stays so until something is chosen again, so Undo gives back the lines that were asked.
- In "Your changes" a Keep on a file that was here already has its own row while taking it back would change something.
- `ks`: the line came with an import made with "Keep". Where such a line has a move and the app's lines have another, the app's lines stay whole: no one move is asked there. Each line asks its own, and a move of either counts as right (`also`, the rule of two answers in a file), so neither is a mistake in a lesson, a review, sparring or a game. Between the file's own moves (in one file, or one import and a later one) the rule above holds: a move the app's lines play takes no place (its lines are never stopped), and the first other move goes on beside the app's, whether the app's move stands before it in the file or came with an earlier import. A second move that is not the app's only counts as right, its line left out, and the report says so. So a file that lists 1.e4 first and then 1.d4 keeps both, and after 1.d4 a 1.c4 line is left out. A change by hand in that position (`ans`) replaces them all, as before. An app version that does not know the mark reads such a line as before it: the file's move is asked there and the app's line stops; nothing is lost. A line saved before the mark has none and means what it meant.
- `ans`: the player's answer in one position.
- `acc`: a file had more than one move in a position. `san` is asked, the moves in `too` count as right and have no card. It is written at the import, so the order of lines and of devices cannot change which move is asked. A change by the player in that position replaces them all.
- Where the app's lines themselves have two moves in one position (they meet by another move order) and a file has only those moves there, nothing changes: both stand, no `acc` is written. So a saved opening brought back stops none of the app's lines.
- A line that another opening of the same colour already shows (kept from the board by another move order) is not added a second time.
- `off`: removed, but kept for undo.
- `since`: the line's place among the lines where two disagree (the latest first) is when it was written. A line written again by a later change, or put back by Undo, keeps that place; `at` says when the writing was done, for merging.
- **Undo of a change** (in the list and right after) takes back the line the change brought (`by`), and his lines added since that only that move held up. A line that was there before stays, and one he removed and brought back is his own. Where another change of his has since come to stand on the line, it stays up to before the move taken back.
- PGN comments go in separate documents, `own-<treeKey>-c1` and so on, up to 300 KB each; words are kept once, with every import that brought them, and a copy merged from several devices stays under 900 KB (the newest notes go first). They are not stored before step 3.
- The document is written as one text (`__json`), with its id and kind beside it, as the move cards are: field by field, each entry would get index entries of its own, and one document may have 40,000. Both forms are read.

**How it is applied.** A new pure file, `js/own.js`, takes a tree's lines and this document and returns new lines. `applyRep` calls it. `applyRep` now runs before the deck is loaded (read), so it must run once more after.

**Cards keep their history.** A card's id is made from the tree, the position and the move (read), not the line.
- An unchanged move keeps its card, also after an import.
- A replaced move's card is kept and no longer asked. Undo brings it back with its history.
- A line whose cards are all known counts as learned.

**Changing an answer.** Lines with the old move stop just before it. The new line is the path, the new move, and any moves after it on the board. Where the path was in that position before (it went and came back), the change is for the position: the way round is left out of the new line, and the sheet names the move by the first visit (`propose`). The sheet, for a change and for a new line, says how many lines really stop (`stops`, `js/own.js`): also an older line of his that the new one takes the place of, and the lines of an opening it turns off (another first move than 1.e4; a gambit White no longer leads to).

**Two devices.** Today the later copy of a deck document wins whole (read), so one device's change could vanish. `own` documents must merge entry by entry, later `at` wins. This also applies where held changes are replayed.

**Old app versions.** They ignore the new documents and ask the old moves until that device updates. Cards and changes stay safe.

**Limits.** 1,000 own lines a tree, 5 MB a file, 900 KB of comments. Measured, on random lines:

Own lines | Moves | Cards | Cards when all learned
---|---|---|---
1,000 | 138 KB | 4,694 | 596 KB
2,000 | 279 KB | 8,258 | 1,048 KB

A Firestore document holds 1 MiB (general knowledge, not tested), so 2,000 lines would break the cards document.

**Export.** "Save as PGN" uses `js/pgn.js`, one chapter per group. A move that only counts as right is written as a bare variation; one that a line plays is in the file with that line. Where a line of the player's plays another move than an app line, the chapters with that line go first (the one that has it earliest before the others), so a file brought back keeps his move beside the app's, and without the app's lines asks his. The last move of a line of his carries the name it is shown with (`[%ctline ...]` in its comment), so bringing the file back gives the same name whatever other lines are there. Another program may show that mark in the comment. Each chapter also has the app's key of its opening (`CtOpening`), used only for a gambit: its moves are White's too, so without it they would be read as White's. A gambit's lines go back into the gambit; while it is not started, what the file brings back of it counts as here, and only new lines go to White. An unknown key, or a line that does not start as the gambit does, is read as without it.

## 3. Checks at import

Found | What happens
---|---
A text with no header anywhere and more words than moves, comments aside (a web page that holds "1. e4") | Not a PGN: "No lines found in this text." A plain move list, with or without numbers, is read.
A move that is illegal or ambiguous | The line stops before it. The report names the chapter and move.
A chapter from a set-up position | Left out, and counted.
An empty move (`--`) | The line stops there.
Colour not known | A set of games with one player's name in every one of them: that player's side, game by game. Else the side that mostly has one move per position. Always shown, one tap to change.
Games that share a chapter name | The report calls each by its players and its date, else its round. Shown only: a line is not named by it, so no name of a person is stored with a line or goes out with Save as PGN.
A name that two chapters have | The list and its warnings add the chapter's place in the file. A warning names the chapter as the list does; a number alone is not used, since the list leaves chapters out.
Both colours in one file | Guessed and changed per chapter.
Two answers for the player | The first is asked. The other also counts as right. The app's move and the file's, with "Keep": both lines stay (section 2, `ks`).
The player's move marked `?` or `??` | Left out.
A line that ends on the opponent's move | That move is cut.
Over 1,000 lines | The player picks chapters. Counted: his lines that are here and the ones he would add. A line the import leaves out does not count, and where it would not fit it is not stored. A chapter is read to 2,000 lines at most, and the sheet says "Over 2000 lines".
Lines with another first or later move than the one asked (in this file, or in his lines) | Left out, and counted, with the position and his move. A chapter's row says what of it is left out. The sheet says how to change the move.
Another first move than 1.e4 as White | The Open Sicilian is off, so its lines are left out and counted, and are not written.
More than 5,000 games in a file | The first 5,000 are read, and it says so.
A comment that is never closed | It ends before the next game's headers. The report names the chapter.
A course with one line a game (the same Event, White the chapter, Black the title) | One chapter for each White, the lines named by Black. Only with no result or rating, several lines a chapter, and no name on both sides.

**Weak moves: warn, never forbid.** A changed move is checked right away, an imported line just before it is learned. It warns when the move costs 10 or more points of winning chances.

**Speed.** Read in small pieces, with Cancel. Nothing is saved before "Add".

## 4. Teaching without explanations

The lesson shows the move, then asks for it from memory. It says only what is certain:

- "Your line plays 6.Be2."
- "You played this in 14 games." (counted)
- "Your note:" and the PGN comment, as plain text. The app does not vouch for it.

No plan, quiz or trap is made up. Another good move gets today's sentence, "Also good. Your line plays another move here."

**Must be fixed first:** about ten places in `js/app.js` expect every line to have a quiz and a plan (read). A line without them would crash the line page.

## 5. Screens

No new tab. One main button a page at most. Every string also needs Hebrew. Moves and numbers are examples.

**Analysis board, opening panel.** One new row, one of:
- "Play 8.h3 from now on" (the player's line has another move)
- "Add this line" (the lines have no answer here)

**The sheet after it**
> **Play 8.h3 from now on?**
> It replaces 8.Nc3. 4 lines stop here. Their progress is kept.
> [Play 8.h3] [Cancel]

If weak, one more sentence: "The engine prefers 8.Nc3: 54% against 41%."
Then: "8.h3 is your move now." [Undo]

For a new line: "**Add this line?** 9 moves, 3 of them new to you." [Add] [Cancel]. Then: "Line added." [Undo]

**Game review, last page.** Under "You left your line at 8.h3 (your line: 8.Nc3)." one row: "Play 8.h3 from now on". Same sheet.

**Line page, More.** "Change a move" opens the analysis board on this line. Own lines also have "Remove this line", then "Line removed." [Undo]

**Openings, More.** Two rows:
- "Bring your own lines" / "From a PGN file"
- "Your changes" / "3 changes" (a list; each has "Undo")

**Bring your own lines**
> Use a PGN file from a study or a course. Only you can see it.
> [Choose a file]
> Or paste it here
> [Check the lines] (appears once there is text)

While reading: "Reading… 40%" [Cancel]

**The report**
> **164 lines in 12 chapters**
> You play: [White] [Black]
> Starter lines: [Turn off] [Keep]  (Keep, unless the file covers them: below)
> Chapters: 12 of 12 (closed)
> 3 things to know (closed)
> [Add 164 lines]

The "things to know":
- "2 chapters start from a set-up position and are left out."
- "Chapter 4: 12.Nf3 cannot be played there. The line stops before it."
- "In 3 positions you have more than one move. The first is asked; any other counts as right when you play it."
- "In 2 positions you have more than one move. Each line asks its own, and any other of them counts as right when you play it." (with "Keep")

Too many: "3,200 lines. Choose chapters, up to 1,000."
Nothing usable: "No lines found in this text." When there is nothing to add and no choice on the page would change that, the one main button is "Choose another file".

**The White set a file goes into.** A starter player's 1.d4 lines go into the Queen's Gambit and his 1.e4 lines into White with 1.e4, also when he has not chosen that set: adding the file chooses it (the report says so, and the Undo right after takes the choice back). A file with both first moves is split. When an opening of his already starts with that move (his White was changed to 1.d4, say), the lines stay there. Other first moves go where they went before. A profile with openings of its own is not touched by this.

**Starter lines at an import.** Keep is preselected. Turn off is preselected only when it leaves out no line of the file that Keep holds (a file saved here and brought back has the app's lines and the player's, two moves in some positions) and, in every opening the lines go into, the player's lines (old and new together) are no fewer than the app's and meet every first choice of the other side that the app's lines meet, or the app's lines are off already. The choice is also shown when the app's lines hold every line of the file: with them off, the lines would be added as his. Reason: the switch stops every one of the app's lines in those openings, also the ones the file says nothing against, and a few lines must not do that without a tap. Keep keeps every one of the app's lines, also where the file has another move (section 2, `ks`): the app's lines and the file's are both learned, and the report says in how many positions there is more than one move. A White opening whose lines then start with more than one move is called "White repertoire". A file whose lines are here already adds none, but Keep may bring the app's lines back beside them (turned off, or stopped by an import saved before): the button then reads "Bring back the app's lines", and nothing is written without that tap (an opening the player switched off stays off until Keep is chosen). With Turn off shown, the sentence under it is "In the openings these lines go into, the app's lines stop. Their progress is kept." (a file can hold both colours, and openings it does not touch stay).
File too large: "This file is over 5 MB. Split it and try again."
After: "164 lines added." [Learn the next line]

**An opening's page, More.** "Starter lines", an on/off row, and "Save as PGN". On is both: the app's lines whole beside the file's. Off, a position has one move, so where the player's own lines have two, the row also says how many of them are not asked. In "Your changes" an import none of whose lines is listed (a change by hand covers them) reads "Lines from a PGN file".

Task | Taps
---|---
Change a move, from the board | 2 after the move
Change a move, from a review | 2
Undo at once / later | 1 / 4
Add a line, from the board | 2 after the moves
Import a file | 5 and the phone's file picker

**Where own lines are shown** (display only, `js/ownname.js`; the document is not changed, so an older version still reads it)
- An opening's name stays true for its lines (Black): when a line of yours answers otherwise than the app's lines, in one of your first four moves, the opening is shown as "Black against 1.e4" (or "1.d4 and the rest"). Undo brings the old name back.
- A new or imported line goes under the group its moves belong to (3.exd5 in the French under "Against the French"). A group takes a line only when neither the moves nor the name the openings table gives it contradict what the group is called; when not sure, "Other lines". A group that holds a line of his own is the last to be folded into "Other lines".
- A title or chapter name of the file that says something stays. Else the line is named by its opening and its distinguishing moves. No page or sheet waits for the openings table: names fill in when it is here, and a load that failed is asked again on a later page.
- A line cut short by a change is not listed or counted under its old name for moves it no longer has. Lines cut at the same place are shown once. Cards and progress are kept; "due" counts only moves still asked. Undo brings lines and names back.

**After an import**
- When the import ends lines early, one sentence shows above "Add", not folded: "12 of your lines stop at 4.c3. Their progress is kept." The number is what really stops. No sentence when nothing stops.
- An opening's result names its own next line as "Next:". The Openings button takes the openings in turn, so it may start another one: then the result says "Next in this opening:".
- "Learn the next line" opens the first line just added that has something to learn. If all are known: "You know these lines already." and "Open the opening".

## 6. Copyright and privacy

- Imported lines, chapter names and comments are stored only in the player's own data, devices and backup file.
- A game link holds names, ratings, date, opening name, moves and labels (read). The opening name comes from the app's own table. A test must prove that no imported text enters a link or shared PGN.
- No imported line may be used in the app's own content or tests. We write our own test files.
- `docs/legal/privacy.md` needs one sentence: "Opening lines and notes you import are stored only in your account and on your devices."

## 7. Steps

**Step 1. Change a move, add a line.**
Files: new `js/own.js`; `js/app.js`, `js/merge.js`, `js/keyrevui.js`, `js/openui.js`, Hebrew, `sw.js`, `index.html`.
Also: make quiz and plan optional; let White games without 1.e4 belong to a tree (today they belong to none).
Tests: change, undo and cards; two devices changing different moves; an old version leaves the document alone; e2e from board and review.
Can go wrong: a lost change at sync; a slower start; gambits and other 1.e4 extras shown to a 1.d4 player.

**Step 2. Import a PGN.**
Files: new `js/pgntree.js` (reader, no DOM) and `js/ownui.js`; `js/openui.js`, the privacy page.
Tests: variations inside variations, several comments, every row of section 3, 5 MB on a real phone, a comment with HTML in it.
Can go wrong: a wrong colour guess; a frozen phone; exports written in ways we have not seen.

**Step 3. Learn a large import well.**
Lines met most in the player's games come first. Engine warnings and notes appear in the lesson.
Tests: order, warning, no sentence without proof.
Can go wrong: 1,000 lines feel endless. At 25 new moves a day, 4,694 cards take 188 days. Show only the next chapter.

**Step 4. From your games, and export (built).**
The row, on an opening's page above More, two short lines: "You often play 4.d3 (8 games)." / "After 3...Bc5. Keep it?" On a page already at 12 actions it goes to the top of More, and the closed More line says "You often play 4.d3". Opening a page writes nothing to his data: the engine's word for the row stays on the device.
- Offered: 5 games or more, by position, and half or more of the last 10 games that reached it. Not offered: a move already answered, changed back, removed, or right there by his file; a change that would end every line of the opening.
- The engine first. 10 points weaker than its move: never offered to keep. "After ..., your X is better" only when one search of both moves puts X 10 points ahead; else no row.
- One row per opening; a week after an answer for the next; "No, keep my line" never returns; Undo. A later "no" wins over a change made elsewhere.
- Save as PGN: one chapter per group, lines as variations, notes as comments, colour in `Orientation`, no names of people added, no games or links.
Tests: counts by position, share and age, never asked twice, both merge orders, export then import.
Can go wrong: keeping a bad habit. The engine warning comes first.

## 8. Decisions

Question | My advice
---|---
Which step first? | Step 1.
After an import, are the starter lines on? | On ("Keep"), unless his lines cover them (section 5). One tap changes it. Before, they went off by default, and a one-move import replaced all of them.
Two answers in one position? | Ask the first, accept both. The app's move and an imported one with "Keep": each line asks its own, accept both.
Largest import? | 1,000 lines a tree, until the cards document is split.
Weak moves? | Warn at 10 points, never forbid.
Show PGN comments? | Yes, as "Your note", only to that player.
Is import paid? | Free while the app is invite only.

## Not checked

Phone speed, real study and course files, the 10-point warning level, and how large notes affect the start.
