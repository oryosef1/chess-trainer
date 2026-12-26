# Check his reply

A common flaw: a player makes a move, then loses to a check, a capture or a fork he never looked at. The habit is three questions before every move:
**my checks, my captures, HIS checks and captures after my move.** This drill trains the third from his own games. Code: `js/reply.js` (pure: items,
motifs, the day's queue), `js/replyui.js` (the screens), `js/replytext.js` (the words), `js/i18n-he-reply.js`, `css/reply.css`. Tests: `tests/reply.test.mjs`,
`tests/reply-he.test.mjs`, `e2e/reply.mjs`. Deck kind `rc`, ids `rc-<game>-<ply>`, pace kind `rc`, route `#rcdrill` (`-due`, `-new`).

## How it differs from the others

- **His threats** (`js/threat.js`): the position after HIS move, a threat that was already on the board. A moment with `thr: 'missed'` is left to it.
- **Is it safe?** (`js/bc.js`): the position after his move, one question, a rating. **Find his reply**: the same board, free practice, no ladder.
- **Check his reply** asks BEFORE the move: the board shows the position he was in, his played move as a ghost arrow ("You want to play Nf5"), the move is played,
  and he moves the opponent's pieces to find the punishing answer. No rating: a ladder (1, 3, 7, 14, 30, 60 days, `js/srs.js`); a miss is due tomorrow.

## The item (`rcItem`)

His move at ply >= 6 (no book moves) where the stored lines say: the evaluation fell by at least 150 centipawns for him (a mate counts) and 12 points of winning chance, the move really hurt (before it his
winning chance was over 25%, after it under 60%: a game already lost, or still clearly better after the move, teaches nothing), his move was not the engine's, and the opponent's best reply (the first move of the stored line after his move) is forcing:
a **check**, a **capture**, or a **threat** (a quiet reply whose follow-up in the line, after his answer, is a capture or a check). New items skip moments already in a deck of drill A, His threats, Punish his mistake or Missed positions.
The record of a position the rule no longer offers stays in the deck and is not counted (not as done, not as due). `RC_V` is bumped when the rule changes,
so the pool size kept in the profile is counted again.

## The questions

- **Name his reply**: the answer is the engine's reply, a stored line within 5 points for the opponent, or a mate; any other move, quiet ones too, is asked of the engine
  (150k nodes, three lines, then the move alone; `window.__ct.rcEngine` in the tests). Right: "Yes, that is why it was a mistake", then the better move he had (a green arrow, the ghost stays); a toggle shows his
  answer's line. Wrong: his reply as an arrow, the line on the demo, and one sentence of why by motif (`replyMotif`): mate, mate threat, fork, pin (to the king), discovered
  attack, a hanging piece, a capture, a check, a threat; then what it wins. A threat is named only when he can carry it out right now (`replyThreat`: the
  position after his reply with him to move again): the line's next move of his if it mates, checks or wins material there, else a mate in one or a winning
  capture the reply made possible, else no threat is named. The line's own third move comes after my answer and often takes the piece that answer moved.
- **Safe or not?**: a candidate move, either his real blunder or the engine's best move in the same position (when it has a tempting forcing reply that fails,
  `safeAlt`). Safe / Not safe. Not safe on his blunder: he then shows the refutation on the board. About half of a session's items are asked this way, and the
  candidate is a coin toss between the blunder and the safe move (the safe move only when he stood at 40% or better); a repeat of an item is asked the other way round (`sessionModes`, `modeOf`).

## Wiring

- **Today**: the Calculation block, after His threats: `rc` (due) and `rcnew`, 5 positions a day while the pool is not empty (`rcQueue`). The pool's size is kept in
  `S.meta.rcPoolN`, counted in the background (`warm`).
- **Train**: a row in Calculation. **Skills**: the "Seeing his threats" skill lists it among its trainers, and the skill of the week's entry uses it after the focus moments.
- **Strip**: "My checks · My captures · **His checks & captures**" above the board.
