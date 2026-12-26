# His threats (Part 3, module 4)

Approved 2026-12-17, from the roadmap line "His threats, quiet and in-between moves".
Revised the same day after the review (`his-threats-review.md`, "build after these fixes"): the ten changes are listed at the end.
One builder lane. It reuses drill A's pool and session shape (`js/bc.js`, `bcPoolNow`, `bcRun`, `bcAsk`), `js/srs.js`,
`js/plan.js`, `drillRate`, `narrate` (js/explain.js), `boardDemo`, `puzzleLayout`, the lesson `build` pattern (`bcCourse`) and the
weak-spot machinery. It adds two fields to `classifyGame` events and changes no kind. Find code by name, not line number.

## Why

The question the app already prints in the warm-up checklist, rule 2: "Every move: what does his last move want?" Nothing trains
it. Drill A "Is it safe?" and "Find his reply" look at the position **after his own move** (what my move allows); "Punish his
mistake" looks for **his own** win; the weak spot "See his threat first" (`weakSpots`, key `ignored`) opens `focusMoments('ignored')`,
which asks "find the best move" and never asks him to name the threat; drill B leaves threats ungraded ("no reliable static
definition", docs/specs/2026-12-16-calculation.md). This module gives a threat a checked definition and trains the question
before his move.

**Evidence** (234 rapid games: the 219 seed games plus 15 backup-only games; 7,341 of the player's moves; 838
mistakes and blunders from the current `classifyGame`, 407 of them blunders). A *threat* is what the opponent would play if the owner
passed: Stockfish 19 (native, 200k nodes, median depth 17) on the null-move position (`nullMoveFen`), with the rules of the next
section. Scripts: `scratchpad/threats/` (`stage1.mjs`, `sf.py`, `count.mjs`, `pool.mjs`, `parry.mjs`, `ctl.mjs`, and for this
revision `v2.mjs`, `v2b.mjs`, `chk.mjs`, `sim.mjs`). The review reproduced the counts and found the same threat at 3M nodes in 5
of 6 positions.

- **Threats are everywhere.** A real threat stood on the board before 1 in 5 of his good moves (138 of a 677-position sample) and
  before 226 of his 805 mistakes (28%; the 33 played while in check are left out).
- **(a) Ignored, the app's count today:** `ignored` has 27 events (20 blunders). The engine test confirms 19 of them; the other 8
  had no threat before his move (his move took the guard away). They are listed in the tests.
- **(b) He lost to a threat that was already on the board: 36 events (28 blunders), 1,061 win-chance points**, 29.5 each against
  19.5 for an average mistake. Kinds: 19 `ignored`, 16 `tactic`, 1 `hung`. His last move before it was quiet in 26 and a capture in
  10. He spent a median of 22 s; 11 of 35 under 10 s. Example: 26...Rhc8 (a quiet rook move) threatened
  ...Rxc1 mate; 27.Rxb7 after 6 seconds. In another game 5.dxc3 threatened Bxf7+ and Qxd8; 5...c5 after 1 second.
  (The quality rules removed 8 of the first count's 44: material lost only 5 plies later, through a pin, or a threat that starts
  with castling.)
- **He met the threat the wrong way: 110 more events (64 blunders, 2,372 points).** The threat was there, his move stopped it (its
  line no longer works after his move), and he still lost 8 points or more: a worse way to meet it, or defending when he had a win
  of his own (23 of them are kind `missed`).
- **His own move created it:** 101 of his 278 counted blunders (36%; `counted`: blunder, not `deep`) lost material or got mated to
  something that was not threatened before his move. That is drill A's job, and it is this drill's control in the Measure. In 71
  of the 190 material-losing events (45 blunders) the refutation needed the opponent's last move (`prep`): drill A's measure gets it.
- **Quiet moves** came before 26 of the 36: the threat came with a move that captured nothing and gave no check.
- **(c) In-between moves are rare in his games:** 6 events (2 blunders) where his capture met an in-between move instead of the
  retake (of 96 mistakes that were captures), and 1 of 31 recaptures where an in-between move was better.
- **Blunders halved after the app started.** From Dec 12 on (26 games): 16 counted blunders, 0.62 a game against 1.19 over all 234;
  2 of the 16 were missed threats (12.5%) and 5 were created by his own move (31%). This is the Measure's baseline (it grows until
  the merge).

## What he learns, in order

1. **One question before every move: what does his last move want?** Put it as a move: if he could move again, what would he play?
2. **Not every move threatens.** Many captures he could make lose for him or are only an even trade; then play your own move.
3. **Deal with it the best way, not any way.** Move the piece, guard it, block the line, take the attacker, or hit back harder (a
   check or a bigger threat). Before you defend, check whether his last move was also a mistake.
