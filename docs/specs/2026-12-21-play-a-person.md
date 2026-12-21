# Play a person (2026-12-21)

A bot that plays like one real player, built from that player's own games. Entry: Train, Play, "Play a person" (`#person`): Bini (from his seed file), Me (the profile's own games), recent players, and a field for a Chess.com username (public games, the last 6 months, through the scout's cached fetch; a plain browser request).

**Profile** (`js/persbot.js`, pure; kept as small JSON in the device cache `persbot1`, built again on demand): his book as each colour (position without move counters or en-passant square, hashed; his turn only; kept at 2 or more visits, to move 20), his rating per time control (the chosen one picks the nearest Maia net, 1100 to 1900), style numbers 0..1 (castling shares, trades, aggression; blunder rate and accuracy only from analysed games) and his main lines per colour (games grouped by position after 8 plies, told as far as they agree, with his share of games and his score).

**Play** (`coachGame` with a `persona`, `js/persbotui.js`): in book he samples his own moves by frequency after a short pause and the screen says how often he plays it; once a position is not in his book he is out for good, a note says so ("He left his book here - from now on he plays like a 1650 player") and Maia at his level plays, sampled at a temperature that follows his blunder rate (0.35 to 0.8, 0.5 by default), with captures, checks, wing pawn pushes and his castling side nudged by at most x0.6 to x1.4. If Maia cannot load, the 1500 engine plays and the screen says so. Either colour; the coach's clock, coaching and exam options. A game against a person never changes the coach's strength or record.

**After**: the coach's end panel plus where his book ended and "His repertoire" (`#personrep-...`), the opponent prep.

Tests: `tests/persbot.test.mjs` (book, colours, transpositions, sampling, leaving, strength, style, nudge, lines, Hebrew), `e2e/persbot.mjs` (Chess.com mocked; phone EN, phone HE, 3440 wide).
