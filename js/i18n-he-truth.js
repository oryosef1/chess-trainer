// Hebrew for the sentences js/truth.js makes (dropLine): one entry for every pair of wordings, built here so none is missing.
// Keys are the English sentences with the move and the percentages masked as ⟦n⟧ (mask() in i18n.js); the app also appends " Watch why on the board." to the first one.
import { BANDS } from './truth.js';
// the same words as the review card (js/i18n-he-explain.js EVAL), because both appear on one screen
const POS = ['מנצחת', 'עדיפה בבירור', 'עדיפה מעט', 'שקולה בערך', 'נחותה מעט', 'נחותה בבירור', 'מפסידה']; // "the position is ..."
const YOU = ['בעמדה מנצחת', 'בעמדה עדיפה בבירור', 'בעמדה עדיפה מעט']; // "you are still ..."
const WATCH = ' Watch why on the board.', WATCH_HE = ' תראה על הלוח למה.';
export const HE_TRUTH = {};
BANDS.forEach((a, i) => {
  BANDS.forEach((b, j) => {
    if (j <= i) return;
    if (i <= 2 && j <= 2) for (const [s, h] of [['', ''], [WATCH, WATCH_HE]]) HE_TRUTH[`⟦0⟧ gives back part of your advantage: you go from ${a} to ${b} (⟦1⟧ to ⟦2⟧).${s}`] = `⟦0⟧ מחזיר חלק מהיתרון שלך: העמדה שלך הייתה ${POS[i]} ועכשיו היא ${POS[j]} (מ־⟦1⟧ ל־⟦2⟧).${h}`;
    else if (i <= 2) for (const [s, h] of [['', ''], [WATCH, WATCH_HE]]) HE_TRUTH[`⟦0⟧ throws away your advantage: you go from ${a} to ${b}.${s}`] = `⟦0⟧ מבזבז את היתרון שלך: העמדה שלך הייתה ${POS[i]} ועכשיו היא ${POS[j]}.${h}`;
    else for (const [s, h] of [['', ''], [WATCH, WATCH_HE]]) HE_TRUTH[`⟦0⟧ makes your position worse: from ${a} to ${b}.${s}`] = `⟦0⟧ מרע את העמדה שלך: העמדה הייתה ${POS[i]} ועכשיו היא ${POS[j]}.${h}`;
  });
  if (i <= 2) for (const [s, h] of [['', ''], [WATCH, WATCH_HE]]) HE_TRUTH[`⟦0⟧: you are still ${a}, but your winning chances fall from ⟦1⟧ to ⟦2⟧.${s}`] = `⟦0⟧: אתה עדיין ${YOU[i]}, אבל סיכויי הניצחון שלך יורדים מ־⟦1⟧ ל־⟦2⟧.${h}`;
});
for (const [s, h] of [['', ''], [WATCH, WATCH_HE]]) HE_TRUTH[`⟦0⟧ makes your position worse: your chances fall from ⟦1⟧ to ⟦2⟧.${s}`] = `⟦0⟧ מרע את העמדה שלך: הסיכויים שלך יורדים מ־⟦1⟧ ל־⟦2⟧.${h}`;

// the mate drill of the roast and the plan is named for what the headline says (T7)
HE_TRUTH['Mating attacks'] = 'התקפות מט';
HE_TRUTH['Puzzles: Mating attacks'] = 'חידות: התקפות מט';
