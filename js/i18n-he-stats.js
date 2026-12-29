// Hebrew for one truth about him (docs/specs/2026-12-19-one-truth.md): the glossary's names and lines (js/stats.js NAMES), the Must labels, the villain
// rows, the new Me and its Details pages, the report. Keys are the English with numbers and moves masked as ⟦n⟧ (mask() in js/i18n.js); the entries
// made from the glossary are built here, so a name never lacks its Hebrew in one of the places it is shown.
import { NAMES, FOCUS_TITLE, LV_NOTE, MUST_NOTE, focusNote } from './stats.js';

// the one name of each idea, and what it is (the names the app already had keep their Hebrew)
export const HE_NAMES = {
  punish: ['טעויות היריב שלא ניצלת', 'הוא טעה ואתה הנחת לזה לעבור'],
  missed: ['ניצחונות שפספסת', 'אתה מפספס זכייה בחומר'],
  slip: ['משחקים מנצחים שחמקו', 'אתה מאבד עמדה מנצחת'],
  tactic: ['נפילה לטקטיקות', 'אתה נכנס למזלג, לשח או להתקפת מט'],
  hung: ['כלים תלויים', 'אתה משאיר כלי במקום שאפשר לקחת אותו'],
  ignored: ['איומים שהתעלמת מהם', 'אתה לא רואה את האיום שעל הלוח'],
  miscount: ['חילופים שנספרו לא נכון', 'לקיחה או חילוף עולים לך בחומר או ביתרון'],
  endgame: ['טעויות בסיום', 'אתה טועה בסיום'],
  fast: ['משחק מהר מדי', 'אתה משחק מהר בעמדה חדה'],
  clock: ['מצוקת זמן', 'נגמר לך הזמן'],
};
const UNIT_ONE = { position: 'אחת', puzzle: 'אחת', endgame: 'אחד', 'long line': 'אחד', 'Puzzle Rush run': 'אחת' };
const UNIT_HE = { position: 'עמדה', positions: 'עמדות', puzzle: 'חידה', puzzles: 'חידות', endgame: 'סיום', endgames: 'סיומים', 'long line': 'וריאנט ארוך', 'long lines': 'וריאנטים ארוכים',
  'Puzzle Rush run': "ריצת מרוץ חידות", 'Puzzle Rush runs': "ריצות מרוץ חידות" };

