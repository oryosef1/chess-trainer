# Why a move is bad: say the cause

Design only, no code yet. It covers the coach's retry box (`js/coachwords.js`), the box after a move is kept, and the review
(`js/explain.js`). It builds on `2026-12-29-coach-words.md`. The rule stays: a sentence that cannot be proved on the board is not said.

## 1. What the boxes say today
I read 98 retry boxes, picked across every kind of sentence, out of 881 mistakes that cost 8 or more points of winning chance.
**Teaches** = you learn why. **Thin** = true, but it only says what he does. **Useless** = "his best answer is X, and after it you
are worse". **Misleading** = true, but it points away from the reason.

| | teaches | thin | useless | misleading |
|---|---|---|---|---|
| 98 coach boxes | 28 | 37 | 29 | 4 |
| the same, weighted by how often each kind appears | 23% | 38% | 36% | 3% |
| 30 review boxes, other positions | 10 | 16 | 4 | 0 |

The guess is confirmed. The boxes say **what** he wins, and rarely **what your move changed**. The kind "already under attack, and
your move didn't deal with it" does say it, and all 4 of those teach. One box in three is a bare verdict: 306 of 881.

**Coach and review.** I built both boxes for the same 30 mistakes. In 14 the main reason was different. Examples: the coach says
"attacking your queen" and the review says "knight fork"; the coach gives a bare verdict and the review says a queen could be taken.

### What a good teacher would say
"Move / his answer", then the teacher's sentence. Letters: **A** it was already there, **H** your move helped his piece, **G** the piece
left a job, **O** it opened a line, **S** it walked into something or shut in its own side, **M** a better chance was missed,
**K** plan, king or pawns, **X** another tactic, **N** no short honest reason found.

