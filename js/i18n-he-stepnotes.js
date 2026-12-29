// Hebrew for the notes under a line stepped through (js/stepnotes.js): what each move does, and the closing words. Keys are the English with
// moves, squares, numbers and piece names as ⟦n⟧, as js/i18n.js looks them up. The reader is addressed in the masculine; a promotion is told
// as the pawn turning into the piece, so no word has to agree with a piece that may be the queen. tests/stepnotes.test.mjs checks every line.
import { WIN_WORDS } from './i18n-he-facts.js';

const E = {};
const ph = i => `⟦${i}⟧`;
const add = (en, he) => { E[en] = he; };

// [he or you, the verb ending he drops, whose piece; the same in Hebrew: who, whose]
for (const [S, s, whose, hs, hwhose] of [['He', 's', 'your', 'הוא', 'שלך'], ['You', '', 'his', 'אתה', 'שלו']]) {
  const the = i => `ה${ph(i)} ${hwhose}`, own = S === 'He' ? ['his', 'שלו'] : ['your', 'שלך'];
  add(`${S} take${s} ${whose} ${ph(0)} and get${s} a ${ph(1)}.`, `${hs} לוקח את ${the(0)}, והרגלי הופך ל${ph(1)}.`);
  for (const [base, hbase, n] of [[`${S} take${s} back`, `${hs} לוקח בחזרה`, 0], [`${S} take${s} ${whose} ${ph(0)}`, `${hs} לוקח את ${the(0)}`, 1]]) {
    add(`${base}.`, `${hbase}.`);
    add(`${base} with check.`, `${hbase} עם שח.`);
    add(`${base} and attack${s} ${whose} ${ph(n)}.`, `${hbase} ותוקף את ${the(n)}.`);
  }
  add(`${S} get${s} a new ${ph(0)}.`, `הרגלי של${S === 'He' ? 'ו' : 'ך'} הופך ל${ph(0)}.`);
  add(`${S} get${s} a new ${ph(0)}, with check.`, `הרגלי של${S === 'He' ? 'ו' : 'ך'} הופך ל${ph(0)}, עם שח.`);
  add(`${S} check${s} and attack${s} ${whose} ${ph(0)}.`, `${hs} נותן שח ותוקף את ${the(0)}.`);
  add(`${S} give${s} check.`, `${hs} נותן שח.`);
  add(`${S} fork${s} ${whose} ${ph(0)} and ${ph(1)}.`, `${hs} עושה מזלג על ה${ph(0)} וה${ph(1)} ${hwhose}.`);
  for (const [en, he] of [['queens', 'המלכות'], ['rooks', 'הצריחים'], ['bishops', 'הרצים'], ['knights', 'הפרשים']])
    add(`${S} fork${s} ${whose} two ${en}.`, `${hs} עושה מזלג על שני ${he} ${hwhose}.`);
  add(`${S} attack${s} ${whose} ${ph(0)} on ${ph(1)}.`, `${hs} תוקף את ${the(0)} ב־${ph(1)}.`);
  add(`${S} uncover${s} an attack on ${whose} ${ph(0)}.`, `${hs} פותח התקפה נגלית על ${the(0)}.`);
  add(`${S} move${s} ${own[0]} ${ph(0)} out of danger.`, `${hs} מוציא את ה${ph(0)} ${own[1]} מסכנה.`);
}

// the closing words
add('You are checkmated.', 'קיבלת מט.');
add('He is checkmated.', 'הוא קיבל מט.');
add('You have a forced mate.', 'יש לך מט כפוי.');
add('He has a forced mate.', 'יש לו מט כפוי.');
add('End of the line.', 'סוף הווריאנט.');
for (const w of [...WIN_WORDS, () => ['a piece', 'כלי'], () => ["a queen's worth of material", 'חומר בשווי מלכה'], () => ["a rook's worth of material", 'חומר בשווי צריח']]) {
  const [en, he] = w(0);
  add(`You have lost ${en}.`, `הפסדת ${he}.`);
  if (!/ for |exchange|worth/.test(en)) add(`You are ${en} down.`, `יש לך ${he} פחות.`); // (the forms closeLine says it in)
}
for (const [en, he] of [['winning', 'בעמדה מנצחת'], ['clearly better', 'בעמדה עדיפה בבירור'], ['a bit better', 'בעמדה עדיפה מעט'], ['about equal', 'בעמדה שקולה בערך'],
  ['a bit worse', 'בעמדה נחותה מעט'], ['clearly worse', 'בעמדה נחותה בבירור'], ['losing', 'בעמדה מפסידה']]) add(`You are ${en} here.`, `כאן אתה ${he}.`);

export const HE_STEPNOTES = E;
