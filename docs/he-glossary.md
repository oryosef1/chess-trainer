# Hebrew glossary (chess-trainer)

One word per idea, the way Israeli club players say it. `tests/he-glossary.mjs` holds the banned words; `tests/he-glossary.test.mjs` fails if one comes back.

| English | Hebrew | Not |
|---|---|---|
| move | מסע | מהלך |
| line, variation | וריאנט | קו (a line on the board is קו only for geometry) |
| capture, takes | לקיחה, לוקח | אכילה, אוכל, תופס |
| check, mate, stalemate, draw | שח, מט, פט, תיקו | |
| castle | הצרחה, להצריח | |
| pin | ריתוק, מרתק | פין, הצמדה, נעיצה |
| fork, skewer, double check | מזלג, שיפוד, שח כפול | |
| discovered attack | התקפה נגלית | מגולה |
| deflection, decoy, zwischenzug | הסטה, פיתוי, מסע ביניים | |
| file, rank, diagonal | טור, שורה, אלכסון | עמודה |
| Exchange variation | חילופים ("החילופים", "וריאנט החילופים") | החלפה (that is one trade), אקסצ'יינג' |
| pieces | מלך, מלכה (feminine), צריח, רץ, פרש, רגלי (plural רגלים) | |
| blunder, mistake, inaccuracy | טעות גסה, טעות, אי־דיוק | טעות חמורה |
| advantage, counterplay, convert | יתרון, משחק נגדי, לממש יתרון | להמיר, נגד־משחק |
| position states | מנצחת, עדיפה בבירור, עדיפה מעט, שקולה, נחותה מעט, נחותה בבירור, מפסידה | |
| rapid, blitz, bullet | ראפיד, בליץ, בולט | רפיד, מהיר |
| XP | נק׳ ניסיון | נק״ס |
| tap | לחץ | הקש |

## Rules the code keeps

- **The player is addressed in the masculine** ("אתה", "שחק", "תבדוק"). Buttons, tiles and their titles use the command form (בחר, שחק, הזז, לחץ), coaching and instruction sentences the spoken future (תבחר, תשחק, תזיז, תלחץ): never both in one sentence. A sentence is one whose English key ends in . ! ? or runs on after one, has nine words or more, or is a line of an opening tree; a button is a literal `<button>`, a word of `DICT` in js/i18n.js, or a label listed in `BUTTON_KEYS` (tests/he-glossary.test.mjs). A button name inside a sentence stays as the button is written ("לחץ על בדוק" becomes "תלחץ על בדוק"). `tests/he-glossary.mjs` holds the exact list of command forms and their future (`IMPERATIVE_TO_FUTURE`).
- **A move is one left-to-right unit.** `js/i18n.js` isolates every move or run of moves (`15.Qf3`, `3...Bc5 4.O-O`, `Qd5?`) with U+2066 ... U+2069; the "?" and "!" belong to the move. Commas, colons and brackets stay outside.
- **Player names and usernames are never translated** (`data-notr`) and sit in a `<bdi>` (`nm()` in js/app.js), or the names inside a sentence are placeholders that the translator puts back as written.
- **One is written after its noun** ("טעות גסה אחת", "מסע חדש אחד", "משחק ראפיד אחד"), never as a digit before the noun ("1 טעויות"). The English singular exists only for 1, so its Hebrew has no number placeholder.
- **The queen is feminine.** The translator (`queenFix` in js/i18n.js) gives the predicate after "ה⟦n⟧" its feminine form when the piece is the queen ("המלכה מותקפת").
- **Whose piece comes before its square:** "הצריח שלך ב־e4", "המלכה שלו ב־d8" (never "ה... ב־e4 שלך", which reads as "your e4").
- Pieces after a number or in a plural construction are written out ("שרשרת רגלים", "זוג הרצים"), never `ה⟦0⟧ים`.
