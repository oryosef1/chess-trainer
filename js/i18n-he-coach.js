// Hebrew for the coach's two-sentence words (js/coachwords.js, docs/specs/2026-12-29-coach-words.md). Keys are the English with moves, squares,
// numbers and piece names as ⟦n⟧, as js/i18n.js looks them up. The sentences that end with what a line wins are frames of js/i18n-he-facts.js.
const E = {};
const ph = i => `⟦${i}⟧`;
const add = (en, he) => { E[en] = he; };

// a positional fact: said of the position after the move, or of the line that follows it
for (const [lead, hlead] of [[`After ${ph(0)}, `, `אחרי ${ph(0)}, `], [`In the line after ${ph(0)}, `, `בווריאנט שאחרי ${ph(0)}, `]]) {
  const fact = (en, he) => add(lead + en, hlead + he);
  fact(`his ${ph(1)} stands on ${ph(2)}, and none of your pawns can chase it away.`, `ה${ph(1)} שלו עומד ב־${ph(2)}, ואף רגלי שלך לא יכול לגרש אותו.`);
  fact(`your ${ph(1)} has lost the ${ph(2)} from ${ph(3)} that covered it.`, `ה${ph(1)} שלך איבד את ה${ph(2)} מ־${ph(3)} שהגן עליו.`);
  fact(`your ${ph(1)} on ${ph(2)} is shut in: it has no square to move to.`, `ה${ph(1)} שלך ב־${ph(2)} כלוא: אין לו לאן לזוז.`);
  fact(`your ${ph(1)} on ${ph(2)} is left with no ${ph(3)} beside it to protect it.`, `ליד ה${ph(1)} שלך ב־${ph(2)} לא נשאר ${ph(3)} שיכול להגן עליו.`);
  fact(`your ${ph(1)} on ${ph(2)} is left behind: no ${ph(3)} of yours can help it forward.`, `ה${ph(1)} שלך ב־${ph(2)} נשאר מאחור: אף ${ph(3)} שלך לא יכול לעזור לו להתקדם.`);
  fact(`your pawns are doubled, on ${ph(1)} and ${ph(2)}.`, `יש לך רגלים כפולים, ב־${ph(1)} וב־${ph(2)}.`);
  fact('he has both bishops and you do not.', 'נשארו לו שני הרצים ולך לא.');
  fact(`his ${ph(1)} gets to your second rank, on ${ph(2)}.`, `ה${ph(1)} שלו מגיע לשורה השנייה שלך, ב־${ph(2)}.`);
  fact(`his ${ph(1)} on ${ph(2)} holds an open file.`, `ה${ph(1)} שלו ב־${ph(2)} שולט בטור פתוח.`);
  fact(`he gets a passed ${ph(1)} on ${ph(2)}.`, `יהיה לו ${ph(1)} עובר ב־${ph(2)}.`);
  fact(`he has pawns on ${ph(1)} and ${ph(2)} and you have none in the centre.`, `יש לו רגלים ב־${ph(1)} וב־${ph(2)}, ולך אין אף רגלי במרכז.`);
}
add(`In the line after ${ph(0)}, you lose the right to castle.`, `בווריאנט שאחרי ${ph(0)} תאבד את הזכות להצריח.`);

add(`${ph(0)} moves your ${ph(1)} again while ${ph(2)} of your knights and bishops have not moved yet.`, `${ph(0)} מזיז שוב את ה${ph(1)} שלך, כש־${ph(2)} מהפרשים והרצים שלך עוד לא זזו.`);
add(`${ph(0)} trades queens while you are behind in material, and that helps him.`, `${ph(0)} מחליף מלכות כשאתה בפיגור בחומר, וזה עוזר לו.`);
for (const [en, he] of [['queens', 'מלכות'], ['rooks', 'צריחים'], ['bishops', 'רצים'], ['knights', 'פרשים'], ['pawns', 'רגלים']]) add(`${ph(0)} trades ${en}.`, `${ph(0)} מחליף ${he}.`);

