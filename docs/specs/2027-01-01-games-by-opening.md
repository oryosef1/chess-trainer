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

## Rules
Transpositions: the opening's name comes from the last named position of the game, as now (`openingName`); the group is `openingGroup`, moved to a pure module of its own (`js/byopening.js`) with the page's numbers.
No new stored data: all of it is worked out from the games in memory, in under 50 ms for 3,000 games on a computer (measured; idle slices if not). English and Hebrew. Phone and computer (on a computer the page opens beside the list as
a game does). At most one main button. Chess.com's and Lichess's games alike.

## Proof
Unit tests on the seed games: every game is in exactly one row, counts and scores equal an independent count, the repeated mistake is really the same position with the same move, the median is right, names, 3,000 games in time.
Browser test `e2e/byopening.mjs`: phone and computer, English and Hebrew, no games, one game, filters, search, back, a game opened from it.
