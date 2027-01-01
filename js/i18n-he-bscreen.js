// Hebrew for the board screen (js/bscreen.js) and the screens on it. Keys as js/i18n.js masks them.
const ph = n => `⟦${n}⟧`;
export const HE_BSCREEN = {
  'Menu': 'תפריט', 'Home': 'בית', 'Board size': 'גודל הלוח', 'Flip board': 'הפוך לוח', 'Analyze from here': 'נתח מכאן',
  'Right': 'נכון', 'Not this': 'לא זה', 'Answer': 'התשובה',
  'Checking the line…': 'בודק את הווריאנט…',
  [`Move ${ph(0)}`]: `מסע ${ph(0)}`,
  'The marked piece moves.': 'הכלי המסומן זז.',
  'The marked piece moves. It counts as a miss.': 'הכלי המסומן זז. זה נחשב כהחטאה.',
  'That is what you played in the game.': 'את זה שיחקת במשחק.',
  'There is a better move.': 'יש מסע טוב יותר.',
  'That was a good move.': 'זה היה מסע טוב.',
  'That was the best move.': 'זה היה המסע הטוב ביותר.',
  '⟦0⟧ is not bad, but there is something much stronger.': '⟦0⟧ לא רע, אבל יש משהו הרבה יותר חזק.',
  'That wins too, by a different road than the puzzle.': 'גם זה מנצח, בדרך אחרת מזו של החידה.',
  [`The best move was ${ph(0)}.`]: `המסע הטוב ביותר היה ${ph(0)}.`,
  [`In the game: ${ph(0)}`]: `במשחק: ${ph(0)}`,
  [`Play the ${ph(0)} ending`]: `תשחק את סיום ה${ph(0)}`,
  [`Play ${ph(0)}.`]: `תשחק ${ph(0)}.`,
  'Look again.': 'תסתכל שוב.',
  'Previous move': 'המסע הקודם', 'Show move': 'הראה את המסע', 'Back to the answer': 'חזרה לתשובה',
  [`Play ${ph(0)} (green arrow).`]: `תשחק ${ph(0)} (החץ הירוק).`,
  [`${ph(0)} played ${ph(1)}. Play ${ph(2)} (green arrow).`]: `${ph(0)} שיחק ${ph(1)}. תשחק ${ph(2)} (החץ הירוק).`,
  'You move his pieces.': 'אתה מזיז את הכלים שלו.',
  [`Step ${ph(0)} of ${ph(1)}: from memory.`]: `שלב ${ph(0)} מתוך ${ph(1)}: מהזיכרון.`,
  'That is not his best move.': 'זה לא המסע הטוב ביותר שלו.',
  'It ends in checkmate.': 'זה נגמר במט.',
  [`Rating +${ph(0)}`]: `דירוג +${ph(0)}`, [`Rating -${ph(0)}`]: `דירוג -${ph(0)}`,
  // what a move does (moveSay): a capture, check, a new attack
  [`${ph(0)} gives check and attacks your ${ph(1)} on ${ph(2)}.`]: `${ph(0)} נותן שח ותוקף את ה${ph(1)} שלך ב־${ph(2)}.`,
  [`${ph(0)} attacks your ${ph(1)} on ${ph(2)} and ${ph(3)} on ${ph(4)}.`]: `${ph(0)} תוקף את ה${ph(1)} שלך ב־${ph(2)} ואת ה${ph(3)} שלך ב־${ph(4)}.`,
  [`${ph(0)} takes your ${ph(1)} and gives check and attacks your ${ph(2)} on ${ph(3)}.`]: `${ph(0)} לוקח את ה${ph(1)} שלך, נותן שח ותוקף את ה${ph(2)} שלך ב־${ph(3)}.`,
  [`${ph(0)} takes your ${ph(1)}.`]: `${ph(0)} לוקח את ה${ph(1)} שלך.`,
  [`${ph(0)} gives check.`]: `${ph(0)} נותן שח.`,
  'In the end you have won the material back.': 'בסוף הרווחת בחזרה את החומר.',
  [`${ph(0)} gives check and wins material.`]: `${ph(0)} נותן שח ומרוויח חומר.`,
  [`${ph(0)} attacks your ${ph(1)} on ${ph(2)}.`]: `${ph(0)} תוקף את ה${ph(1)} שלך ב־${ph(2)}.`,
  [`${ph(0)} takes your ${ph(1)} and gives check.`]: `${ph(0)} לוקח את ה${ph(1)} שלך ונותן שח.`,
  [`${ph(0)} takes your ${ph(1)} and attacks your ${ph(2)} on ${ph(3)}.`]: `${ph(0)} לוקח את ה${ph(1)} שלך ותוקף את ה${ph(2)} שלך ב־${ph(3)}.`,
};
// (moveSay again: every mix of a capture, a check and one to six attacked pieces; the entries written out above win)
for (const taking of [false, true]) for (const check of [false, true]) for (let n = 1; n <= 6; n++) {
  const f = taking ? 2 : 1, on = Array.from({ length: n }, (_, k) => [ph(f + 2 * k), ph(f + 2 * k + 1)]);
  const en = [taking && `takes your ${ph(1)}`, check && 'gives check', `attacks your ${on.map(([p, q]) => `${p} on ${q}`).join(' and ')}`].filter(Boolean);
  const he = [taking && `לוקח את ה${ph(1)} שלך`, check && 'נותן שח', `תוקף את ${on.map(([p, q]) => `ה${p} שלך ב־${q}`).join(' ואת ')}`].filter(Boolean);
  HE_BSCREEN[`${ph(0)} ${en.join(' and ')}.`] ||= `${ph(0)} ${he.length > 2 ? `${he[0]}, ${he[1]} ו${he[2]}` : he.join(' ו')}.`;
}
// a missed position (fixScreen): the side and the kind of mistake
for (const [en, he] of [['White', 'הלבן'], ['Black', 'השחור']]) {
  for (const [t, h] of [['blundered', 'עשית כאן טעות גסה'], ['missed a win', 'החמצת כאן ניצחון'], ['let a win slip', 'נתת כאן לניצחון לחמוק'], ['made a mistake', 'טעית כאן']])
    HE_BSCREEN[`As ${en} you ${t} here: find the best move.`] = `שיחקת עם ${he} ו${h}: תמצא את המסע הטוב ביותר.`;
  HE_BSCREEN[`As ${en} you played ${ph(0)}: find something better.`] = `שיחקת עם ${he} את ${ph(0)}: תמצא משהו טוב יותר.`;
}
// the pawn-ending trade: one sentence (cpWords in js/app.js)
for (const [en, he, moves] of [['a forced win', 'ניצחון בכפייה', ''], [`winning (+${ph(1)})`, `מנצח (+${ph(1)})`, 1], [`better (+${ph(1)})`, `עדיף (+${ph(1)})`, 1], ['a draw', 'תיקו', ''], [`lost (-${ph(1)})`, `אבוד (-${ph(1)})`, 1]]) {
  HE_BSCREEN[`Trade: the ${ph(0)} ending is ${en}.`] = `להחליף: סיום ה${ph(0)} הוא ${he}.`;
  HE_BSCREEN[`Keep the pieces: the ${ph(0)} ending is only ${en}.`] = `להשאיר את הכלים: סיום ה${ph(0)} הוא רק ${he}.`;
  HE_BSCREEN[`Not yet: if you trade now, the ${ph(0)} ending is only ${en}.`] = `עדיין לא: אם תחליף עכשיו, סיום ה${ph(0)} הוא רק ${he}.`;
}
HE_BSCREEN[`${ph(0)} is much stronger.`] = `${ph(0)} חזק הרבה יותר.`;
// the puzzle's pattern, under the answer (PZ.THEME_NAMES)
const THEMES = {
  Forks: 'מזלגות', Pins: 'ריתוקים', Skewers: 'שיפודים', 'Discovered attacks': 'התקפות נגלות', 'Double checks': 'שח כפול', 'Loose pieces': 'כלים לא מוגנים',
  'Trapped pieces': 'כלים לכודים', Deflection: 'הסטה', Decoys: 'פיתויים', 'Removing the defender': 'הורדת המגן', Interference: 'חסימה', Clearance: 'פינוי',
  'X-ray attacks': 'התקפות רנטגן', 'In-between moves': 'מסעי ביניים', Defending: 'הגנה', 'Quiet moves': 'מסעים שקטים', Sacrifices: 'הקרבות',
  'Back-rank mates': 'מט בשורה האחורית', 'Smothered mates': 'מטים חנוקים', 'Anastasia mates': 'מט אנסטסיה', 'Arabian mates': 'מט ערבי', 'Hook mates': 'מט הוו',
  "Boden's mates": 'מט בודן', 'Two-bishop mates': 'מט שני רצים', 'Dovetail mates': 'מט זנב יונה', 'Mate in 1': 'מט במסע 1', 'Mate in 2': 'מט ב־2 מסעים',
  'Mate in 3': 'מט ב־3 מסעים', 'Kingside attacks': 'התקפות באגף המלך', 'Exposed king': 'מלך חשוף', 'Advanced pawns': 'רגלים מתקדמים', Promotion: 'הכתרה',
  Zugzwang: 'צוגצוואנג', 'Pawn endgames': 'סיומי רגלים', 'Rook endgames': 'סיומי צריחים', 'Queen endgames': 'סיומי מלכה', 'Bishop endgames': 'סיומי רצים',
  'Knight endgames': 'סיומי פרשים', 'Queen and rook endgames': 'סיומי מלכה וצריח',
  'Opening tricks': 'תרגילי פתיחה', 'Pillsbury mates': 'מט פילסבורי', 'Opera mates': 'מט האופרה',
};
Object.assign(THEMES, { 'Long lines': 'וריאנטים ארוכים', 'Very long lines': 'וריאנטים ארוכים מאוד' });
for (const [en, he] of Object.entries(THEMES)) HE_BSCREEN[`Pattern: ${en}`] = `דפוס: ${he}`;
// a theme's name alone ("Most missed: …") and in a drill that shows it
Object.assign(HE_BSCREEN, THEMES, {
  [`Two-${ph(0)} mates`]: 'מט שני רצים', [`Exposed ${ph(0)}`]: 'מלך חשוף', [`Queen and ${ph(0)} endgames`]: 'סיומי מלכה וצריח',
});
for (const [side, heSide] of [['White', 'תור הלבן'], ['Black', 'תור השחור']]) {
  const task = (en, he) => { HE_BSCREEN[`${side} to move: ${en}. Find the best move.`] = `${heSide}: ${he}. תמצא את המסע הטוב ביותר.`; };
  for (const [en, he] of Object.entries(THEMES)) task(en, he);
  task(`Two-${ph(0)} mates`, 'מט שני רצים'); task(`Mate in ${ph(0)}`, `מט ב־${ph(0)} מסעים`); task(`Exposed ${ph(0)}`, 'מלך חשוף'); task(`Queen and ${ph(0)} endgames`, 'סיומי מלכה וצריח');
}
// (the same names as the walker masks them: piece words and numbers become placeholders)
Object.assign(HE_BSCREEN, {
  [`Pattern: Two-${ph(0)} mates`]: 'דפוס: מט שני רצים', [`Pattern: Mate in ${ph(0)}`]: `דפוס: מט ב־${ph(0)} מסעים`,
  [`Pattern: Exposed ${ph(0)}`]: 'דפוס: מלך חשוף', [`Pattern: Queen and ${ph(0)} endgames`]: 'דפוס: סיומי מלכה וצריח',
});
// one sentence cut out of a longer line, or two put together: each needs its own entry
Object.assign(HE_BSCREEN, {
  [`In the game you needed ${ph(0)}, not ${ph(1)}.`]: `במשחק היית צריך את ${ph(0)}, לא את ${ph(1)}.`,
  [`${ph(0)} is not it: you answer ${ph(1)}.`]: `${ph(0)} לא נכון: אתה עונה ${ph(1)}.`,
  [`${ph(0)} is not it: it gives up most of what he had.`]: `${ph(0)} לא נכון: זה מוותר על רוב מה שהיה לו.`,
  [`It was not safe. The better move was ${ph(0)}.`]: `זה לא היה בטוח. המסע הטוב יותר היה ${ph(0)}.`,
  [`His best answer was ${ph(0)}. The better move was ${ph(1)}.`]: `התשובה הטובה ביותר שלו הייתה ${ph(0)}. המסע הטוב יותר היה ${ph(1)}.`,
  [`${ph(0)} is a mistake: your winning chances drop from ${ph(1)} to ${ph(2)}.`]: `${ph(0)} זו טעות: סיכויי הניצחון שלך יורדים מ־${ph(1)} ל־${ph(2)}.`,
  [`The engine's first choice is ${ph(0)}.`]: `הבחירה הראשונה של המנוע היא ${ph(0)}.`,
  [`His best reply is ${ph(0)}.`]: `התשובה הטובה ביותר שלו היא ${ph(0)}.`,
});
// surprises, the calculation puzzle, forcing moves, trades and the threat lesson on the board screen
Object.assign(HE_BSCREEN, {
  [`played ${ph(0)}. Find the best answer.`]: `שיחק ${ph(0)}. תמצא את התשובה הטובה ביותר.`,
  'What your lines expect': 'מה הווריאנטים שלך מצפים', 'What to think about': 'על מה לחשוב', 'About this answer': 'על התשובה הזאת',
  [`${ph(0)} is good too; the engine's first choice is ${ph(1)}.`]: `גם ${ph(0)} טוב; הבחירה הראשונה של המנוע היא ${ph(1)}.`,
  [`${ph(0)} is not the best here.`]: `${ph(0)} לא הטוב ביותר כאן.`,
  'The engine could not start. Try again later.': 'המנוע לא עלה. תנסה שוב מאוחר יותר.',
  [`Also good: ${ph(0)}, ${ph(1)}.`]: `גם טוב: ${ph(0)}, ${ph(1)}.`, [`Also good: ${ph(0)}, ${ph(1)}, ${ph(2)}.`]: `גם טוב: ${ph(0)}, ${ph(1)}, ${ph(2)}.`,
  [`White: tap your line of ${ph(0)} moves, with his replies.`]: `הלבן: תלחץ על הווריאנט שלך, ${ph(0)} מסעים, עם התשובות שלו.`,
  [`Black: tap your line of ${ph(0)} moves, with his replies.`]: `השחור: תלחץ על הווריאנט שלך, ${ph(0)} מסעים, עם התשובות שלו.`,
  'White: tap your move.': 'הלבן: תלחץ על המסע שלך.', 'Black: tap your move.': 'השחור: תלחץ על המסע שלך.',
  'The pieces stay still.': 'הכלים לא זזים.', 'How it works': 'איך זה עובד', 'Blunder check first.': 'קודם בדיקת טעויות.',
  [`After ${ph(0)}: any check, capture or threat for him?`]: `אחרי ${ph(0)}: יש לו שח, לקיחה או איום?`,
  'It holds': 'זה מחזיק', 'Change what you need, then tap Check.': 'תשנה מה שצריך, ואז תלחץ על "בדוק".', 'Checking your line…': 'בודק את הווריאנט שלך…',
  [`Right so far. The line goes on: ${ph(0)} more move.`]: `נכון עד כאן. הווריאנט ממשיך: עוד מסע אחד.`,
  [`Right so far. The line goes on: ${ph(0)} more moves.`]: `נכון עד כאן. הווריאנט ממשיך: עוד ${ph(0)} מסעים.`,
  'With a hint it counts as a miss.': 'עם רמז זה נחשב כהחטאה.',
  'Your line differs from the puzzle, and works too.': 'הווריאנט שלך שונה מזה של החידה, וגם הוא עובד.',
  [`He could also play ${ph(0)}, and your line still works.`]: `הוא יכול לשחק גם ${ph(0)}, והווריאנט שלך עדיין עובד.`,
  'You saw the whole line!': 'ראית את כל הווריאנט!',
  [`After ${ph(0)} he answers ${ph(1)}; ${ph(2)} keeps the win.`]: `אחרי ${ph(0)} הוא יענה ${ph(1)}; ${ph(2)} שומר על הניצחון.`,
  'Only a draw.': 'רק תיקו.', 'You are worse.': 'העמדה שלך פחות טובה.', 'Your advantage is gone.': 'היתרון שלך נעלם.',
  [`You expected ${ph(0)}, but ${ph(1)} is a better defence.`]: `ציפית ל־${ph(0)}, אבל ${ph(1)} מגן טוב יותר.`,
  [`${ph(0)} does not keep the win.`]: `${ph(0)} לא שומר על הניצחון.`,
  [`The right move is ${ph(0)}, not ${ph(1)}.`]: `המסע הנכון הוא ${ph(0)}, לא ${ph(1)}.`,
  [`His reply is ${ph(0)}, not ${ph(1)}.`]: `התשובה שלו היא ${ph(0)}, לא ${ph(1)}.`,
  'The marked piece has one.': 'לכלי המסומן יש שח או לקיחה.', 'Missed': 'פספסת',
  'In points. Either side may stop.': 'בנקודות. כל צד יכול לעצור.', 'How to count': 'איך סופרים', 'The count': 'הספירה',
  'The marked pieces can join. It counts as a miss.': 'הכלים המסומנים יכולים להצטרף. זה נחשב כהחטאה.',
  'Look what can take back there. It counts as a miss.': 'תבדוק מה יכול לקחת שם בחזרה. זה נחשב כהחטאה.',
  [`Play the swap on ${ph(0)} yourself.`]: `תשחק את ההחלפה ב־${ph(0)} בעצמך.`,
  [`Take on ${ph(0)}, or tap Stop.`]: `תיקח ב־${ph(0)}, או תלחץ על "עצור".`,
  [`Step ${ph(0)}: He threatens ${ph(1)}. Stop it, or do something stronger.`]: `שלב ${ph(0)}: הוא מאיים ${ph(1)}. תעצור את זה, או תעשה משהו חזק יותר.`,
  'Where to look': 'איפה לחפש', 'That deals with it.': 'זה מטפל בזה.',
  [`Not his strongest idea. What is loose near your ${ph(0)}?`]: `זה לא הרעיון החזק שלו. מה לא מוגן ליד ה${ph(0)} שלך?`,
  'Playable, but there is something better.': 'אפשרי, אבל יש משהו טוב יותר.',
  'About threats': 'על האיומים',
  'The first move is ⟦0⟧.': 'המסע הראשון הוא ⟦0⟧.',
});
