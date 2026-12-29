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
  fact(`your ${ph(1)} on ${ph(2)} is left with no ${ph(3)} beside it to protect it.`, `ליד ה${ph(1)} שלך ב־${ph(2)} לא נשאר ${ph(3)} שיכול להגן עליו.`);
  fact(`your pawns are doubled, on ${ph(1)} and ${ph(2)}.`, `יש לך רגלים כפולים, ב־${ph(1)} וב־${ph(2)}.`);
  fact('he has both bishops and you do not.', 'נשארו לו שני הרצים ולך לא.');
  fact(`his ${ph(1)} gets to your second rank, on ${ph(2)}.`, `ה${ph(1)} שלו מגיע לשורה השנייה שלך, ב־${ph(2)}.`);
  fact(`he gets a passed ${ph(1)} on ${ph(2)}.`, `יהיה לו ${ph(1)} עובר ב־${ph(2)}.`);
}
add(`In the line after ${ph(0)}, you lose the right to castle.`, `בווריאנט שאחרי ${ph(0)} תאבד את הזכות להצריח.`);
add(`He answers ${ph(0)}: your ${ph(1)} has to move, and you can no longer castle.`, `הוא עונה ${ph(0)}: ה${ph(1)} שלך יהיה חייב לזוז, וכבר לא תוכל להצריח.`);
add(`In the line after ${ph(0)}, ${ph(1)} makes your ${ph(2)} move, and you can no longer castle.`, `בווריאנט שאחרי ${ph(0)}, ${ph(1)} יאלץ את ה${ph(2)} שלך לזוז, וכבר לא תוכל להצריח.`);

for (const [en, he] of [['queens', 'מלכות'], ['rooks', 'צריחים'], ['bishops', 'רצים'], ['knights', 'פרשים']]) add(`${ph(0)} trades ${en}.`, `${ph(0)} מחליף ${he}.`);

add(`${ph(0)} takes his ${ph(1)} with check.`, `${ph(0)} לוקח את ה${ph(1)} שלו עם שח.`);
add(`${ph(0)} trades your ${ph(1)} for his ${ph(2)}.`, `${ph(0)} מחליף את ה${ph(1)} שלך ב${ph(2)} שלו.`);

// what his line does: a fork, a piece it takes
for (const [lead, hlead] of [[`After ${ph(0)}, `, `אחרי ${ph(0)}, `], [`In the line after ${ph(0)}, `, `בווריאנט שאחרי ${ph(0)}, `]]) {
  add(`${lead}${ph(1)} is a ${ph(2)} fork: it hits your ${ph(3)} on ${ph(4)} and ${ph(5)} on ${ph(6)}.`,
    `${hlead}${ph(1)} הוא מזלג ${ph(2)}: הוא תוקף את ה${ph(3)} שלך ב־${ph(4)} ואת ה${ph(5)} ב־${ph(6)}.`);
  add(`${lead}${ph(1)} is a double attack: it hits your ${ph(2)} on ${ph(3)} and ${ph(4)} on ${ph(5)}.`,
    `${hlead}${ph(1)} הוא התקפה כפולה: הוא תוקף את ה${ph(2)} שלך ב־${ph(3)} ואת ה${ph(4)} ב־${ph(5)}.`);
}
for (const [en, he] of [['then', 'ואז'], ['later', 'ובהמשך']]) add(`He answers ${ph(0)}, and ${en} ${ph(1)} takes your ${ph(2)} on ${ph(3)}.`, `הוא עונה ${ph(0)}, ${he} ${ph(1)} לוקח את ה${ph(2)} שלך ב־${ph(3)}.`);