add(`He answers ${ph(0)}, challenging your ${ph(1)} on ${ph(2)}.`, `הוא עונה ${ph(0)} ותוקף את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`After ${ph(0)}, ${ph(1)} is a ${ph(2)} fork: it hits your ${ph(3)} on ${ph(4)} and ${ph(5)} on ${ph(6)}.`,
  `אחרי ${ph(0)}, ${ph(1)} הוא מזלג ${ph(2)}: הוא תוקף את ה${ph(3)} שלך ב־${ph(4)} ואת ה${ph(5)} ב־${ph(6)}.`);
add(`After ${ph(0)}, ${ph(1)} is a double attack: it hits your ${ph(2)} on ${ph(3)} and ${ph(4)} on ${ph(5)}.`,
  `אחרי ${ph(0)}, ${ph(1)} הוא התקפה כפולה: הוא תוקף את ה${ph(2)} שלך ב־${ph(3)} ואת ה${ph(4)} ב־${ph(5)}.`);

add(`${ph(0)} misses a checkmate in one.`, `${ph(0)} מפספס מט במסע אחד.`);
add(`${ph(0)} misses a forced mate.`, `${ph(0)} מפספס מט כפוי.`);
add(`${ph(0)} was a blunder (−${ph(1)}). Better was ${ph(2)}.`, `${ph(0)} היה טעות גסה (−${ph(1)}). עדיף היה ${ph(2)}.`);
add(`${ph(0)} is stalemate: the game is drawn.`, `${ph(0)} הוא פט: המשחק מסתיים בתיקו.`);
add(`After ${ph(0)} neither side can mate: the game is drawn.`, `אחרי ${ph(0)} אף צד לא יכול לתת מט: המשחק מסתיים בתיקו.`);
add(`With ${ph(0)} you have a forced mate in ${ph(1)}.`, `עם ${ph(0)} יש לך מט כפוי ב־${ph(1)}.`);

add('There was something to win here: look at the captures and checks first.', 'היה כאן מה להרוויח: תסתכל קודם על לקיחות ושחים.');
add(`${ph(0)} defends your ${ph(1)} on ${ph(2)}.`, `${ph(0)} מגן על ה${ph(1)} שלך ב־${ph(2)}.`);

// a count told as a value ("leaves him about two pawns better"), in every frame that can end with it
const AHEAD = [[`a ${ph('P')}`, ph('P'), 1], ...[['two', 'שני'], ['three', 'שלושה'], ['four', 'ארבעה'], ['five', 'חמישה'], ['six', 'שישה'], ['seven', 'שבעה'], ['eight', 'שמונה'], ['nine', 'תשעה']]
  .map(([en, he]) => [`${en} pawns`, `${he} רגלים`, 0])];
for (const [n, en0, he0, you] of [
  [1, `He captures it with ${ph(0)}, and the line leaves him`, `הוא לוקח עם ${ph(0)}, והווריאנט משאיר לו`],
  [3, `He answers ${ph(0)}, taking your ${ph(1)} on ${ph(2)}, and the line leaves him`, `הוא עונה ${ph(0)}, לוקח את ה${ph(1)} שלך ב־${ph(2)}, והווריאנט משאיר לו`],
  [1, `His best answer is ${ph(0)}, and the line that follows leaves him`, `התשובה הכי טובה שלו היא ${ph(0)}, וההמשך משאיר לו`],
  [1, `After ${ph(0)}, his line leaves him`, `אחרי ${ph(0)} הווריאנט שלו משאיר לו`],
  [0, 'The line leaves him', 'הווריאנט משאיר לו'],
  [1, `${ph(0)} misses a move that leaves you`, `${ph(0)} מפספס מסע שמשאיר לך`],
]) for (const [en, he, k] of AHEAD) add(`${en0} about ${en.replace(ph('P'), ph(n))} better.`, `${he0} יתרון של בערך ${he.replace(ph('P'), ph(n))}.`);

// a piece he simply wins
add(`He captures it with ${ph(0)}, winning a piece.`, `הוא לוקח עם ${ph(0)} ומרוויח כלי.`);
add(`He captures it with ${ph(0)}, winning a ${ph(1)}.`, `הוא לוקח עם ${ph(0)} ומרוויח ${ph(1)}.`);
add(`After ${ph(0)}, he answers ${ph(1)}, winning a piece.`, `אחרי ${ph(0)} הוא עונה ${ph(1)} ומרוויח כלי.`);
add(`After ${ph(0)}, he answers ${ph(1)}, winning a ${ph(2)}.`, `אחרי ${ph(0)} הוא עונה ${ph(1)} ומרוויח ${ph(2)}.`);
// a new queen
add(`He answers ${ph(0)}, and his ${ph(1)} becomes a ${ph(2)}.`, `הוא עונה ${ph(0)}, וה${ph(1)} שלו הופך ל${ph(2)}.`);
add(`After ${ph(0)}, he gets a new ${ph(1)}: ${ph(2)}, then ${ph(3)}.`, `אחרי ${ph(0)} תהיה לו ${ph(1)} חדשה: ${ph(2)}, ואז ${ph(3)}.`);
// a fault of the move itself
add(`After ${ph(0)}, your ${ph(1)} on ${ph(2)} is attacked and nothing protects it.`, `אחרי ${ph(0)} ה${ph(1)} שלך ב־${ph(2)} מותקף בלי שום הגנה.`);
for (const [en, he] of [["king's", 'המלך'], ["queen's", 'המלכה']]) add(`After ${ph(0)} you can no longer castle on the ${en} side.`, `אחרי ${ph(0)} כבר לא תוכל להצריח לאגף ${he}.`);
add(`${ph(0)} moves one of the pawns in front of your ${ph(1)}.`, `${ph(0)} מזיז את אחד הרגלים שלפני ה${ph(1)} שלך.`);
add(`${ph(0)} moves your ${ph(1)} again while your ${ph(2)} on ${ph(3)} has not moved yet.`, `${ph(0)} מזיז שוב את ה${ph(1)} שלך, כשה${ph(2)} שלך ב־${ph(3)} עוד לא זז.`);
add(`${ph(0)} brings your ${ph(1)} out before your knights and bishops.`, `${ph(0)} מוציא את ה${ph(1)} שלך לפני הפרשים והרצים.`);
add(`${ph(0)} brings out no ${ph(1)} or ${ph(2)}, and ${ph(3)} of yours have not moved yet.`, `${ph(0)} לא מוציא ${ph(1)} או ${ph(2)}, ויש לך ${ph(3)} כאלה שעוד לא זזו.`);

// how the game stands (the words of js/i18n-he-explain.js)
const BANDS = [['winning', 'בעמדה מנצחת'], ['clearly better', 'בעמדה עדיפה בבירור'], ['a bit better', 'בעמדה עדיפה מעט'], ['about equal', 'בעמדה שקולה בערך'],
  ['a bit worse', 'בעמדה נחותה מעט'], ['clearly worse', 'בעמדה נחותה בבירור'], ['losing', 'בעמדה מפסידה']];
for (const [a, ha] of BANDS) {
  add(`His best answer is ${ph(0)}, and after it you are ${a}.`, `התשובה הכי טובה שלו היא ${ph(0)}, ואחריה אתה ${ha}.`);
  add(`Both moves leave you ${a}; ${ph(0)} is a little more accurate.`, `שני המסעים משאירים אותך ${ha}; ${ph(0)} קצת יותר מדויק.`);
  add(`Both moves leave you ${a}; ${ph(0)} is more accurate.`, `שני המסעים משאירים אותך ${ha}; ${ph(0)} מדויק יותר.`);
  if (a !== 'about equal') {
    const [en, he] = /winning|better/.test(a) ? ['but by less than before', 'אבל בפחות מקודם'] : ['and now by more', 'ועכשיו ביותר מקודם'];
    add(`His best answer is ${ph(0)}; you are still ${a}, ${en}.`, `התשובה הכי טובה שלו היא ${ph(0)}; אתה עדיין ${ha}, ${he}.`);
  }
  for (const [b, hb] of BANDS) {
    if (a === b) continue;
    add(`His best answer is ${ph(0)}, and after it you are ${a}, instead of ${b}.`, `התשובה הכי טובה שלו היא ${ph(0)}, ואחריה אתה ${ha}, במקום ${hb}.`);
    add(`That leaves you ${a}, instead of ${b}.`, `זה משאיר אותך ${ha}, במקום ${hb}.`);
    add(`With ${ph(0)} you are ${a}; after ${ph(1)} you are ${b}.`, `עם ${ph(0)} אתה ${ha}; אחרי ${ph(1)} אתה ${hb}.`);
  }
}

export const HE_COACH = E;

// "After Nc3, he answers Na5, attacking your queen on b3.": every "He answers ..." sentence, said of the move made (the better move's box, where
// the heading speaks of another move). Built from the Hebrew already there.
export function afterHisAnswer(all) {
  const out = {}, up = k => k.replace(/⟦(\d+)⟧/g, (m, n) => ph(+n + 1));
  for (const [k, v] of Object.entries(all)) if (k.startsWith('He answers ⟦0⟧') && v.startsWith('הוא ')) out[`After ${ph(0)}, he${up(k.slice(2))}`] = `אחרי ${ph(0)} ${up(v)}`;
  return out;
}
