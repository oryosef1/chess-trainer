# Coach voices

Or's pick (2026-12-19): "pick your coach: savage roaster, calm GM, Israeli-slang friend (in Hebrew)". He is 18, plays about 1500, uses the app in English and Hebrew; his brother Bini uses it in Hebrew.

## The rule

The coach's facts never change. Labels, evals, best moves and every "why" sentence come from the existing generators (`js/explain.js`, `js/reviewtext.js`,
`js/retry.js`, `js/roast.js`/`js/roasttext.js`, the Today lines) and are not touched. A voice is a tone layer around them: an opener, praise and blame
phrasing, a sign-off, and the words of a verdict (right / not this one / could not check). A voice line never states a chess fact beyond its slot's meaning
("a blunder", "he blundered", "right", "wrong"): no "you hung the queen", no square names, no numbers. That is why the example "Qf3?? You gave him a free queen"
is written "Qf3?? That one is going on the wall": the sentence about the queen would be false whenever the queen was not lost.

## The voices (Settings, Coach; PREF.voice, default `classic`)

| id | name (en / he) | tone |
|---|---|---|
| classic | Classic / קלאסי | today's voice: no tone layer, the app exactly as it was |
| savage | Savage / שורף | roasts the move, never the person; funny, no swearing |
| gm | Calm GM / גרוסמייסטר רגוע | short, quiet, professional |
| friend | Friend / חבר | English: a casual friend. Hebrew: natural Israeli teenage chat ("אחי, מה זה?", "וואלה יפה", "יאללה, תחשוב שוב"), clean, not cringe |

Settings shows the four with a preview line each, in the language of the app. The pick is saved in `prefs1` (`PREF.voice`; `js/looks.js` `PREF_DEF` and
`migratePrefs`: a save without it, or with an id that does not exist, gets `classic`).

## Where it speaks (`js/voice.js`, pure; Hebrew written there, not through the dictionary, because the Hebrew of a voice is not a translation of its English)

- Review coach box and the analysis board's move feedback: an opener line under the label heading (a different set for his own moves and for his opponent's), and a
  sign-off after the explanation of his own mistake, miss or blunder. The heading ("Nf3 is a blunder") and every sentence of the explanation stay.
- Retry (and Fix my mistakes): the verdict line (right, not this one, could not check). The "why", "Also good" and "Best was" sentences stay.
- Review summary: a line under Won / Lost / Drew, a line under "Key moments".
- Weekly roast: an intro line on the cover card and a closing line on the fix card. The roast's own sentences stay (they are already the savage voice and checked).
- Drill feedback with tone: "Yes, that's the move" / "Got it on the second try" / "Not quite. One more try." on the drills that say them.
- Not changed: Today's lines and the lessons' explanations (they are facts or instructions, with no tone slot).

A line is picked by a seed (game, ply, try), so a redraw never changes it. Moves in a line are `{m}` = the move with its mark (`Nf3??`); in Hebrew it is
one left-to-right unit (U+2066 .. U+2069).

## Tests

- `tests/voice.test.mjs`: every label x voice has a line in both languages (Classic: none, by design); placeholders are the same in both languages; no `{m}`
  followed by `?`/`!`; no banned Hebrew word (`tests/he-glossary.mjs`); no swearing; `explain()` and `reviewtext` output is identical with and without a voice;
  PREF migration.
- `e2e/coachvoice.mjs` (in run.mjs): each voice shows its opener at a blunder; Retry wrong shows the voice; the Settings picker works in English and Hebrew;
  shots `coachvoice-<voice>-phone-{en,he}`.