add(`${ph(0)} misses a checkmate in one.`, `${ph(0)} מפספס מט במסע אחד.`);
add(`${ph(0)} misses a forced mate.`, `${ph(0)} מפספס מט כפוי.`);
add(`${ph(0)} was a blunder (−${ph(1)}). Better was ${ph(2)}.`, `${ph(0)} היה טעות גסה (−${ph(1)}). עדיף היה ${ph(2)}.`);
add(`${ph(0)} is stalemate: the game is drawn.`, `${ph(0)} הוא פט: המשחק מסתיים בתיקו.`);
add(`After ${ph(0)} neither side can mate: the game is drawn.`, `אחרי ${ph(0)} אף צד לא יכול לתת מט: המשחק מסתיים בתיקו.`);
add(`With ${ph(0)} you have a forced mate in ${ph(1)}.`, `עם ${ph(0)} יש לך מט כפוי ב־${ph(1)}.`);

add('There was something to win here: look at the captures and checks first.', 'היה כאן מה להרוויח: תסתכל קודם על לקיחות ושחים.');
// the quiet reasons
add('There was something to win here, and it starts with a quiet move, not with a capture or a check.', 'היה כאן מה להרוויח, וזה מתחיל במסע שקט, לא בלקיחה ולא בשח.');
add('There was something to win here, and no capture or check starts it: look for a move that attacks one of his pieces.', 'היה כאן מה להרוויח, וזה לא מתחיל בלקיחה או בשח: תחפש מסע שתוקף את אחד הכלים שלו.');
add('There was a move here that gains time: it attacks one of his pieces, and he has to spend a move on it.', 'היה כאן מסע שמרוויח זמן: הוא תוקף את אחד הכלים שלו, והיריב חייב לבזבז על זה מסע.');
for (const [en, he] of [['then', 'אז'], ['later', 'אחר כך']])
  add(`In the line after ${ph(0)}, your ${ph(1)} comes under fire: he gives check with ${ph(2)} and ${en} with ${ph(3)}.`, `בווריאנט שאחרי ${ph(0)}, ה${ph(1)} שלך תחת אש: היריב נותן שח עם ${ph(2)} ו${he} עם ${ph(3)}.`);
add(`In the line after ${ph(0)}, his passed ${ph(1)} gets as far as ${ph(2)}.`, `בווריאנט שאחרי ${ph(0)}, ה${ph(1)} העובר שלו מגיע עד ${ph(2)}.`);
for (const [en, he] of [['sixth', 'השישית'], ['seventh', 'השביעית']])
  add(`There was a chance here to get a passed ${ph(0)} going: in the best line it reaches your ${en} rank.`, `היה כאן סיכוי לקדם ${ph(0)} עובר: בווריאנט הטוב ביותר הוא מגיע לשורה ${he} שלך.`);

// a new queen
add(`He answers ${ph(0)}, and his ${ph(1)} becomes a ${ph(2)}.`, `הוא עונה ${ph(0)}, וה${ph(1)} שלו הופך ל${ph(2)}.`);
add(`After ${ph(0)}, he gets a new ${ph(1)}: ${ph(2)}, then ${ph(3)}.`, `אחרי ${ph(0)} תהיה לו ${ph(1)} חדשה: ${ph(2)}, ואז ${ph(3)}.`);
add(`In the line after ${ph(0)}, his ${ph(1)} gets through and becomes a ${ph(2)}: ${ph(3)}.`, `בווריאנט שאחרי ${ph(0)}, ה${ph(1)} שלו פורץ קדימה והופך ל${ph(2)}: ${ph(3)}.`);

// how the game stands (the words of js/i18n-he-explain.js)
const BANDS = [['winning', 'בעמדה מנצחת'], ['clearly better', 'בעמדה עדיפה בבירור'], ['a bit better', 'בעמדה עדיפה מעט'], ['about equal', 'בעמדה שקולה בערך'],
  ['a bit worse', 'בעמדה נחותה מעט'], ['clearly worse', 'בעמדה נחותה בבירור'], ['losing', 'בעמדה מפסידה']];
