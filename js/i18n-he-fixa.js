// Hebrew for fixes lane A (puzzles, calculation, positions, his reply, surprises) (keys: English with moves, numbers and piece names as ⟦n⟧, as js/i18n.js looks them up)
const SIDE = { White: 'לבן', Black: 'שחור' };
const THING = { 'missed a win here': 'פספסת כאן ניצחון', 'let a won position slip here': 'איבדת כאן עמדה מנצחת', 'blundered here': 'עשית כאן טעות חמורה', 'made a mistake here': 'טעית כאן' };
export const HE_FIXA = {
  'Missed puzzles': 'חידות שפספסת',
  '⟦0⟧ of the puzzles you missed, again. Find the move.': '⟦0⟧ מהחידות שפספסת, שוב. מצא את המסע.',
  'Blunders: ⟦0⟧. Smaller mistakes: ⟦1⟧.': 'טעויות חמורות: ⟦0⟧. טעויות קטנות יותר: ⟦1⟧.',
  'Blunders: ⟦0⟧.': 'טעויות חמורות: ⟦0⟧.',
  'No blunders. Smaller mistakes: ⟦0⟧.': 'אין טעויות חמורות. טעויות קטנות יותר: ⟦0⟧.',
  'No blunders.': 'אין טעויות חמורות.',
  'Gave up': 'ויתרת',
  "You played ⟦0⟧. Find White's best reply.": 'שיחקת ⟦0⟧. מצא את התשובה הטובה ביותר של הלבן.',
  "You played ⟦0⟧. Find Black's best reply.": 'שיחקת ⟦0⟧. מצא את התשובה הטובה ביותר של השחור.',
  '⟦0⟧ is not it: you answer ⟦1⟧, and his chances fall from ⟦2⟧ to ⟦3⟧. Try once more.': '⟦0⟧ זה לא זה: אתה עונה ⟦1⟧, והסיכויים שלו יורדים מ־⟦2⟧ ל־⟦3⟧. נסה עוד פעם.',
  '⟦0⟧ is not it: it gives up most of what he had. Try once more.': '⟦0⟧ זה לא זה: זה מוותר על רוב מה שהיה לו. נסה עוד פעם.',
  'That is not his best move. Try once more.': 'זה לא המסע הטוב ביותר שלו. נסה עוד פעם.',
  'Close to the best, but ⟦0⟧ is better. Try again.': 'קרוב לטוב ביותר, אבל ⟦0⟧ טוב יותר. נסה שוב.',
  '⟦0⟧ is not the best: he answers ⟦1⟧, and your chances fall from ⟦2⟧ to ⟦3⟧. Try again.': '⟦0⟧ זה לא הכי טוב: הוא עונה ⟦1⟧, והסיכויים שלך יורדים מ־⟦2⟧ ל־⟦3⟧. נסה שוב.',
};
// the review prompts: side to move and the kind of mistake, one sentence per combination
for (const [s, sh] of Object.entries(SIDE)) for (const [t, th] of Object.entries(THING)) {
  HE_FIXA[`Move ⟦0⟧. You are ${s} and it is your move. In the game you ${t}. Find the best move.`] = `מסע ⟦0⟧. אתה משחק ${sh} וזה תורך. במשחק ${th}. מצא את המסע הטוב ביותר.`;
  HE_FIXA[`Move ⟦0⟧: as ${s} you played ⟦1⟧ and ${t}. Find something better.`] = `מסע ⟦0⟧: כ${sh} שיחקת ⟦1⟧ ו${th}. מצא משהו טוב יותר.`;
}