Teaches already (28): 0, 2-5, 48, 49, 54, 56, 59, 61, 75-83, 86, 88-90, 94-97. In 8 of these a cause from section 4 (always "it was
already there") would be said as well. The grades are one reader's; the positions are not printed, as some games are not public.

Thin (T), useless (U) or misleading (!), 70 boxes:

| # | move / answer | | teacher | # | move / answer | | teacher |
|---|---|---|---|---|---|---|---|
| 1 | Nf8 / Bc7 | T A | the pin was there before; the rook had to move | 41 | a3 / c6 | U K | a3 waits while he builds ...d5 |
| 6 | Rxe8+ / Rxe8 | T H | the trade brings his other rook to the open file | 42 | Rc4 / Rd8 | U M | Rc5 hits the h5 pawn |
| 7 | Na4 / e4 | T G | the knight guarded e4 | 43 | Qa1 / Qxf3 | ! N | he just took f3; the box talks about h3 |
| 8 | Nd4 / d2 | T G | the knight on f3 watched d2 | 44 | Qc5+ / Qc3 | T H | he blocks the check and hits your queen |
| 9 | Qd6 / Nxf5 | T M | the bishop could step away with a threat | 45 | exf5 / e4 | T O | your e4 pawn held his e5 pawn back |
| 10 | a5 / Rd1 | T K | he takes the open file first | 46 | Qh6 / g4 | T G | the queen guarded g4 |
| 11 | fxe4 / Qxe4 | T H | the trade brings his queen to e4, hitting e6 | 47 | e6 / Rb1 | T A | Rb1 was coming; the queen had to leave |
| 12 | a6 / Bxc6+ | T H | a6 asks for a trade that comes with check | 50 | Bb7 / a5 | T S | the bishop takes the queen's way back |
| 13 | h6 / Nxf6+ | T X | his trade pulls the bishop off h6 | 51 | Bh4 / g5 | T K | better to trade on f6 than be chased |
| 14 | Qa6 / Rh5 | ! M | Nc5 was the chance; d4 is not the point | 52 | e5 / Bc4 | T A | Bc4 was coming; the queen had to leave |
| 15 | e5 / g3 | U N | small endgame slip | 53 | Bxe5 / d6 | T N | he hits two pieces' squares; hard to put shortly |
| 16 | Qxf7+ / Rxf7 | U M | Rxg7+ was the capture to look at | 55 | g5 / Qb4 | T H | g5 drives his queen to a better square |
| 17 | Qd8 / Nxc6 | U K | after the trade his knight gets b6 | 57 | Rac1 / e5 | T M | Re6 hits two pieces |
| 18 | c4 / Qa5+ | U H | c4 hits the queen, and it leaves with check | 58 | Bxb1 / Qxb1 | T M | Bd5 keeps the bishop working |
| 19 | gxf4 / Rxf4 | U H | the trade brings his rook out and opens the file | 60 | Nc3 / exd4 | T A | the pin on f3 was there; h3 asks first |
| 20 | Ba2 / Bd3 | U N | nothing clear | 62 | Rg8 / Qf3 | T H | Rg8 drives the queen to f3, where it hits two |
| 21 | Re1+ / Kg2 | U H | the check only helps his king | 63-68 | six moves | T M | a capture or check won something |
| 22 | Rfc1 / e5 | U S | after e5 the bishop on a7 gets trapped | 69 | Qxb5 / Rxc6 | U X | you cannot take back: ...Bxh2+ wins the queen |
| 23 | e4 / Be2 | U K | exf4 opened the game for your pieces | 70 | fxg6 / Qxe6+ | T G | the f7 pawn was guarding e6 |
| 24 | Qa5 / dxc6 | U M | b4 first hits the knight | 71 | Qxb8 / Nxe4 | T A | Nxe4 was already there |
| 25 | Kd8 / Kc4 | U M | giving the knight stops the pawns | 72 | Nb5 / Nc5 | T M | trade queens with check first |
| 26 | b3 / e5 | U K | b3 leaves c3 weak | 73 | Bb5 / Ng4 | T K | he gets your good bishop |
| 27 | Bh3 / Nxc6 | U K | the queens come off with your pawns doubled | 74 | Qxd4 / Bxc6+ | ! X | he gets the pawn back with check |
| 28 | a6 / d4 | U K | he takes d4 before your knight does | 84 | Nh2 / Bxd1 | ! M | Nd2 brings the knight to c4 |
| 29 | Qh5 / f3 | U N | lost anyway | 85 | h6 / Nc6 | T K | the king had to go for c3 at once |
| 30 | f6 / exf6 | U M | Nd5 goes for e7 | 87 | b4 / Rxd5 | T K | his queen comes in; the king had to step up |
| 31 | Rdf8 / Rh1 | U K | he gets the open file first | 91 | Rxd4 / Rxa6 | T M | there was a mate |
| 32 | Nh4 / d5 | U G | the knight on f3 watched e5, so ...d5 works | 92 | Qb2 / h4 | T M | the queen should stay near the king |
| 33 | Bg5 / Nbd7 | U M | Nb5 threatens a fork on c7 | 93 | e5 / Nxd4 | T M | Nd5 hits the queen first |
| 34 | gxf6 / Bf7 | U A | c4 was under attack; move it | 38 | Ra5 / Bxc4 | U M | Nd6 blocks and threatens c5+ |
| 35 | h6 / d4 | U K | a pawn move while he opens the centre | 39 | Rb7 / Be3 | U H | the rook only chases his bishop to a better square |
| 36 | Qe3 / Nxe4 | U M | Bxd5 won the exchange | 40 | Nc4 / Qd8 | U H | the knight only chases his queen home |
| 37 | Kg3 / f4+ | U S | the king walks into a pawn check | | | | |

## 2. The missing reasons, ranked
"Of the 70" is my reading of the boxes that do not teach. "Fires" is what a strict trial version really proves, with the lines the coach
already has and no extra search, over 881 mistakes and over 1,215 mistakes from the games in `data/`.

| reason | of the 70 | fires in 881 | in 1,215 | provable now |
|---|---|---|---|---|
| M a better chance was missed | 23 | 61 already say it | 63 | as a hint only; naming it gives the move away |
| K plan, king, pawns | 13 | - | - | mostly not |
| H your move helped him (chased a piece, or an even trade) | 11 | 47 | 51 | yes |
| A it was already there | 6 | 77 | 103 | yes |
| G your piece left a job (a piece, or a square) | 5 | 40 | 46 | yes |
| S walked in, or shut in your own piece | 3 | 3, one false | 5 | not safely |
| X another tactic | 3 | - | - | case by case |
| O you opened a line for him | 1 | 13 | 21 | yes |
| P the guard cannot take back (pinned) | 0 | 3 | 2 | yes |

The five provable families speak in **180 of 881 boxes (20%)** and 223 of 1,215 (18%). By today's kind of box: "attacking your ..." 67 of 148,
"already" 21 of 39, "fork" 18 of 47, "can be taken" 16 of 57, "then takes" 27 of 97, but only **17 of the 306 bare verdicts**. In the 98
boxes they turn 13 thin or useless ones into boxes that teach: weighted, 23% becomes **38%**. I read about 110 of the sentences the trial
version printed. One was false (the shut-in kind, now left out), and a few were true but weak: "attacks your queen" when it is a queen trade.

**So the cause will not fix the bare verdicts.** I looked for a missed win in the 289 verdicts that have no cause: in 61 the best line ends
a pawn or more ahead and yours does not, but only 11 of those start with a capture or a check, and in most of the ones I read the pawn falls
late in the line. A wider hint would mostly be noise. What helps there is seeing the line (section 3, second level).

### What more searching would buy
- **The same reply against the better move**, one search of 60,000 nodes (0.17 s on a Mac with the native engine; not measured in the browser or on a
  phone). I took 57 boxes with no cause; 46 could be searched. In 17 you then have a capture that wins material, but in only about 8 does it
  answer his reply itself ("After Bd3, Nf5 fails to Qxf5"). It names the better move, so it can only be used after the move is kept.
  Most of these need no search at all: play his reply after the better move and count the captures on that square.
- **Letting him pass** (null move, about 340,000 nodes, tried in the last round): 15 sentences on 60 boxes, about 8 of them the real reason, 5 or more
  pointing away.
- Verdict: **no extra search now.**

## 3. The design
**The retry box: cause, then price. Two short sentences at most, then the buttons.**

1. The cause: what your move changed, or what it left alone.
2. The price: his move and what it wins, or how you stand. If the cause already names his move, only the price is added.

> Your queen on d3 was guarding your bishop on c4. Now Nxc4 wins a bishop for a pawn.

- At most 25 words. No "his best answer is" when there is a cause. One cause only, the first that holds, in this order:
  left a job (piece), opened a line, left a job (square), even trade, chased, pinned guard, already there.
- Mate, stalemate, a new queen, a trapped or pinned piece, a discovered attack and the missed-win hint keep their place and words. A fork
  keeps its fork sentence second: the cause goes before it.
- No cause: the box is as today. A bare verdict gets shorter and honest: "I found no single clear reason. Best for him is
  e5: you are clearly worse, instead of about equal." The line is then the explanation, so "Show me" is the first button.
- The better move is never named or hinted by square while the retry is open. "Be7 does nothing about it" says what to deal with, not how; the
  sentence "didn't deal with it" already does the same.

**What to look for next time.** No third sentence. The cause is the lesson: "was guarding" teaches you to ask what the piece was doing. Section 5,
step 6 gives a two-word label per cause, for the review's list and for practice.

**Second level: yes, and it is cheap.** "Show me" already plays his line one move per tap, and `boardDemo` already takes a note for each
step (`notes`). Nobody passes any in the retry box. Give each step one sure fact, 8 words or fewer: "takes your pawn", "check", "attacks your
rook on c1", "you take back", "a new queen". A step with no sure fact shows only the move. `narrate` in `js/explain.js` already makes these facts,
in sentences; it needs to return them by step. This is the only real help for the bare verdicts. No new "Tell me more" button: it would be
a second name for the same thing.

**After the move is kept.** The better move may be named, so the counterfactual is added when it is provable without a search: "After Bd3, Nf5 fails to Qxf5."

**One reason for coach and review.** A new pure file `js/cause.js`: `cause({ fenBefore, uci, me, mine, reply })` gives `{ kind, text, from, sq, by }` or
null. The coach and `explain()` both call it, and both put it first. `pinLeft` moves into it. The price sentence should come from the same
function too: where the coach finds a fork, the review must not say "attacking", and the other way round. A test runs both on the same 200
mistakes and fails if the kinds differ.

**As built (step 5).** `explain()` asks `reviewReason()` (js/coachwords.js, the retry box's own rules). A cause proved on the board leads the
review, in the coach's words. One fact once: the review's own reasons, story of his line, counts and the "better move was a ... move" lesson drop;
only "not counted against you" stays, what his line wins at the end if the coach's words name no material, that his last move was a mistake, and where the better move goes if the coach never names it (one move, one price). Where the coach answers with a count or an attack and the review
already counts the same line, the review keeps its own words (they are longer and name the trade). Where the review only had how much worse it
got, it now says the coach's reason. A test is `tests/reviewcoach.test.mjs`. `pinLeft` has not moved.

## 4. The five families, exactly
Words used below. **Before**: the position before your move, with him to move instead (not used if you were in check). **After**: after your move.
**Better**: after the better move. **Wins on a square**: counting all captures there, he gains a pawn or more. **Ahead**: over the last two of the first
six half-moves after his answer, he is up at least a pawn compared with before. **Safe**: his piece cannot be won where it lands.
No family speaks when either line is a mate, or when your move is the engine's own move.

The checker (`tests/coachcheck.mjs`) proves each with its own code (`passTurn`, `takeOn`, `balance`, chess.js `attackers`), never with `js/cause.js`.
The examples come from the games in `data/`. "Was" is the box printed today.

Hebrew: a verb next to a piece name would need its gender. So the piece's **square** carries the verb: "הכלי שלך ב־d3" (for a pawn "הרגלי שלך ב־d3",
its own key). Each string below is one key with masked squares and moves.

### 4.1 Left a job: a piece or pawn
- **Condition.** He takes your man on S by his 2nd move, and S is not where your move started or landed. Your piece attacked S before and does not now.
  He wins on S in After, and not in Before or Better. He is ahead. Nothing else moved to or from S in between.
- **English.** "Your queen on d3 was guarding your bishop on c4. Now Nxc4 wins a bishop for a pawn." (2nd move: "Now he can take it: cxd4 comes next.")
- **Hebrew.** "הכלי שלך ב־d3 שמר על הרץ שלך ב־c4. עכשיו Nxc4 לוקח שם."
- **Checker.** Attackers of S before and after; `takeOn` on S in the three positions; `balance` along the line.
- **Example 1.** `r1b1k2r/1p3pp1/p2ppb1p/q3n3/2B4P/2NQ1N2/PPP2PP1/2KR3R w kq - 0 13`, Qxd6 (Nxc4). Was: "After Qxd6, your bishop on c4 can be
  taken. He captures it with Nxc4, and the line wins him a bishop for a pawn." Now: the English sentence above.
- **Example 2.** `2kr1br1/ppp2p2/2n1p3/3q2Np/5B1P/3P4/PPP1QPP1/R4RK1 b - - 0 13`, f6 (Qxe6+). Was: "After f6, your pawn on e6 can be taken. He
  captures it with Qxe6+, and the line wins him two pawns." Now: "Your pawn on f7 was guarding your pawn on e6. Now Qxe6+ wins two pawns."
- **Must stay silent.** `6r1/rp2Rppk/1p6/8/P2B1PP1/1b2R2P/8/6K1 b - - 1 36`, Bxa4 (Rxf7). The bishop did guard f7, but it took a pawn first: the
  count is level, so nothing was "won".

### 4.2 Left a job: a square
- **Condition.** His answer lands on S without capturing. Your piece could have taken on S in Before, and that would have won his piece. It no
  longer attacks S. In After his piece is safe there, and it gives check, newly attacks something it can win, or he is ahead.
- **English.** "Your pawn on f2 was guarding g3. Now Qg3+ is safe for him, with check." / "... and it attacks your pawn on a2."
- **Hebrew.** "הרגלי שלך ב־f2 שמר על g3. עכשיו Qg3+ בטוח בשבילו, ועם שח."
- **Checker.** Play his answer in Before; your piece must have a legal capture on S and `takeOn` must win. Then `takeOn` in After must be 0.
- **Example 1.** `r3kb1r/pp2pppp/2p3b1/4B3/3P2P1/1B5q/P1P1QP2/R4RK1 w kq - 0 16`, f4 (Qg3+). Was: "His best answer is Qg3+, and after it you are
  clearly worse, instead of about equal." Now: "Your pawn on f2 was guarding g3. Now Qg3+ is safe for him, with check."
- **Example 2.** `1r3rk1/4ppbp/2pp2p1/1q6/pP2P3/2PQ3R/P4PPP/1N3RK1 w - - 1 20`, Qg3 (Qc4). Was: "He answers Qc4, attacking your pawn on a2. That leaves
  you clearly worse, instead of a bit worse." Now: "Your queen on d3 was guarding c4. Now Qc4 is safe for him, and it attacks your pawn on a2."
- **Must stay silent.** `r1b2rk1/1p1nppbp/6p1/1N1Pq3/p3P3/B1P5/P2Q1PPP/R3KB1R w KQ - 2 16`, Qd4 (Qf4). The queen left d2, but from d4 it still looks
  at f4. The real reason is the discovered attack, and today's box says it.

### 4.3 Opened a line
- **Condition.** His queen, rook, bishop or pawn makes a move that goes through the square your piece left. In Before the move was not legal. Your
  move did not land on his target. He lands safe, with check, a new threat, or ahead.
- **English.** "Your bishop on d3 was standing in the way of his rook on d1. Now he can play Rxd7+."
- **Hebrew.** "הכלי שלך ב־d3 עמד בדרך של הצריח שלו ב־d1. עכשיו הוא יכול לשחק Rxd7+."
- **Checker.** The start square lies between the two squares of his move; the move is illegal in Before and legal in After.
- **Example 1.** `2rq4/1p1r3k/p5p1/4Q2p/2P5/2Nb1R2/PP4PP/3R2K1 b - - 4 27`, Bxc4 (Rxd7+). Was: "His best answer is Rxd7+, and after it you are a bit worse,
  instead of about equal." Now: the sentence above.
- **Example 2.** `r2r2k1/pp3n1p/6p1/3P1bb1/2BP1Q2/8/P2B1PPP/5RK1 w - - 5 21`, Qc7 (Bxd2). Was: "His best answer is Bxd2, and after it you are a bit worse,
  instead of a bit better." Now: "Your queen on f4 was standing in the way of his bishop on g5. Now he can play Bxd2."
- **Must stay silent.** `rn1r2k1/pp3pp1/1q3n1p/8/1PP2Bb1/5N2/P1Q1BPPP/2R2RK1 w - - 8 20`, Ne5 (Bxe2). The knight did stand in the way, but Bxe2 Qxe2
  is an even trade: the open line is not the harm.

### 4.4 Your move helped him: a chase, or an even trade
- **Condition, chase.** Your moved piece attacks his piece (not a pawn or the king) and could win it; it did not attack it before. That piece answers, takes
  nothing, is safe, and gives check or newly attacks something it can win. The same when he blocks your check with a threat.
- **Condition, trade.** You took a man worth the same as yours. He takes back on that square, with check or a new threat.
- **English.** "d5 attacks his knight, but it moves with gain: Na5 attacks your queen on b3." / "Nxd5 is an even trade, but he takes back
  with cxd5, and now his pawn attacks your bishop on c4."
- **Hebrew.** "d5 תוקף את הפרש שלו, אבל Na5 בורח ומרוויח זמן: התקפה על המלכה שלך ב־b3." / "Nxd5 הוא חילוף שווה, אבל אחרי cxd5 יש התקפה על הרץ שלך ב־c4."
- **Checker.** Attack before and after; `takeOn` on his piece's square if you could move again; `takeOn` on the new target after his answer.
- **Example 1.** `r2qr1k1/pp3pbp/2n1p1p1/8/2BP2b1/BQP2N2/P4PPP/R3R1K1 w - - 0 14`, d5 (Na5). Was: "After d5, Na5 is a knight fork: it hits your bishop on c4
  and queen on b3. That leaves you clearly worse, instead of about equal." Now: "d5 attacks his knight, but it moves with gain: Na5 is a fork. It
  hits your bishop on c4 and queen on b3."
- **Example 2.** `2rq1rk1/1b2bppp/2p1p3/p2n4/2BP4/P1N1B2P/1PPQ1PP1/3R1RK1 w - - 1 18`, Nxd5 (cxd5). Was: "He answers cxd5, attacking your bishop on c4."
  Now: the trade sentence above.
- **Must stay silent.** `r2q1r1k/2p3pp/1p1p1n2/p5B1/2B1b1P1/7P/PPPQ4/2KR1R2 w - - 2 21`, Rxf6 (gxf6). His pawn hits the bishop, but a rook for a knight is
  not an even trade.

### 4.5 It was already there, or the guard is pinned
- **Condition, already.** His answer was legal in Before and did the same: won on the same square, or attacked the same piece from a safe square. It still does
  in After. After the better move it does **not** (illegal, or nothing is won). Not said when your move created the target.
- **English.** "He could already play c4 before your move, attacking your queen on d5. Be7 does nothing about it." When he takes: "Qxe5 was already possible
  before your move." If today's "was already under attack" fits, that sentence stays; the two are never both said.
- **Hebrew.** "עוד לפני המסע שלך הוא יכול לשחק c4 ולתקוף את המלכה שלך ב־d5. ‏Be7 לא מטפל בזה."
- **Checker.** Play his answer in the three positions: true, true, false.
- **Example 1.** `rn2kb1r/pp3pp1/2p1pnb1/3q2Bp/3P3P/6N1/PPPQBPP1/2KR2NR b kq - 1 10`, Be7 (c4). Was: "He answers c4, attacking your queen on d5. That
  leaves you a bit worse, instead of winning." Now: the sentence above.
- **Example 2.** `3r1rk1/p1p1qppp/4p3/4N3/3p1Q2/1P6/1K4PP/3R1R2 b - - 0 19`, c5 (Nc6). Was: the fork sentence only. Now: "He could already play Nc6 before
  your move, and c5 does nothing about it. It is a knight fork: it hits your rook on d8 and queen on e7."
- **Must stay silent.** `4r1k1/ppp1Rppp/2n5/3q4/3P1B2/P1PQ1P2/6PP/1R4K1 b - - 0 18`, Rxe7 (Rxb7). Rxb7 was possible before, but after the better
  move, Nxe7, it is still possible, so it is not what separates the two moves.
- **Condition, pinned guard.** He takes on S at once and is ahead. Every man of yours that guards S (the king aside) has no legal capture there, and with that
  man gone his line piece would check your king.
- **English.** "Your pawn on f7 cannot take back on g6: it is pinned to your king by his bishop on c4."
- **Hebrew.** "אין לקיחה חזרה ב־g6: הרגלי שלך ב־f7 בריתוק למלך, בגלל הרץ שלו ב־c4."
- **Checker.** No legal capture on S from that square; remove the man, and his named piece attacks the king.
- **Example 1.** `r2q1rk1/pp3pp1/2n2bbp/4p3/2B3QP/2NP2N1/PPP2PP1/R3K2R b KQ - 1 12`, Nd4 (Qxg6). Was: "His best answer is Qxg6, and after it you are
  losing, instead of about equal." Now: "He answers Qxg6. Your pawn on f7 cannot take back: it is pinned to your king by his bishop on c4."
- **Example 2.** `2krb2r/1p3p1p/p1n1p1p1/8/8/B1R5/P1P1BPPP/1R4K1 b - - 3 18`, Kb8 (Bxa6). Was: "After Kb8, your pawn on a6 can be taken. He captures it with
  Bxa6, and the line wins him a pawn." Now: "He answers Bxa6. Your pawn on b7 cannot take back: it is pinned to your king by his rook on b1."
- **Must stay silent.** `r2k2nr/1bq1bQ1p/p1pp1n2/1p2p1B1/1P1PPP2/N1PB4/P5PP/R4RK1 b - - 2 15`, Kd7 (fxe5). A guard is pinned only two moves later in the line.

### 4.6 Added in the second round
- **Shut off (a kind of "left a job").** Your piece did not leave the guard: the piece you moved stepped between your bishop, rook or queen and what
  it looked at. The same conditions as 4.1 and 4.2. "Your knight on d7 shuts your bishop on c8 off from e6."
- **Skewer.** His bishop, rook or queen lands where it cannot be won, on one line with your king (or a bigger piece) in front and another piece
  behind; the front one moves and he takes the one behind; he is ahead; after the better move the same skewer does not work. Pins are already
  named by the fork and pin sentences (`js/facts.js`).
- **Order.** A shut line is looked for after the guard that left, the line you opened and the skewer; a man that is only traded is not lost.
- **Missed chance.** The better move wins material by your third move and keeps it, and your move lost none: not at once, and not later in his
  line. While the retry is open only where to look is said; once the move is kept, the move and what it wins. What was missed must be about
  the size of what the move cost (a capture too), the move played must not get as much, and the man taken must not fall in the bad line anyway.
  With one capture or check on the board the hint does not say where to look.
  Where his answer also attacks one of yours, that sentence stays after the miss.
- **Last resort (only where the box would say there is no single reason).** *A pawn that runs through:* a pawn of his queens later in his line,
  the new queen is not taken back, none of yours appears, none of his does in the best line, the eval fell by 1.5 or more.
  A castle that a check takes away was tried here and taken out: in the real mistakes it was never the point (a piece that falls after the check,
  or a queen that is hit, was).

**Left out on purpose:** shutting in your own piece (3 of 881, one false), releasing a pin (8, mostly false), and "it walks into an attack"
(today's "attacking your knight" already says it when the knight just moved there).

## 5. Steps for the builder, most gain first
Every step ships alone: position and near miss in `tests/coachwords.test.mjs`, a prover in the checker, Hebrew in `js/i18n-he-coach.js`, and
the checker over the 1,215 mistakes with 0 wrong. The grading: 60 fresh mistakes in their natural mix, read by someone who did not build it.

| step | what | number to reach |
|---|---|---|
| 1 | `js/cause.js` with "already there" and "pinned guard"; cause first, price second | speaks in 8% or more; 0 false in 40 read |
| 2 | "helped him" (chase, block, trade) | with step 1: 13% or more; 0 false in 40 read |
| 3 | "left a job" (piece, square) and "opened a line" | together 18% or more; **teaches 23% -> 35%**, misleading 0 of 60 |
| 4 | notes for each step in "Show me"; the shorter bare verdict | 90% of steps with a capture, check or attack carry a note; 0 false |
| 5 | the review uses the same cause and price | same reason in coach and review: 16 of 30 today -> 28 of 30 |
| 6 | a two-word label per cause in the review's list ("Left a guard", "Already there") | the label always matches the sentence |

Beside step 1, fix the four misleading boxes: (14) no "takes your pawn" when that pawn is less than half of what the move cost; (43) when his answer
captures, say what it captures before what it attacks; (74) no lone-pawn fact when his answer is a capture with check; (84, and thin 85) no
passed-pawn hint when the best line's pawn has not moved within its first 4 half-moves.

**Not reached by this plan:** plan and king-safety reasons (13 of the 70). They stay a line to play through until someone finds a proof.
**Stop rule:** a family that gives 2 false sentences in 40 comes out, and is not patched with a new exception.