// (the verdict alone: no single reason was found, and it says so before the line is shown)
const NOREASON = 'I found no single clear reason. Best for him is', HNOREASON = 'לא מצאתי סיבה אחת ברורה. המסע הכי טוב שלו הוא';
for (const [a, ha] of BANDS) {
  add(`His best answer is ${ph(0)}, and after it you are ${a}.`, `התשובה הכי טובה שלו היא ${ph(0)}, ואחריה אתה ${ha}.`);
  add(`${NOREASON} ${ph(0)}: you are ${a}.`, `${HNOREASON} ${ph(0)}: אתה ${ha}.`);
  add(`Both moves leave you ${a}; ${ph(0)} is a little more accurate.`, `שני המסעים משאירים אותך ${ha}; ${ph(0)} קצת יותר מדויק.`);
  add(`Both moves leave you ${a}; ${ph(0)} is more accurate.`, `שני המסעים משאירים אותך ${ha}; ${ph(0)} מדויק יותר.`);
  if (a !== 'about equal') {
    const [en, he] = /winning|better/.test(a) ? ['but by less than before', 'אבל בפחות מקודם'] : ['and now by more', 'ועכשיו ביותר מקודם'];
    add(`His best answer is ${ph(0)}; you are still ${a}, ${en}.`, `התשובה הכי טובה שלו היא ${ph(0)}; אתה עדיין ${ha}, ${he}.`);
    add(`${NOREASON} ${ph(0)}: you are still ${a}, ${en}.`, `${HNOREASON} ${ph(0)}: אתה עדיין ${ha}, ${he}.`);
  }
  for (const [b, hb] of BANDS) {
    if (a === b) continue;
    add(`His best answer is ${ph(0)}, and after it you are ${a}, instead of ${b}.`, `התשובה הכי טובה שלו היא ${ph(0)}, ואחריה אתה ${ha}, במקום ${hb}.`);
    add(`${NOREASON} ${ph(0)}: you are ${a}, instead of ${b}.`, `${HNOREASON} ${ph(0)}: אתה ${ha}, במקום ${hb}.`);
    add(`That leaves you ${a}, instead of ${b}.`, `זה משאיר אותך ${ha}, במקום ${hb}.`);
    add(`With ${ph(0)} you are ${a}; after ${ph(1)} you are ${b}.`, `עם ${ph(0)} אתה ${ha}; אחרי ${ph(1)} אתה ${hb}.`);
  }
}