4. **Quiet moves threaten too.** Most threats come with a move that captures nothing and gives no check.

In-between moves are not a format of their own (6 events): when his last move was a capture, the same question catches the
in-between threat, and the lesson `inbetween` and the `intermezzo` puzzles stay as they are.

## The threat (one definition, pure)

In `js/core.js` (it needs only core helpers, and `classifyGame` uses it):

- `threatOf(fen, lines, me, wb)`: `fen` is the position with the owner to move, `lines` the stored search of `nullMoveFen(fen)` (MultiPV
  3, white POV like `ev`), `wb` his win chance in `fen`. Null when `nullMoveFen` is null (he is in check) or `lines` is empty; else
  `{ nm, real, why, move, pv, loss, at, mate, cost, type, accepted }` with `loss, at` from `pvLoss(nm, top.pv, me, 6)`, `mate` = the
  top line mates him, `cost = wb - winFor(top, me)`, `type = tacticOf(nm, move, me).type`. **`real`** when all of these hold
  (`why` names the first that fails):
  1. it mates, or it wins 2 points or more, and passing costs the owner 10 points or more (`none`);
  2. the move is not castling (`castle`);
  3. without mate, the material falls by his second move: `at <= 3` (`late`; it removes the O-O pin-in-5 case, game `1bd14e60`
     ply 25);
  4. a quiet threat (`type === 'quiet'`, no mate) attacks the piece it wins: the first piece of the owner's taken in the line stands on a
     square the moved piece attacks after the move (`quiet-far`).
  Measured on 1,087 searched positions that failed: none 1,033, late 44, quiet-far 9, castle 1.
  `accepted`: the first moves of the lines within 5 win-chance points (for him) of the top that are real threats themselves, plus
  any of his legal moves in `nm` that take the same piece on the same square with `captureNet >= 2`.
- `quietOf(...)`: a **no-threat** position: the top line wins under 1 point, does not mate, passing costs under 5 points (the band
  between 5 and 10 is never asked).
- `classifyGame` (CLSV 5) adds to each event, when `g.thr` has its ply: `thr` = `'missed'` (a real threat and his move lost to it:
  the event lost material or got mated, and the stored reply after his move is the threat move, or takes on its target square, or
  its line played from `nm` wins 2+ or mates), `'parried'` (a real threat, not missed, and the threat line played from the position
  after his move wins nothing), `'none'` (no real threat), or no field (not searched). And `prep: true` on a material or mate event
  whose stored refutation needs the opponent's last move. `sev`, `ply`, `drop` and `kind` do not change (the `classify-swap` test
  still pins them). The review measured 24 ms a game in node, once.
- `spotKey(e)` (core.js, shared): `'ignored'` when `e.thr === 'missed'`, else `e.kind`. `weakSpots`, `villainStats`, `focusList` and
  the roast's `FIX_KEY` (which groups on top of it: miscount and trade, missed and punish) all count by it, so an event counts under
  exactly one key: the 16 `tactic` events that are missed threats count under `ignored` only.

## One owner for every moment

A moment is (game, ply) of one of his moves. One drill owns it:
1. a moment already in any deck (`bc-`, `p-`, `pun-`, `r-`, `thr-` items) stays with that drill;
2. else drill D when its `punishItem` serves it (the opponent blundered: punishing beats defending);
3. else **His threats** when `thr === 'missed'`;
4. else drill A when `blunderItem` gives an item; else Missed positions when `positionCandidates` takes it;
5. else His threats may use it (a threat or a no-threat item), and drill A's safe picker skips moments the `thr` deck holds.
`blunderPool`, `positionCandidates`, `refuteCandidates`, the `punish` pool and `thrPool` all ask one pure `ownerOf(g, e, deckHas)`
(js/threat.js). Measured on 274 threat positions (missed threats ranked first): 51 belong to another drill, 33 are missed
threats, 87 other events, 103 good moves.

**"Find his reply" leaves the daily plan** (as the learning review recommends): the `reply` row goes from the Games block; once
(`S.meta.refMig`), each `ref` deck item moves to the owner of its moment by rules 2 to 5 above (a `pun-`, `thr-`, `bc-` or `p-` item with the same
step, due, reps and lapses; a moment with no owner is dropped). The Train row stays, outside the daily plan. It offers only positions where there was still a game (over 25% before the move, under
75% after it, `stillAGame` in `js/truth.js`) and remembers each answer in a deck record of its own, kind `fhr` (`fhr-<gameId>-<ply>`), graded, stored and synced like
the records of Check his reply; not kind `ref` and not an `r-` id, so it does not give the moment to this drill in `ownerOf`. The line (`replyLine`): the missed
ones that are back (the next day), then new ones, then right ones, the longest ago first; one answered today is not asked again that day. A position is never retired.
The owner has 12 `ref` items today.

