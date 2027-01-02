# Your games by opening

Date: 2027-01-01. Why: a strong player who saw the app liked most of all that it "keeps all the games based on openings". It does so only in pieces: every game's row names its opening and the search
finds it, an opening he studies lists "Your games" and where each one left his lines, the analysis board says how often a position was reached. Nowhere can he see all his games sorted by opening.
This makes it one clear place, in Games.

## What he sees
1. **Games has two views, "By day" (as now, the default) and "By opening"**; the last one chosen is remembered on the device. Same filters and search in both.
2. **By opening:** two groups, "As White" and "As Black". A row an opening: its name, the number of games, wins, draws and losses as a thin bar, and the score in percent. Most played first; openings with fewer
   than 3 games are folded under "Other openings". Names are written properly (Alekhine's, King's Indian, Queen's Gambit).
3. **An opening's page** (`#games-opening-...`): the score; **how he comes out of the opening** (the median evaluation after move 12 from his side, in words and a number, from the stored analysis); its variations,
   each with games and score; **the move where it usually goes wrong** (his first inaccuracy, mistake, miss or blunder in the first 15 moves that came back in 2 or more games from the same position: the position, what
   he played, how often, the better move; tap to see it on a board); then all its games, newest first. If he studies this opening in the app, one quiet link to its page; if not and the app teaches it, "Learn it".
4. **One sentence at the top of the list** only when the numbers carry it: the best and the weakest opening with 8 or more games each and at least 15 points between them. Else nothing. Never a claim from a few games:
   under 8 games a percentage is shown grey with the count beside it.
5. Blitz and rapid follow the app's setting; games whose result does not count (`voidRes`) are listed and not scored; typed and over-the-board games are in; coach and bot games are not.

## Practise this (added 2027-01-01)
The main button under the usual mistake opens the position as an exercise, find the better move, on the screen of Missed positions (`fixScreen`, the
deck's own flow; no new drill). All the repeated positions of the opening run through it, the most repeated first. Only those the deck would take:
a costly move that shows on the board (15 points of winning chances or more, not a deep one: `counted` and `visible`, as `positionCandidates`). So an
inaccuracy that comes back is shown on the page but has no exercise. When the position shown is not one of them and others are, the button says
"Practise your repeated mistakes"; when none is, there is no button. A position comes back for review as the deck's do: its card `p-<game>-<ply>`
is made at the first answer (no card when he leaves before answering). One card a moment: when a game of that position already has a card of
Missed positions, that card is used (a right answer before its day does not push it further off; a wrong one starts it over); when another drill
holds the moment (threats, safe captures, punish, refute) it is asked and no second card is made. It does not count into the 5 new positions a day.

## Rules
Transpositions: the opening's name comes from the last named position of the game, as now (`openingName`); the group is `openingGroup`, moved to a pure module of its own (`js/byopening.js`) with the page's numbers.
No new stored data: all of it is worked out from the games in memory, in under 50 ms for 3,000 games on a computer (measured; idle slices if not). English and Hebrew. Phone and computer (on a computer the page opens beside the list as
a game does). At most one main button. Chess.com's and Lichess's games alike.

## Proof
Unit tests on the seed games: every game is in exactly one row, counts and scores equal an independent count, the repeated mistake is really the same position with the same move, the median is right, names, 3,000 games in time.
Browser test `e2e/byopening.mjs`: phone and computer, English and Hebrew, no games, one game, filters, search, back, a game opened from it.

## Choices made while building
- **Which games:** the ones "By day" shows (the app's setting decides what comes in), without coach and bot games. A game with no opening name goes
  into "No opening name", under "Other openings".
- **One opening, one row:** Chess.com's and Lichess's spellings are one ("Caro Kann" and "Caro-Kann"). "Giuoco Piano Game" goes under Italian
  Game, "Alapin" and "Closed Sicilian Defense" under Sicilian Defense, as variations. A variation is the words after the opening's name, to the end
  of its first name, four at most.
- **Folding:** when every opening of a colour has under 3 games, they are shown, not folded.
- **Filters:** with "Losses", "Losses not reviewed" or "With blunders" the rows count the matching games only, with no percentage, bar or sentence.
  A search (opponent or opening) keeps the percentages and has no sentence. An opening's page is always of all its games.
- **The sentence** compares openings of both colours, by the counted games; it needs two openings with 8 or more.
- **Out of the opening:** the position after White's and Black's 12th move; shown from 3 games that reach it with an evaluation. A mate counts as 10
  pawns. Under 0.35 "about equal", under 1 "a bit", under 2.5 "clearly", else "winning" or "losing".
- **Where it goes wrong:** per game his first inaccuracy, mistake, miss or blunder (the stored labels) in his first 15 moves; the same position and
  move in 2 or more games. The most frequent, then the dearer, the earlier, the more recent. Nothing repeated: the section is not there.
- **Study / Learn it:** the link goes to an active tree of that colour with lines that end in this opening. "Learn it" goes to a gambit he can
  start, or (a starter profile) to "Choose your openings"; other profiles get no "Learn it", having no page that starts a tree.
- **The last view** is a device setting (`prefs1.gamesView`). On a computer the page Games opens beside the list stays a game, as now.
- **Measured** (Node on the Mac): 3,000 games with the sites' opening names into rows, 36 ms the first time and under 10 ms after. Games with no
  name of their own (typed ones) are named from `data/openings.json`: 0.4 s for 3,000 such games, once a session (over the 50 ms; not sliced).