export const HE_STATS = {
  [FOCUS_TITLE]: 'המיקוד שלך',
  [focusNote('⟦0⟧')]: 'מ־⟦0⟧ המשחקים האחרונים שלך',
  [MUST_NOTE]: 'חובה: משימה מהמיקוד שלך.',
  [LV_NOTE]: 'הרמה שלך עולה עם נקודות ניסיון: פתרונות בניסיון הראשון, סקירות נקיות ומשחקים בלי טעויות גסות.',
  'Lv ⟦0⟧': 'רמה ⟦0⟧',
  'in your last ⟦0⟧ games': 'ב־⟦0⟧ המשחקים האחרונים שלך',
  'No rated games yet': 'עדיין אין משחקים מדורגים',
  'Focus': 'מיקוד',
  'Better this week': 'טוב יותר השבוע', 'Worse this week': 'גרוע יותר השבוע',
  // Me › Details and its pages
  'Details': 'פרטים', 'Weak spots': 'נקודות חולשה', 'Every weak spot, the mistakes you repeat, your clock': 'כל נקודות החולשה, הטעויות שאתה חוזר עליהן, השעון שלך',
  'Blunders a game and the roast, week by week': 'טעויות גסות למשחק והסיכום השבועי, שבוע אחרי שבוע', 'Puzzles ⟦0⟧ · calculation ⟦1⟧': 'חידות ⟦0⟧ · חישוב ⟦1⟧',
  'Level and rank': 'רמה ודרגה', 'Lines': 'וריאנטים', 'The opening lines you remember': 'וריאנטי הפתיחה שאתה זוכר', 
  'Blunders a game, by week': 'טעויות גסות למשחק, לפי שבוע', 'Lower is better. The newest week is yellow.': 'נמוך יותר זה טוב יותר. השבוע האחרון בצהוב.',
  'From your last ⟦0⟧ games': 'מ־⟦0⟧ המשחקים האחרונים שלך',
  'Costly moves (⟦0⟧ or more), by kind. The meter compares this week with your usual rate.': "מסעים יקרים (⟦0⟧ או יותר), לפי סוג. המד משווה את השבוע לקצב הרגיל שלך.",
  'This needs ⟦0⟧ analyzed games; you have ⟦1⟧.': 'בשביל זה צריך ⟦0⟧ משחקים מנותחים; יש לך ⟦1⟧.',
  'rapid game': 'משחק ראפיד', 'rapid or blitz game': 'משחק ראפיד או בליץ',
  '⟦0⟧ rapid game, ⟦1⟧ score': "משחק ראפיד אחד, תוצאה ⟦1⟧", '⟦0⟧ rapid or blitz game, ⟦1⟧ score': "משחק ראפיד או בליץ אחד, תוצאה ⟦1⟧", '⟦0⟧ rapid and blitz games, ⟦1⟧ score': '⟦0⟧ משחקי ראפיד ובליץ, תוצאה ⟦1⟧',
  '⟦0⟧ rapid game': "משחק ראפיד אחד", '⟦0⟧ rapid games': '⟦0⟧ משחקי ראפיד', '⟦0⟧ rapid or blitz game': "משחק ראפיד או בליץ אחד", '⟦0⟧ rapid and blitz games': '⟦0⟧ משחקי ראפיד ובליץ',
  'No games this week yet.': 'עדיין אין משחקים השבוע.',
  'Rating ⟦0⟧ → ⟦1⟧ (-⟦2⟧). Last week: ⟦3⟧ games, ⟦4⟧.': "דירוג ⟦0⟧ ← ⟦1⟧ (−⟦2⟧). שבוע שעבר: ⟦3⟧ משחקים, ⟦4⟧.",
  'Rating ⟦0⟧ → ⟦1⟧ (⟦2⟧). Last week: ⟦3⟧ games, ⟦4⟧.': 'דירוג ⟦0⟧ ← ⟦1⟧ (⟦2⟧). שבוע שעבר: ⟦3⟧ משחקים, ⟦4⟧.',
  'Rating ⟦0⟧ → ⟦1⟧ (+⟦2⟧). Last week: ⟦3⟧ games.': 'דירוג ⟦0⟧ ← ⟦1⟧ (+⟦2⟧). שבוע שעבר: ⟦3⟧ משחקים.',
  'Rating ⟦0⟧ → ⟦1⟧ (-⟦2⟧). Last week: ⟦3⟧ games.': "דירוג ⟦0⟧ ← ⟦1⟧ (−⟦2⟧). שבוע שעבר: ⟦3⟧ משחקים.",
  'No games this week yet. Last week: ⟦0⟧ games.': 'עדיין אין משחקים השבוע. שבוע שעבר: ⟦0⟧ משחקים.',
  'No games this week yet. Last week: ⟦0⟧ games, ⟦1⟧.': 'עדיין אין משחקים השבוע. שבוע שעבר: ⟦0⟧ משחקים, ⟦1⟧.',
  // the weak spots' lines (the others kept their sentences) and the clock card
  '⟦0⟧ times in your last ⟦1⟧ games you missed a win of material.': '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך פספסת זכייה בחומר.',
  '⟦0⟧ of your ⟦1⟧ costly moves came after less than ⟦2⟧ seconds of thought.': '⟦0⟧ מתוך ⟦1⟧ המסעים היקרים שלך באו אחרי פחות מ־⟦2⟧ שניות מחשבה.',
  '⟦0⟧ of your ⟦1⟧ costly moves came with under ⟦2⟧ minutes on your clock.': '⟦0⟧ מתוך ⟦1⟧ המסעים היקרים שלך באו עם פחות מ־⟦2⟧ דקות בשעון.',
  'Your ⟦0⟧ costly moves:': 'המסעים היקרים שלך (⟦0⟧):',
  'Results after ⟦0⟧': 'התוצאות אחרי ⟦0⟧',
  // the warm-up's tip for the first focus spot
  'Every move, look for your own checks, captures and threats first: the win may be there.': 'בכל מסע, תחפש קודם את השחים, הלקיחות והאיומים שלך: אולי הניצחון שם.',
  'When he makes a mistake, stop and look for the punishment: checks, captures, threats for you.': 'כשהוא טועה, תעצור ותחפש את העונש: שחים, לקיחות ואיומים שלך.',
  'Before you take, count the swap to the end: who takes last, and what is left?': 'לפני שאתה לוקח, תספור את החילוף עד הסוף: מי לוקח אחרון, ומה נשאר?',
  'Play your known lines and look for his threats first.': 'תשחק את הווריאנטים שאתה מכיר ותחפש קודם את האיומים שלו.',
};
for (const [k, x] of Object.entries(NAMES)) {
  const [name, you] = HE_NAMES[k];
  HE_STATS[x.name] = name; HE_STATS[x.you] = you; HE_STATS[x.name + ':'] = name + ':';
  HE_STATS[`Practice: ${x.name}`] = `תרגול: ${name}`;
  HE_STATS[`${x.you}. ⟦0⟧ this week: ⟦1⟧ a game, usually ⟦2⟧.`] = `${you}. ⟦0⟧ השבוע: ⟦1⟧ למשחק, בדרך כלל ⟦2⟧.`;
  // Play the coach: a mistake of a usual kind, and the row at the end of the game (js/usual.js)
  HE_STATS[`This is one of your usual mistakes: ${x.name}, ⟦0⟧ times in your last ⟦1⟧ games.`] = `זו אחת הטעויות הרגילות שלך: ${name}, ⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך.`;
  HE_STATS[`${x.name}: ⟦0⟧ time in this game`] = `${name}: פעם אחת במשחק הזה`;
  HE_STATS[`${x.name}: ⟦0⟧ times in this game`] = `${name}: ⟦0⟧ פעמים במשחק הזה`;
  // the Must chip on Today: "Unpunished mistakes: 5 positions" (js/stats.js mustLabel)
  // the singular is only made for 1 (js/stats.js unitText): Hebrew writes it after its noun ("עמדה אחת"), not as a digit before it
  x.unit.forEach((u, i) => { HE_STATS[`${x.name}: ⟦0⟧ ${u}`] = i === 0 ? `${name}: ${UNIT_HE[u]} ${UNIT_ONE[u]}` : `${name}: ⟦0⟧ ${UNIT_HE[u]}`; });
}