// the cause of a bad move (js/cause.js): what it changed, or what it left alone
add(`He could already play ${ph(0)} before your move, attacking your ${ph(1)} on ${ph(2)}.`, `עוד לפני המסע שלך הוא היה יכול לשחק ${ph(0)} ולתקוף את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`He could already play ${ph(0)} before your move, and ${ph(1)} does nothing about it.`, `עוד לפני המסע שלך הוא היה יכול לשחק ${ph(0)}, ו־${ph(1)} לא מטפל בזה.`);
add(`${ph(0)} was already possible before your move.`, `עוד לפני המסע שלך אפשר היה לשחק ${ph(0)}.`);
add(`${ph(0)} does nothing about it.`, `${ph(0)} לא מטפל בזה.`);
add(`It is a ${ph(0)} fork: it hits your ${ph(1)} on ${ph(2)} and ${ph(3)} on ${ph(4)}.`, `זה מזלג ${ph(0)}: הוא תוקף את ה${ph(1)} שלך ב־${ph(2)} ואת ה${ph(3)} ב־${ph(4)}.`);
add(`It is a double attack: it hits your ${ph(0)} on ${ph(1)} and ${ph(2)} on ${ph(3)}.`, `זו התקפה כפולה: על ה${ph(0)} שלך ב־${ph(1)} ועל ה${ph(2)} ב־${ph(3)}.`);
add(`He answers ${ph(0)}.`, `הוא עונה ${ph(0)}.`);
add(`Your ${ph(0)} on ${ph(1)} cannot take back: it is pinned to your ${ph(2)} by his ${ph(3)} on ${ph(4)}.`, `אין לקיחה חזרה: ה${ph(0)} שלך ב־${ph(1)} בריתוק ל${ph(2)}, בגלל ה${ph(3)} שלו ב־${ph(4)}.`);
add(`Your ${ph(0)} on ${ph(1)} cannot take back on ${ph(2)}: it is pinned to your ${ph(3)} by his ${ph(4)} on ${ph(5)}.`, `אין לקיחה חזרה ב־${ph(2)}: ה${ph(0)} שלך ב־${ph(1)} בריתוק ל${ph(3)}, בגלל ה${ph(4)} שלו ב־${ph(5)}.`);
add(`${ph(0)} is an even trade, but he takes back with ${ph(1)}, and now his ${ph(2)} attacks your ${ph(3)} on ${ph(4)}.`, `${ph(0)} הוא חילוף שווה, אבל אחרי ${ph(1)} יש התקפה של ה${ph(2)} שלו על ה${ph(3)} שלך ב־${ph(4)}.`);
add(`${ph(0)} is an even trade, but he takes back with check: ${ph(1)}.`, `${ph(0)} הוא חילוף שווה, אבל הוא לוקח בחזרה עם שח: ${ph(1)}.`);
add(`${ph(0)} is an even trade, but he takes back with ${ph(1)}.`, `${ph(0)} הוא חילוף שווה, אבל הוא לוקח בחזרה עם ${ph(1)}.`);
add(`${ph(0)} is check, but he blocks it with ${ph(1)}, and that attacks your ${ph(2)} on ${ph(3)}.`, `${ph(0)} נותן שח, אבל הוא חוסם עם ${ph(1)}, וזה תוקף את ה${ph(2)} שלך ב־${ph(3)}.`);
add(`${ph(0)} is check, but he blocks it with ${ph(1)}.`, `${ph(0)} נותן שח, אבל הוא חוסם עם ${ph(1)}.`);
add(`${ph(0)} attacks his ${ph(1)}, but it moves with gain: ${ph(2)} attacks your ${ph(3)} on ${ph(4)}.`, `${ph(0)} תוקף את ה${ph(1)} שלו, אבל ${ph(2)} בורח ומרוויח זמן: התקפה על ה${ph(3)} שלך ב־${ph(4)}.`);
add(`${ph(0)} attacks his ${ph(1)}, but it moves with gain: ${ph(2)} is check.`, `${ph(0)} תוקף את ה${ph(1)} שלו, אבל ${ph(2)} בורח ומרוויח זמן: זה שח.`);
add(`${ph(0)} attacks his ${ph(1)}, but it moves with gain: ${ph(2)}.`, `${ph(0)} תוקף את ה${ph(1)} שלו, אבל ${ph(2)} בורח ומרוויח זמן.`);
add(`Your ${ph(0)} on ${ph(1)} was guarding your ${ph(2)} on ${ph(3)}.`, `ה${ph(0)} שלך ב־${ph(1)} שמר על ה${ph(2)} שלך ב־${ph(3)}.`);
add(`Now ${ph(0)} takes it.`, `עכשיו ${ph(0)} לוקח שם.`);
add(`Now he can take it: ${ph(0)} first, then ${ph(1)}.`, `עכשיו הוא יכול לקחת שם: קודם ${ph(0)}, ואז ${ph(1)}.`);
add(`Your ${ph(0)} on ${ph(1)} was standing in the way of his ${ph(2)} on ${ph(3)}.`, `ה${ph(0)} שלך ב־${ph(1)} עמד בדרך של ה${ph(2)} שלו ב־${ph(3)}.`);
add(`Now he can play ${ph(0)}.`, `עכשיו הוא יכול לשחק ${ph(0)}.`);
add(`Now he can play ${ph(0)}, and it attacks your ${ph(1)} on ${ph(2)}.`, `עכשיו הוא יכול לשחק ${ph(0)}, וזה תוקף את ה${ph(1)} שלך ב־${ph(2)}.`);
add(`Now he can play ${ph(0)}, taking your ${ph(1)}.`, `עכשיו הוא יכול לשחק ${ph(0)}, ולקחת את ה${ph(1)} שלך.`);
add(`Now he can play ${ph(0)}, taking your ${ph(1)} and attacking your ${ph(2)} on ${ph(3)}.`, `עכשיו הוא יכול לשחק ${ph(0)}, לקחת את ה${ph(1)} שלך ולתקוף את ה${ph(2)} ב־${ph(3)}.`);
// a line of your own shut by your move, a skewer, and a win left on the board (js/cause.js, js/coachwords.js missedWin)
add(`Your ${ph(0)} on ${ph(1)} shuts your ${ph(2)} on ${ph(3)} off from your ${ph(4)} on ${ph(5)}.`, `ה${ph(0)} שלך ב־${ph(1)} עומד בדרך של ה${ph(2)} שלך ב־${ph(3)} אל ה${ph(4)} שלך ב־${ph(5)}.`);
add(`Your ${ph(0)} on ${ph(1)} shuts your ${ph(2)} on ${ph(3)} off from ${ph(4)}.`, `ה${ph(0)} שלך ב־${ph(1)} עומד בדרך של ה${ph(2)} שלך ב־${ph(3)} אל ${ph(4)}.`);
add(`After ${ph(0)}, ${ph(1)} is a skewer: it hits your ${ph(2)} on ${ph(3)}, and your ${ph(4)} on ${ph(5)} is behind it.`, `אחרי ${ph(0)}, ${ph(1)} הוא שיפוד: הוא תוקף את ה${ph(2)} שלך ב־${ph(3)}, ומאחור, באותו קו, גם ה${ph(4)} שלך ב־${ph(5)}.`);
add(`${ph(0)} loses no material, but there was something to win here: look at the captures and checks first.`, `${ph(0)} לא מפסיד חומר, אבל היה כאן מה להרוויח: תסתכל קודם על לקיחות ושחים.`);
add(`${ph(0)} loses no material, but there was something to win here, and it starts with a quiet move.`, `${ph(0)} לא מפסיד חומר, אבל היה כאן מה להרוויח, וזה מתחיל במסע שקט.`);
add(`You missed ${ph(0)}: it takes his ${ph(1)}.`, `פספסת את ${ph(0)}, שלוקח את ה${ph(1)} שלו.`);
add(`${ph(0)} itself loses no material.`, `${ph(0)} עצמו לא מפסיד חומר.`);
add(`Your ${ph(0)} on ${ph(1)} was guarding ${ph(2)}.`, `ה${ph(0)} שלך ב־${ph(1)} שמר על ${ph(2)}.`);
add(`Now ${ph(0)} is safe for him, with check.`, `עכשיו ${ph(0)} בטוח בשבילו, ועם שח.`);
add(`Now ${ph(0)} is safe for him, and it attacks your ${ph(1)} on ${ph(2)}.`, `עכשיו ${ph(0)} בטוח בשבילו, והוא תוקף את ה${ph(1)} שלך ב־${ph(2)}.`);

export const HE_COACH = E;

// "After Nc3, he answers Na5, attacking your queen on b3.": every "He answers ..." sentence, said of the move made (the better move's box, where
// the heading speaks of another move). Built from the Hebrew already there.
export function afterHisAnswer(all) {
  const out = {}, up = k => k.replace(/⟦(\d+)⟧/g, (m, n) => ph(+n + 1));
  for (const [k, v] of Object.entries(all)) if (k.startsWith('He answers ⟦0⟧') && v.startsWith('הוא ')) out[`After ${ph(0)}, he${up(k.slice(2))}`] = `אחרי ${ph(0)} ${up(v)}`;
  return out;
}