## Drill T, "His threats"

Deck kind `thr`, ids `thr-<gameId>-<ply>`; the item stores gameId and ply, and the position and lines are re-read from the game.
Routes `thrdrill` (due, then new), `thrdrill-new`, `thrdrill-due`, `thrdrill-fz` (his missed threats first).

- **Step 1, "What does he want?"** The position after the opponent's move, from the owner's side, his last move highlighted; the board holds
  `nm` (the same pieces, his turn) so the owner moves the opponent's pieces (`board.enable(him)`). Prompt: "His last move: {san}. If he
  could move again, what would he play? Play it for him, or tap No threat."
  - Right: the from-to is in `accepted`. A move outside it gets one live search after it (`budget('deep')`): right when the owner's win
    chance there is within 5 of the top threat's. A smaller real threat (it costs the owner 10 or more, but more than 5 less than the top)
    gets the half-right sentence: the item counts as wrong for the ladder, the rating moves with `mult` 0.5. It must really threaten
    something (`smallerThreat`: against the owner's best answer it mates, or wins material within its first two moves); the win chance alone
    is no proof, since with a free move almost any quiet move gains 10 points.
  - A no-threat item: right is **No threat**; a played move is wrong and the answer shows why the temptation is no threat.
  - "No threat" on a threat item costs K x 1.5 (as "safe on a blunder" in drill A).
- **Step 2, "Your move"** on threat items whose best line keeps the material (`pvLoss` of the best line under 2, no mate against,
  `wb >= 25`), but **not** on a moment of kind `missed` or with `oppJustBlundered` (there his best move is his own win; step 1 only).
  Measured: 167 of the 223 threat items his drill owns. The real position, the threat as a red arrow. Prompt: "Your move: deal with
  the threat." It never says "stop it" before he answers; the coach says how the right move deals with it.
  - **Graded on a deep search**, never the quick first pass (6,753 of his 6,941 seed positions have only 100k nodes): `g.thr.p[ply].r`,
    the real position at MultiPV 3 (1M nodes offline for the seed games, `budget('deep')` in the app). When step 1 starts, the app
    also starts `engine.search(fen, { nodes: budget('deep'), multipv: 5 })` (as `vRefute` starts its search at once). Right: within 5
    of the best of the two. A move in neither gets one search after it at the same budget. A move that deals with the threat but is
    more than 5 worse is wrong, with the half-right sentence.
  - Whether a move **deals with** the threat (`threatCarried`) is read off the position after the move and the line that starts with
    it, never off the old threat line replayed: the threat move still mates or wins 2 or more by exchange (after what the move took and
    what the owner can take elsewhere in return), or his best reply mates, or it wins the threatened piece. An even trade is not a loss.
- **The item is right** only when step 1 and step 2 (if any) are right first time. Wrong: it comes back at the end of the session as
  a replay (no rating, no XP) and tomorrow (ladder step -1).
- **Retiring.** An item from a good move of his ("seen": he dealt with the threat in the game) and a no-threat item retire when they
  reach ladder step 3 (three rights in a row, the last after 7 days). Items from his mistakes keep the whole ladder.
- **Tiers and rating.** Tier 1: a capture threat right after the opponent captured (1,250). Tier 2: a fork, double attack, discovered
  attack, check that wins material, or a threat that was there before his last move (1,450). Tier 3: his last move was quiet and
  made the threat, or a mate threat (1,650). Minus 3 per point of `cost` over 20 (capped at 60). No-threat items 1,450. Drill rating
  `S.meta.thrDrill` `{ rating: 1200, games, right }`, `drillRate` from js/bc.js, moved only on the first sight of an item. New items
  are picked within 200 of it; when fewer than the session needs are there, the nearest items by rating fill it (a strong solver's
  rating is above the top tier).
- **Session:** up to 10 items, due first (see the day), the new ones 7 threats to 3 no-threat (what exists, no padding). In `fz` mode
  his missed items first.
- **XP:** +6 for step 1 right, +4 for step 2 right (`addXP(n, 'his threat')`); replays give none.

## Where the items come from

1. **His games** (both profiles: the second profile gets his own). A threat item is a moment of his, ply 8 or later (as drill A's safe items), not
   in check, `wb` 10 to 95, with a real threat, that His threats owns. **Dropped:** a moment where the opponent's last move was a
   capture on a square and the best move (deep line) takes back on that square: the answer is only the recapture (21 of 295 threat
   positions). A no-threat item is a good move of his with no threat and a temptation: a legal capture of the opponent in
   `nm` with `captureNet <= 0`; with `< 0` the coach says the swap loses for him, with `= 0` that it is only an even trade (in the
   sample: 91 and 9).
2. **Which positions are searched** (`threatPlies(g, events)` in js/threat.js, the same list every time): every event ply that is not
   in check; up to 6 other moments per game where in `nm` the opponent has a capture with `captureNet >= 2` or a check (that test
   marks 63% of positions and catches 96% of the real threats); up to 3 where his captures all net 0 or less (no-threat
   candidates); chosen by a hash of `gameId:ply`. For each searched moment with a real threat and step 2, the real position is
   searched too (`r`). Expected: about 2 threat items and 1.2 no-threat items a game.
3. **The search, two ways:**
   - **Seed games** (the owner 219, the second profile 237): `tools/threat_verify.py` (venv `~/chess-trainer-tools/.venv`, Stockfish 19 native, MultiPV 3,
     **1M nodes**, Threads 1, sharded, resumable) searches the moments from `tools/threat_plies.mjs` into a cache outside the repo
     (`~/chess-trainer-tools/thr-cache.json`); `tools/reclassify_seeds.mjs --thr <cache>` writes **`g.thr` into
     `data/games-seed.json` and `data/games-seed-bi-p.json`** (about 0.45 MB each, the review measured) and reclassifies them
     (clsv 5). No separate threats file.
   - **Other games:** `g.thr = { v: 1, p: { [ply]: { nm: lines, r: lines } } }` is filled by the app's background searches
     (`engine.search(..., { multipv: 3, bg: true })`; `budget('recheck')` for `nm`, `budget('deep')` for `r`): for a new game right
     after `deepCheck`, and by an **idle catch-up pass** (`thrCatchUp`, in idle slices after the first screen, like `relabelLater`)
     over the last 40 stored games that lack any of their `threatPlies` (his 15 backup-only games and the second profile's never run `deepCheck`
     again). After a game's searches it is classified again and stored.
   - **`thr` is never dropped.** It depends only on the positions. `loadSeed` copies the seed's `thr` into a stored copy that lacks
     it (as it does `ev` and `deep`), then reclassifies and stores; every write goes through `gameDoc(g)`, which spreads the game;
     a path that replaces `ev` keeps `thr`. Tests 2 and 8 check it.
4. **Puzzles: not in this build** (see Non-goals). His own pool grows by about 190 items a week.

## The coach (every answer, English and Hebrew)

Strings in new `js/thrtext.js` (finite sentences with `allSamples()`, like js/bctext.js), Hebrew in new `js/i18n-he-thr.js` (`HE_THR`,
wired in `js/i18n-he.js`, keys through `mask()`: moves, numbers, squares and piece names masked). `{amount}` is one of the five
fixed phrases of `amountWords` (js/bc.js: a pawn, two pawns, a piece, a rook's worth, a queen's worth); each sentence with an amount
has its own Hebrew key for each of the five, and `allSamples()` lists all of them. The step-by-step line is `narrate(nm, pv, me)`
(its Hebrew exists). Every sentence states a computed fact.

| When | English | Hebrew |
|---|---|---|
| Drill name, sub | His threats · What does his last move want? | האיומים שלו · מה המסע האחרון שלו רוצה? |
| Step 1 | His last move: {san}. If he could move again, what would he play? Play it for him, or tap No threat. | המסע האחרון שלו: {san}. אם היה יכול לשחק שוב, מה היה משחק? שחק את זה בשבילו, או לחץ "אין איום". |
| Button | No threat | אין איום |
| Right | Yes. He threatens {san}. | נכון. הוא מאיים ב־{san}. |
| Right, other move | Yes, that works too. His strongest threat is {san}. | נכון, גם זה עובד. האיום החזק ביותר שלו הוא {san}. |
| Half right | That is a threat too, but a smaller one. His strongest is {san}. | גם זה איום, אבל קטן יותר. האיום החזק ביותר שלו הוא {san}. |
| Wrong | No. He threatens {san}. | לא. הוא מאיים ב־{san}. |
| No threat on a threat | There was a threat: {san}. | היה איום: {san}. |
| No-threat item, right | Right: no real threat. | נכון: אין איום אמיתי. |
| No-threat item, wrong | There was no real threat. | לא היה איום אמיתי. |
| Temptation, loses | {tempt} looks like a threat, but the swap loses for him. | {tempt} נראה כמו איום, אבל ההחלפה מפסידה לו. |
| Temptation, even | {tempt} is only an even trade: he gets back what he gives. | {tempt} הוא רק החלפה שווה: הוא מקבל בחזרה את מה שהוא נותן. |
| Type: capture | {san} takes your {piece} on {sq}. | {san} אוכל לך את ה{piece} ב-{sq}. |
| Type: fork / double attack | {san} hits two pieces: your {p1} on {s1} and your {p2} on {s2}. | {san} תוקף שני כלים: את ה{p1} שלך ב-{s1} ואת ה{p2} שלך ב-{s2}. |
| Type: check that wins | {san} gives check, and then he wins {amount}. | {san} נותן שח, ואחר כך הוא זוכה ב{amount}. |
| Type: mate | He threatens mate: {line}. | הוא מאיים במט: {line}. |
| Type: quiet | {san} is a quiet move, and then he wins {amount}. | {san} הוא מסע שקט, ואחר כך הוא זוכה ב{amount}. |
| Last move: the moved piece | His last move brought his {piece} to {sq}. From there it hits your {target} on {tsq}. | המסע האחרון שלו הביא את ה{piece} שלו ל-{sq}. משם הוא תוקף את ה{target} שלך ב-{tsq}. |
| Last move: a line opened | His last move opened a line for his {piece} on {sq}. | המסע האחרון שלו פתח קו ל{piece} שלו ב-{sq}. |
| Last move: a guard taken | His last move took a piece that guarded your {piece} on {sq}. | המסע האחרון שלו אכל כלי ששמר על ה{piece} שלך ב-{sq}. |
| Old threat | The threat was there before his last move too. | האיום היה שם גם לפני המסע האחרון שלו. |
| Step 2 | Your move: deal with the threat. | המסע שלך: טפל באיום. |
| Right, a defence | Yes. {san} stops it. | נכון. {san} עוצר את זה. |
| Right, hit back | Yes. {san} hits back harder: he must answer it first. | נכון. {san} משיב מכה חזקה יותר: הוא חייב לענות על זה קודם. |
| Way: move it | {san} moves your {piece} out of the attack. | {san} מוציא את ה{piece} שלך מההתקפה. |
| Way: guard it | {san} guards your {piece} on {sq}. | {san} מגן על ה{piece} שלך ב-{sq}. |
| Way: block | {san} blocks the line. | {san} חוסם את הקו. |
| Way: take the attacker | {san} takes the piece that attacks. | {san} אוכל את הכלי שתוקף. |
| Not dealt with | {san} does not deal with it: he plays {t}. | {san} לא מטפל בזה: הוא משחק {t}. |
| Half right | {san} deals with it, but {best} is better. | {san} מטפל בזה, אבל {best} טוב יותר. |
| Half right or wrong: then the first reason, and behind "Show me" all of them, his line, why {best} was better and its line, and last: | With {best} your winning chances are {a}%, with your move {b}%. | עם {best} סיכויי הניצחון שלך הם {a}%, עם המסע שלך {b}%. |
| His game, missed | In the game you played {san}, and he answered {t}. | במשחק שיחקת {san}, והוא ענה {t}. |
| His game, seen | In the game you dealt with it: {san}. | במשחק טיפלת בזה: {san}. |
| End of session | Before every move: what does his last move want? | לפני כל מסע: מה המסע האחרון שלו רוצה? |

`parryKind(fen, threat, move)` (pure, js/threat.js) picks the right sentence: it gives check or its own line wins 2+ (hit back:
then "stops it" is never said); the moved piece is the threat's target and cannot be taken for 2 or more where it lands (move it);
the target gains a defender (guard it); the move
lands between the threat piece and its target (block); it lands on the threat's from-square (take the attacker); else "stops it".
`lastMoveRole(fenBefore, lastUci, threat)` picks the last-move sentence: the moved piece makes the threat, or a line piece whose line
passes the moved piece's from-square, or the last move took a defender of the target; else the old-threat sentence when the threat
line also works from the position before his last move. "In the game you dealt with it" is said of a `seen` item only when
`threatCarried` finds nothing for the game move (else "In the game you played").

## In the day

- **Block Calculation:** `KIND_BLOCK.thr = 'calc'`, **`START_PACE.thr = 70`**, `IDLE.thr = 120`. Queue in `vToday`: `thrlesson`
  (n = 1 until `l-threats` exists), `thr` (due) and `thrnew` **after `bcnew`** (drill A's new items come first: it owns the larger
  share, 101 created against 28 missed). **At most 10 items a day:** the due ones first (oldest first), then new ones only in the
  room left, at most 4 (daily flags `daily().thr`, `daily().thrNew`; pool size cached in `S.meta.thrPoolN`). Rows: "Lesson: His
  threats", "His threats: {n} due", "His threats: {n} new". `bcPlanned` counts the three ids; `startAct` maps `thr` to
  `go('thrdrill-due')` and `thrnew` to `go('thrdrill-new')`; `pruneDeck` adds `thr`.
- **Simulated load** (`scratchpad/threats/sim.mjs`: the srs ladder, 3 of 10 new items no-threat, 24% of threat items from his
  mistakes, a wrong item shown again at the end, 70 s an item; 7-day averages):

  | Right first time | Day | Due | New | Waiting | Minutes |
  |---|---|---|---|---|---|
  | 85% | 30 | 8.1 | 1.6 | 0.1 | 13 |
  | 85% | 60 | 7.0 | 2.1 | 0.1 | 11 |
  | 85% | 90 | 8.7 | 1.6 | 0.3 | 14 |
  | 70% | 30 | 10.7 | 1.0 | 1.7 | 15 |
  | 70% | 60 | 8.6 | 2.1 | 1.1 | 13 |
  | 70% | 90 | 8.4 | 1.7 | 0.4 | 15 |

  With a fixed 3 or 4 new every day instead, the same cap leaves due items waiting: 15, 47 and 83 at day 30, 60 and 90 (85%), 41,
  94 and 154 (70%). Hence the rule "new only in the room left": 3 or 4 new on most days of the first two weeks, 1.6 to 2.1 a day
  on average after.
- **Train hub:** in Calculation, the lesson row and "His threats" (sub "What does his last move want?", right: due count or the
  drill rating) after "Is it safe?".
- **Lesson "His threats"** (`{ id: 'threats', build: true, calc: true, practice: 'thrdrill' }`, `thrCourse(L)` like `bcCourse`): the
  idea; three examples from his missed items with the largest `cost` (one per game; a `find` step with `me: him, flip: true` asking
  his threat, then a `show` step with the threat line and what he played); one pick on the ways to deal with a threat; one pick on
  "he just played a quiet move: what do you ask?"; a summary. The lessons `inbetween`, `quiet`, `defend` and the course
  `cprophylaxis` stay as they are.
- **Weak spot** (key `ignored`): blunders in the last 40 games with `spotKey(e) === 'ignored'`; title "You miss his threats", why
  "{n} times in your last {N} games a threat was on the board and your move did not stop it." (not "his last move made it": 6 of
  the first 44 were older); task "His threats: the ones you missed", target 5, start `go('thrdrill-fz')`;
  `MUST_AT.ignored = ['calc', 'thr', 1]`; `avail.ignored` = missed items not answered right yet. The `tactic` spot counts only
  `spotKey(e) === 'tactic'`. `villainStats` counts `counted(e) && spotKey(e) === k`, so the Me page and the weak spots agree.
  `VILLAINS.ignored` reads "doesn't see the threat on the board".
- **Weekly roast:** `FIX_KEY` builds on `spotKey`; the three `fix.ignored` lines name the drill ("His threats: ten minutes a day"),
  Hebrew in `js/i18n-he-roast.js`.
- **Transfer.** The game review (`explain`): an event with `thr === 'missed'` opens with "A threat was on the board: {t}. Your move
  did not stop it." and ends with "His threats finds it: ask what his last move wants." and a Practise button; an event with `prep`
  and not missed adds "His last move, {last}, set this up: before it, {reply} did not work." Drill A's answer (`bcAsk`) adds the same
  `prep` sentence. The warm-up stays as it is.

## Data and pure modules

- `js/core.js`: `threatOf` (with the four rules), `quietOf`, `spotKey`, the `thr` and `prep` event fields, `CLSV = 5`.
- `js/threat.js` (new, pure: chess.js, core.js, see.js, forcing.js, bc.js, conv.js): `threatPlies`, `ownerOf`, `thrItem(g, ply, e)`
  (threat, none or null, with the recapture filter), `thrPool(games, eventsOf, deckHas)`, `thrItemAt`, `thrFacts(g, it)` (every
  placeholder of the coach), `parryKind`, `lastMoveRole`, `thrRating`, `thrId`, `thrPick(pool, rating, n)` (within 200, then the
  nearest).
- `js/thrtext.js`, `js/i18n-he-thr.js`; `tools/threat_plies.mjs`, `tools/threat_verify.py`, `tools/reclassify_seeds.mjs --thr`,
  `tools/make_threat_fixture.py`, `tools/threat_measure.mjs`; `tests/fixtures/threats.json`.
- `js/app.js`: `vThrDrill(mode)`, `thrRun`, `thrAsk` (step 1), `thrStop` (step 2), `thrCourse`, the search after `deepCheck`,
  `thrCatchUp`, `loadSeed` copying `thr`, `refMig`, the rows, the weak spot, `villainStats`. `sw.js`: the new files in SHELL, bump
  `V`. `e2e/run.mjs` gets `threats`.

## Acceptance tests

Unit (`npm test`). Expected values are written by hand in the tests, never computed by the code or the fixture tool under test
(`tools/make_threat_fixture.py` only stores the engine lines of each position).
1. `threatOf` on hand-checked positions (lines in `tests/fixtures/threats.json`, Stockfish 19 depth 20, null move by python-chess):
   The-Sample game `79fd2d56...` ply 52: real, move `c8c1` (Rxc1#), type `back-rank mate`; sampler0905 game `c1727cba...` ply 9:
   real, move `c4f7` (Bxf7+), type `check that wins material`, `at` 3; game `1bd14e60...` ply 25: not real, `why` `castle` (the top
   move is O-O); plus 12 constructed positions with their answers typed in the test (4 capture threats, 2 forks, 2 mate threats, 1
   quiet threat that attacks its target, 1 quiet one that does not (`quiet-far`), 2 in check (null)), and 3 no-threat positions:
   two with a capture at `captureNet < 0`, one at exactly 0 (the even-trade sentence).
2. `classifyGame` (CLSV 5): the two real threats above give `thr: 'missed'`; the 8 `ignored` events with no threat give `'none'`:
   `9d0d4e09` ply 71, `612d3aef` ply 12, `13b118d7` ply 19, `4509e211` ply 55, `c8d52439` ply 35, `313a638e` plies 41 and 57,
   `phr8le7` ply 42 (`phr8le7` is a backup game: that one runs with `CT_BACKUP`); seed (and backup): `sev`, `ply`, `drop`, `kind`
   equal the CLSV 4 output for every event; both seed files carry `clsv: 5` and `thr`. `gameDoc` of a game with `thr` keeps it.
3. `spotKey`: a `tactic` event with `thr: 'missed'` counts in `ignored` only, in `weakSpots`, `villainStats` and `FIX_KEY` alike.
4. `js/threat.js` on a fixture game: `threatPlies` takes every event ply not in check, at most 6 threat candidates and 3 no-threat
   candidates, the same list twice; `ownerOf` follows the five rules on one fixture moment each; the recapture item is dropped;
   no step 2 on a `missed` kind or `oppJustBlundered` moment; `thrPick` with rating 2300 returns the nearest items, not none.
5. Real data, `data/games-seed.json` with its `thr`: missed threats **25 to 50** (35 at 200k nodes), threat items **330 to 600**
   (about 460 expected), no-threat items **150 to 400** (about 260); every answer legal in its position. Numbers outside go to the
   lead, not into the bounds.
6. Load: `plan` with 30 due `thr` items gives 10 and no new item; with 4 due, 4 due and 4 new; `S.meta.refMig` moves a `ref` item
   to `bc-` with its step and due.
7. `tests/thr-he.test.mjs`: every sentence of `allSamples()` (each amount) has Hebrew through `mask()`; "מאיים ב־" in the threat
   sentences; `sw.js` SHELL covers the new imports.
E2E (`e2e/threats.mjs`, the private backup):
8. Open a seed game (deepCheck runs and stores it), reload: the game still has `thr` and its events their `thr` fields; a backup
   game without `thr` gets it from the catch-up pass (engine stubbed with fixture lines).
9. The lesson end to end. The drill: step 1 right, wrong, half right (a smaller threat), No threat right and wrong; step 2 graded on
   the deep lines: a move only the quick first pass accepted is wrong, a move only the deep line accepts is right, an unlisted good
   move is right after its search; the step 2 prompt never contains "stop"; a wrong item comes back at the end of the session.
10. The day: with 12 due the session holds 10 and Today shows no new row; Today no longer shows "Find his reply"; the weak spot starts
    `fz` with missed items first; the roast fix card for `ignored` opens the drill; a game review of a missed event shows the new
    line and button.
11. Phone 390 px and computer, English and Hebrew: no console errors, no horizontal scroll, no English in the Hebrew sweep. Shots
    `thr-ask`, `thr-right`, `thr-stop`, `thr-none`, `thr-lesson` (each `-phone`, `-computer`, `-he` phone), judged by the lead.

## Measure

- **Main:** missed threats as a share of counted blunders (`thr === 'missed'` blunders over `counted` blunders), his rapid games, the
  4 weeks after the merge against the **baseline from Dec 12 to the merge** (`S.meta.thrStart` holds the merge date). Today that
  baseline is 26 games and 16 counted blunders, 2 of them missed (12.5%); over all 234 games it is 28 of 278 (10.1%).
- **Control:** the share created by his own move (lost material or mated, no threat before it): 5 of 16 from Dec 12 (31%), 101 of
  278 overall (36%). The drill does not train it; drill A does.
- **Verdict:** the drill works when the missed share falls by 40% or more of its baseline **and** by at least 20 points of percent
  more than the control's relative change (missed 12% to 7% while created goes 31% to 29% passes; both halving does not: the
  general fall explains it). With about 140 counted blunders in 4 weeks the counts are small: a result in between waits 4 more weeks.
- **Kill line:** after 8 weeks, if the missed share has not fallen more than the control, stop new items (reviews go on) and change
  the format (a timed "threat or not" round, the warm-up) instead of adding volume.
- **The habit:** `S.meta.thrLog` per day `{ items, step1First, step2First, medianSecs }`; by week 4 step 1 right first time 80% or
  more and a median answer of 15 s or less.
- `prep` blunders are drill A's: its measure in docs/specs/2026-12-16-calculation.md gets "prep blunders as a share of counted
  blunders" (the builder adds that line there).
- `tools/threat_measure.mjs` (with `CT_BACKUP`) prints the shares by week from the same code the app runs; run at weeks 4 and 8.

## Non-goals

- In-between moves as their own format (6 events in 234 games); positional threats and plans (the course "Stop his plan first"
  covers them); his own threats against the opponent (Punish his mistake, puzzles).
- Puzzle items. Step B, only if a tier's pool falls under 50 items or for a player with under 30 analysed games: Lichess
  `defensiveMove` puzzles (869 at 1300 to 1900 in data/puzzles.json) as step 1 plus step 2, checked by `tools/threat_verify.py
  --puzzles`; `quietMove` (723) seen from the loser's side for tier 3.
- A timed mode, a warm-up change, a Me page card: only if the Measure says so.
- No change to the kinds of `classifyGame`.

## Decisions the lead should check

1. **New items only in the room left** (at most 4) rather than a fixed 3 or 4 a day: with a fixed 3 the 10-item cap leaves 83 to 154
   due items waiting by day 90 (simulation above). The average is 1.6 to 2.1 new a day after the first weeks.
2. **Drill D before His threats** in the owner rule: a missed threat whose opponent move was also a blunder goes to "Punish his
   mistake", because punishing was the better answer. The other order gives His threats a few more of its best items.
3. **The baseline is small** (26 games, 16 counted blunders from Dec 12). It grows until the merge; the verdict compares shares,
   not counts per game, and waits 4 more weeks when the result is in between.

## Changes after the review

1. Load: `thr` and `thrnew` after `bcnew`; at most 10 a day (6 of them when the daily plan starts the drill, `THR_PLAN`), new only in the room left (at most 4); seen and no-threat items retire
   at step 3; `START_PACE.thr` 70; the simulated load at days 30, 60, 90 at 85% and 70% is in the spec.
2. Seeds: `g.thr` embedded in both seed files by `tools/reclassify_seeds.mjs --thr`; `data/threats.json` and `mergeThreats` dropped;
   `thrCatchUp` over the last 40 stored games; `loadSeed` copies `thr`; no write drops it (tests 2 and 8).
3. Measure: missed share of counted blunders, baseline from Dec 12, the created share as control, verdict and kill line relative to
   the control; `prep` moved to drill A's measure.
4. One owner per moment (`ownerOf`, five rules); "Find his reply" leaves the plan and its items move to their owners (`refMig`);
   no step 2 on `missed`-kind or `oppJustBlundered` moments.
5. Step 2 prompt "Your move: deal with the threat." ("המסע שלך: טפל באיום."); "stops it" only when `parryKind` is not hit back.
6. Step 2 graded on a deep search of the real position (1M nodes offline, `budget('deep')` in the app, plus a MultiPV 5 search
   started with step 1, and the same budget for an unlisted move).
7. Item quality: four threat rules (no castling, material by his second move, a quiet threat must attack its target, the cost rule)
   and the recapture filter; a smaller real threat is half right. The missed count is now 36 (28 blunders).
8. `spotKey` shared by `weakSpots`, `villainStats`, `focusList` and the roast; the why says "a threat was on the board".
9. No-threat temptations: `< 0` says the swap loses, `= 0` says even trade; `thrPick` falls back to the nearest items; Hebrew
   "מאיים ב־"; `{amount}` is the fixed set of five, each with its own Hebrew key.
10. Tests: hand-written expected threats (The-Sample, sampler0905, the O-O case), the 8 no-threat `ignored` events, two-sided bounds
    on real data, unit tests of the cap and the migration, E2E tests of the cap, the deep step 2 grading and `thr` surviving a reload.
