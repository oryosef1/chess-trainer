// Hebrew for Slow puzzles (js/slowpz.js, js/slowpzui.js), and for the sentences of the puzzle screen it shows. Keys as js/i18n.js masks them.
const ph = n => `⟦${n}⟧`;
export const HE_SLOWPZ = {
  'Slow puzzles': 'חידות בנחת', 'No clock, no rush': 'בלי שעון ובלי לחץ',
  [`${ph(0)} slow puzzles`]: `${ph(0)} חידות בנחת`,
  [`${ph(0)} others`]: `עוד ${ph(0)}`,
  'White to move. Find the whole line before you move.': 'תור הלבן. תמצא את כל הווריאנט לפני שתזיז.',
  'Black to move. Find the whole line before you move.': 'תור השחור. תמצא את כל הווריאנט לפני שתזיז.',
  [`From your game, move ${ph(0)}.`]: `מהמשחק שלך, מסע ${ph(0)}.`,
  [`${ph(0)} of ${ph(1)} on the first try`]: `${ph(0)} מתוך ${ph(1)} בניסיון הראשון`,
  'Today’s puzzles are done.': 'החידות של היום נגמרו.',
  'No new puzzles right now.': 'אין כרגע חידות חדשות.',
  // the one sentence at the end (slowpz.js endSentence)
  'Next time, find the whole line again before you move.': 'גם בפעם הבאה תמצא את כל הווריאנט לפני שתזיז.',
  'The move you missed was a check: look at every check first.': 'המסע שהחמצת היה שח: תבדוק קודם כל שח.',
  'The moves you missed were checks: look at every check first.': 'המסעים שהחמצת היו שח: תבדוק קודם כל שח.',
  'The move you missed was a capture: look at every capture first.': 'המסע שהחמצת היה לקיחה: תבדוק קודם כל לקיחה.',
  'The moves you missed were captures: look at every capture first.': 'המסעים שהחמצת היו לקיחות: תבדוק קודם כל לקיחה.',
  'The move you missed gave no check and took nothing: look past checks and captures.': 'המסע שהחמצת לא נתן שח ולא לקח כלום: תסתכל גם מעבר לשח וללקיחות.',
  'The moves you missed gave no check and took nothing: look past checks and captures.': 'המסעים שהחמצת לא נתנו שח ולא לקחו כלום: תסתכל גם מעבר לשח וללקיחות.',
  'Look at every check and capture, then at the other moves.': 'תבדוק כל שח וכל לקיחה, ואז את שאר המסעים.',
  'Look at every check and capture before you choose your move.': 'תבדוק כל שח וכל לקיחה לפני שתבחר את המסע.',
  // the puzzle screen
  'Good. Keep going.': 'טוב. תמשיך.',
  'Play the move on the arrow.': 'תשחק את המסע שעל החץ.',
  [`${ph(0)} is not bad, but there is something much stronger.`]: `${ph(0)} לא רע, אבל יש משהו חזק בהרבה.`,
  [`${ph(0)} is not bad, but there is a stronger move.`]: `${ph(0)} לא רע, אבל יש מסע חזק יותר.`,
  [`With ${ph(0)} the win is gone: after it the game is about level.`]: `עם ${ph(0)} הניצחון נעלם: אחריו העמדה בערך שקולה.`,
};
