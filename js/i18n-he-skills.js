// Hebrew for the skill ratings and insights (docs/specs/2026-12-18-skills.md): the card on Me, the Skills page, each skill's detail, the day
// plan's entry and the insights. Keys are the English of js/skilltext.js with numbers, moves and pieces masked as ⟦n⟧ (mask() in js/i18n.js); the
// sentences that hold a skill's name (one key per name) are built here from the same names, so none lacks its Hebrew. tests/skills-he.test.mjs.
import { SKILL_NAMES } from './stats.js';

// the skill names (the spec's words; the app's own names keep their Hebrew)
export const HE_SKILL_NAMES = { all: 'כל המסעים', openings: 'פתיחות', tactics: 'טקטיקה', threats: 'האיומים שלו', calculation: 'חישוב', positional: 'משחק עמדתי', endgames: 'סיומים', converting: 'מימוש יתרון', time: 'ניהול זמן' };
const lvl = (s, ph) => (s === 'b' ? `${ph} מתחת לרמה שלך` : `${ph} מעל הרמה שלך`);
const lvlEn = (s, ph) => (s === 'b' ? `${ph} below your level` : `${ph} above your level`);

export const HE_SKILLS = {
  'Your skills': 'הכישורים שלך', 'last ⟦0⟧ weeks': '⟦0⟧ השבועות האחרונים',
  'below': 'מתחת', 'your level': 'הרמה שלך', 'above': 'מעל',
  "Weak spots are the mistakes you make most often; skills compare each part of your game with your opponents' in the same games, so a frequent mistake can still be at your level.":
    'נקודות חולשה הן הטעויות שאתה עושה הכי הרבה; הכישורים משווים כל חלק במשחק שלך לזה של היריבים שלך באותם משחקים, כך שגם טעות שחוזרת הרבה יכולה להיות ברמה שלך.',
  'Below your level': 'מתחת לרמה שלך', 'Your level': 'ברמה שלך', 'Above your level': 'מעל הרמה שלך', 'Not enough games yet': 'עוד אין מספיק משחקים',
  'won ⟦0⟧ of ⟦1⟧': 'ניצחת ב־⟦0⟧ מתוך ⟦1⟧', 'No winning games yet': 'עוד אין משחקים שבהם היית במצב מנצח',
  'All insights': 'כל התובנות', 'New': 'חדש', 'Insights': 'תובנות',
  'Re-checking ⟦0⟧ game': 'בודק שוב משחק אחד', 'Re-checking ⟦0⟧ games': 'בודק שוב ⟦0⟧ משחקים',
  'Reading your games: ⟦0⟧ of ⟦1⟧': 'קורא את המשחקים שלך: ⟦0⟧ מתוך ⟦1⟧',
  'Every skill at your level': 'כל הכישורים ברמה שלך', 'Below your level:': 'מתחת לרמה שלך:', 'Above your level:': 'מעל הרמה שלך:',
  'Converting: won ⟦0⟧ of ⟦1⟧ winning games': 'מימוש יתרון: ניצחת ב־⟦0⟧ מתוך ⟦1⟧ משחקים מנצחים',
  'Converting: you won your one winning game': 'מימוש יתרון: ניצחת במשחק המנצח היחיד שלך',
  'Converting: you did not win your one winning game': 'מימוש יתרון: לא ניצחת במשחק המנצח היחיד שלך',
  'You won your one winning game': 'ניצחת במשחק המנצח היחיד שלך',
  'You drew your one winning game': 'סיימת בתיקו את המשחק המנצח היחיד שלך',
  'You did not win your one winning game': 'לא ניצחת במשחק המנצח היחיד שלך',
  'Every skill, its trend and the games behind it': 'כל כישור, המגמה שלו והמשחקים שמאחוריו',
  'Skill of the week:': 'הכישור של השבוע:', 'Your skill of the week comes first.': 'הכישור של השבוע שלך בא ראשון.', 'Skill of the week': 'הכישור של השבוע',
  '⟦0⟧ below your level, ±⟦1⟧': '⟦0⟧ מתחת לרמה שלך, ±⟦1⟧', '⟦0⟧ above your level, ±⟦1⟧': '⟦0⟧ מעל הרמה שלך, ±⟦1⟧', 'At your level, ±⟦0⟧': 'ברמה שלך, ±⟦0⟧',
  'plays like ⟦0⟧': 'משחק כמו ⟦0⟧',
  'Won ⟦0⟧ of ⟦1⟧ winning games (drew ⟦2⟧)': 'ניצחת ב־⟦0⟧ מתוך ⟦1⟧ משחקים מנצחים (תיקו ב־⟦2⟧)',
  '⟦0⟧ thrown win: ⟦1⟧ lost, ⟦2⟧ drawn': "ניצחון אחד שהלך: הפסדים ⟦1⟧, תיקו ⟦2⟧", '⟦0⟧ thrown wins: ⟦1⟧ lost, ⟦2⟧ drawn': "⟦0⟧ ניצחונות שהלכו: הפסדים ⟦1⟧, תיקו ⟦2⟧",
  'The gap at each week end': 'הפער בסוף כל שבוע', 'Won at each week end': 'אחוז הניצחונות בסוף כל שבוע',
  'The trend starts once a week end has ⟦0⟧ games of this skill.': 'המגמה מתחילה כשבסוף שבוע יש ⟦0⟧ משחקים של הכישור הזה.',
  'How it is measured': 'איך זה נמדד',
  'Your loss was bigger in ⟦0⟧ game, his in ⟦1⟧; ⟦2⟧ even.': 'ההפסד שלך היה גדול יותר במשחק אחד, שלו ב־⟦1⟧; ⟦2⟧ שווים.',
  'Your loss was bigger in ⟦0⟧ games, his in ⟦1⟧; ⟦2⟧ even.': 'ההפסד שלך היה גדול יותר ב־⟦0⟧ משחקים, שלו ב־⟦1⟧; ⟦2⟧ שווים.',
  'The games': 'המשחקים', 'The games of the last ⟦0⟧ weeks where your loss was bigger, worst first': 'המשחקים של ⟦0⟧ השבועות האחרונים שבהם ההפסד שלך היה גדול יותר, הגרוע ביותר קודם',
  'Your thrown wins of the last ⟦0⟧ weeks, newest first': 'הניצחונות שהלכו לך ב־⟦0⟧ השבועות האחרונים, החדש ביותר קודם', 'None in the last ⟦0⟧ weeks.': 'אין ב־⟦0⟧ השבועות האחרונים.',
  'your loss ⟦0⟧ · his ⟦1⟧': 'ההפסד שלך ⟦0⟧ · שלו ⟦1⟧', 'Lost': 'הפסד', 'Drew': 'תיקו',
  'What moves it': 'מה מזיז את זה', "Only your games move this number: it compares your moves with your opponents' in the same games.": 'רק המשחקים שלך מזיזים את המספר הזה: הוא משווה את המסעים שלך לאלה של היריבים שלך באותם משחקים.',
  'Training this week: ⟦0⟧ min': 'אימון השבוע: ⟦0⟧ דקות', 'No training of it this week yet.': 'עוד לא התאמנת על זה השבוע.', 'What trains it:': 'מה מאמן את זה:',
  '+⟦0⟧ in ⟦1⟧ weeks': '+⟦0⟧ ב־⟦1⟧ שבועות', '-⟦0⟧ in ⟦1⟧ weeks': "−⟦0⟧ ב־⟦1⟧ שבועות",
  'Train it now': 'התאמן על זה עכשיו', 'Nothing to train here right now.': 'אין כאן מה לאמן כרגע.',
  // the skill names the app did not have
  'All moves': 'כל המסעים', 'Openings': 'פתיחות', 'Tactics': 'טקטיקה', 'Endgames': 'סיומים', 'Time use': 'ניהול זמן',
  // what each window counts
  'Last ⟦0⟧ weeks: ⟦1⟧ game': '⟦0⟧ השבועות האחרונים: משחק אחד', 'Last ⟦0⟧ weeks: ⟦1⟧ games': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a mistake in the first ⟦2⟧ moves': '⟦0⟧ השבועות האחרונים: משחק אחד עם טעות ב־⟦2⟧ המסעים הראשונים',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a mistake in the first ⟦2⟧ moves': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם טעות ב־⟦2⟧ המסעים הראשונים',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a tactical mistake': '⟦0⟧ השבועות האחרונים: משחק אחד עם טעות טקטית',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a tactical mistake': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם טעות טקטית',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a loose piece or an ignored threat': '⟦0⟧ השבועות האחרונים: משחק אחד עם כלי תלוי או איום שהתעלמת ממנו',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a loose piece or an ignored threat': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם כלי תלוי או איום שהתעלמת ממנו',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a miscounted capture or trade': '⟦0⟧ השבועות האחרונים: משחק אחד עם לקיחה או חילוף שנספרו לא נכון',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a miscounted capture or trade': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם לקיחה או חילוף שנספרו לא נכון',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a positional mistake': '⟦0⟧ השבועות האחרונים: משחק אחד עם טעות עמדתית',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a positional mistake': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם טעות עמדתית',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with an endgame': '⟦0⟧ השבועות האחרונים: משחק אחד עם סיום',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with an endgame': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם סיום',
  'Last ⟦0⟧ weeks: ⟦1⟧ game with a mistake under time pressure': '⟦0⟧ השבועות האחרונים: משחק אחד עם טעות בלחץ זמן',
  'Last ⟦0⟧ weeks: ⟦1⟧ games with a mistake under time pressure': '⟦0⟧ השבועות האחרונים: ⟦1⟧ משחקים עם טעות בלחץ זמן',
  // how each is measured
  "Your accuracy in each game against your opponent's in the same game. You win a game's duel when your accuracy is more than ⟦0⟧ points higher.":
    'הדיוק שלך בכל משחק מול הדיוק של היריב באותו משחק. אתה מנצח בדו־קרב של משחק כשהדיוק שלך גבוה ביותר מ־⟦0⟧ נקודות.',
  'The winning chances you lose on your first ⟦0⟧ moves, against what he loses on his. A game counts when one of you lost ⟦1⟧ or more there.':
    'סיכויי הניצחון שאתה מאבד ב־⟦0⟧ המסעים הראשונים שלך, מול מה שהוא מאבד בשלו. משחק נספר כשאחד מכם איבד שם ⟦1⟧ או יותר.',
  'The winning chances you lose when you walk into a tactic or miss a win of material, against what he loses the same way. A game counts when one of you lost ⟦0⟧ or more.':
    'סיכויי הניצחון שאתה מאבד כשאתה נכנס לטקטיקה או מפספס זכייה בחומר, מול מה שהוא מאבד באותה דרך. משחק נספר כשאחד מכם איבד ⟦0⟧ או יותר.',
  'The winning chances you lose when you leave a piece loose or ignore his threat, against what he loses the same way. A game counts when one of you lost ⟦0⟧ or more.':
    'סיכויי הניצחון שאתה מאבד כשאתה משאיר כלי תלוי או מתעלם מהאיום שלו, מול מה שהוא מאבד באותה דרך. משחק נספר כשאחד מכם איבד ⟦0⟧ או יותר.',
  'The winning chances you lose when a capture or a trade costs you material or your edge, against what he loses the same way. A game counts when one of you lost ⟦0⟧ or more.':
    'סיכויי הניצחון שאתה מאבד כשלקיחה או חילוף עולים לך בחומר או ביתרון, מול מה שהוא מאבד באותה דרך. משחק נספר כשאחד מכם איבד ⟦0⟧ או יותר.',
  'The winning chances you lose with mistakes that have no quick tactic (plans, pawns, ⟦0⟧ safety, long lines), against what he loses the same way. A game counts when one of you lost ⟦1⟧ or more.':
    'סיכויי הניצחון שאתה מאבד בטעויות בלי טקטיקה מהירה (תוכניות, רגלים, בטיחות ה⟦0⟧, וריאנטים ארוכים), מול מה שהוא מאבד באותה דרך. משחק נספר כשאחד מכם איבד ⟦1⟧ או יותר.',
  'The winning chances you lose on your moves in the endgame, against what he loses on his. A game counts when each of you made ⟦0⟧ or more endgame moves and one of you lost ⟦1⟧ or more.':
    'סיכויי הניצחון שאתה מאבד במסעים שלך בסיום, מול מה שהוא מאבד בשלו. משחק נספר כשכל אחד מכם עשה ⟦0⟧ מסעי סיום או יותר ואחד מכם איבד ⟦1⟧ או יותר.',
  'The winning chances you lose on moves made with little time left (under ⟦0⟧ minutes in a ⟦1⟧-minute game), against what he loses with little time. A loss on time counts as ⟦2⟧. A game counts when one of you lost ⟦3⟧ or more.':
    'סיכויי הניצחון שאתה מאבד במסעים שנעשו כשנשאר מעט זמן (פחות מ־⟦0⟧ דקות במשחק של ⟦1⟧ דקות), מול מה שהוא מאבד עם מעט זמן. הפסד בזמן נספר כ־⟦2⟧. משחק נספר כשאחד מכם איבד ⟦3⟧ או יותר.',
  'The games where you had ⟦0⟧ or more winning chances before two of your moves, and how many of them you won. It is a plain rate: the only reference in your games would be his conversions against you, and those include your own defence.':
    'המשחקים שבהם היו לך ⟦0⟧ או יותר סיכויי ניצחון לפני שניים מהמסעים שלך, ובכמה מהם ניצחת. זה שיעור פשוט: ההשוואה היחידה במשחקים שלך הייתה המימושים שלו נגדך, ובהם נכללת גם ההגנה שלך.',
  'The gap is how much better or worse you did in those duels than your rating predicted, game by game: ⟦0⟧ is your level.':
    'הפער הוא בכמה טוב או גרוע יותר הצלחת בדו־קרבות האלה ממה שהדירוג שלך צפה, משחק אחרי משחק: ⟦0⟧ זו הרמה שלך.',
  // what trains each (the drills' own names the app did not have)
  'Everything you train': 'כל מה שאתה מתאמן עליו', 'Move cards': 'כרטיסי מסעים', 'New moves': 'מסעים חדשים', 'Surprises': 'הפתעות', 'Puzzles you missed': 'חידות שפספסת',
  'Find his reply': 'מצא את התשובה שלו', 'Long lines': 'וריאנטים ארוכים', 'Positional play lessons': 'שיעורי משחק עמדתי', 'Pawn structure lessons': 'שיעורי מבנה רגלים', 'Master games': 'משחקי מאסטרים',
  'Your endgames': 'הסיומים שלך', 'Rook endings': 'סיומי צריחים', 'Hold the win': 'שמור על הניצחון', 'Boss of the day': 'הבוס של היום', 'Puzzle Rush': 'מרוץ חידות',
  'Puzzle rating': 'דירוג החידות', 'Is it safe? rating': 'הדירוג ב"האם זה בטוח?"', 'Calculation rating': 'דירוג החישוב', 'Punish his mistake rating': 'הדירוג ב"להעניש את הטעות שלו"',
  // how a thrown win went
  'a tactic against you': 'טקטיקה נגדך', 'a loose piece': 'כלי תלוי', 'an ignored threat': 'איום שהתעלמת ממנו', 'a missed win': 'ניצחון שפספסת', 'a miscount': 'טעות בספירה',
  'a slip': 'טעות קטנה', 'a positional mistake': 'טעות עמדתית', 'an endgame mistake': 'טעות בסיום', 'no single move': 'בלי מסע אחד בולט',
  // the insights without a name in them
  '⟦0⟧ of your ⟦1⟧ thrown wins in the last ⟦2⟧ weeks went at one tactical moment (a tactic, a loose piece, an ignored threat, a missed win or a miscount); ⟦3⟧ at a quiet move.':
    '⟦0⟧ מתוך ⟦1⟧ הניצחונות שהלכו לך ב־⟦2⟧ השבועות האחרונים הלכו ברגע טקטי אחד (טקטיקה, כלי תלוי, איום שהתעלמת ממנו, ניצחון שפספסת או טעות בספירה); ⟦3⟧ במסע שקט.',
  '⟦0⟧ of your ⟦1⟧ thrown wins in the last ⟦2⟧ weeks went at a quiet move; ⟦3⟧ at one tactical moment.':
    '⟦0⟧ מתוך ⟦1⟧ הניצחונות שהלכו לך ב־⟦2⟧ השבועות האחרונים הלכו במסע שקט; ⟦3⟧ ברגע טקטי אחד.',
  'You blunder ⟦0⟧ times as often with under a minute on your clock: ⟦1⟧ blunders in ⟦2⟧ moves from ⟦3⟧ games, against ⟦4⟧ per ⟦5⟧ moves with more time (last ⟦6⟧ weeks).':
    'אתה טועה טעות גסה פי ⟦0⟧ יותר כשנשארה לך פחות מדקה בשעון: ⟦1⟧ טעויות גסות ב־⟦2⟧ מסעים מ־⟦3⟧ משחקים, מול ⟦4⟧ לכל ⟦5⟧ מסעים כשיש יותר זמן (⟦6⟧ השבועות האחרונים).',
  'You blunder ⟦0⟧ times as often with little time on your clock: ⟦1⟧ blunders in ⟦2⟧ moves from ⟦3⟧ games, against ⟦4⟧ per ⟦5⟧ moves with more time (last ⟦6⟧ weeks).':
    'אתה טועה טעות גסה פי ⟦0⟧ יותר כשנשאר לך מעט זמן בשעון: ⟦1⟧ טעויות גסות ב־⟦2⟧ מסעים מ־⟦3⟧ משחקים, מול ⟦4⟧ לכל ⟦5⟧ מסעים כשיש יותר זמן (⟦6⟧ השבועות האחרונים).',
  // the Skills page: a rating, a trend, the moments, one action per skill
  'Your rating is ⟦0⟧. Each skill is your rating plus how you did in that part of the game against your opponents, from your last ⟦1⟧ weeks.':
    'הדירוג שלך הוא ⟦0⟧. כל כישור הוא הדירוג שלך ועוד איך הלך לך באותו חלק של המשחק מול היריבים שלך, ב־⟦1⟧ השבועות האחרונים.',
  'It needs ⟦0⟧ games with this skill in them; so far ⟦1⟧.': 'צריך ⟦0⟧ משחקים שהכישור הזה מופיע בהם; עד עכשיו יש ⟦1⟧.',
  'Solid estimate': 'הערכה יציבה', 'Fair estimate': 'הערכה סבירה', 'Rough estimate': 'הערכה גסה',
  'Up ⟦0⟧ in the last ⟦1⟧ weeks': 'עלייה של ⟦0⟧ ב־⟦1⟧ השבועות האחרונים', 'Down ⟦0⟧ in the last ⟦1⟧ weeks': 'ירידה של ⟦0⟧ ב־⟦1⟧ השבועות האחרונים',
  'Steady over the last ⟦0⟧ weeks': 'יציב ב־⟦0⟧ השבועות האחרונים',
  'Up ⟦0⟧ points in the last ⟦1⟧ weeks': 'עלייה של ⟦0⟧ נקודות ב־⟦1⟧ השבועות האחרונים', 'Down ⟦0⟧ points in the last ⟦1⟧ weeks': 'ירידה של ⟦0⟧ נקודות ב־⟦1⟧ השבועות האחרונים',
  'That is within the margin of error.': 'זה בתוך טווח הטעות.', 'The trend needs two weeks of games with this skill.': 'המגמה צריכה שני שבועות של משחקים עם הכישור הזה.',
  'Your rating rose ⟦0⟧ in the same time.': 'הדירוג שלך עלה ב־⟦0⟧ באותו זמן.', 'Your rating fell ⟦0⟧ in the same time.': 'הדירוג שלך ירד ב־⟦0⟧ באותו זמן.',
  'Against your own rating this skill gained ⟦0⟧.': 'ביחס לדירוג שלך הכישור הזה עלה ב־⟦0⟧.', 'Against your own rating this skill lost ⟦0⟧.': 'ביחס לדירוג שלך הכישור הזה ירד ב־⟦0⟧.',
  'Where it cost you': 'איפה זה עלה לך', 'No costly moments in the last ⟦0⟧ weeks.': 'אין רגעים יקרים ב־⟦0⟧ השבועות האחרונים.',
  'Your biggest losses in this part of the game over the last ⟦0⟧ weeks. Tap one to open it in the review.': 'ההפסדים הגדולים שלך בחלק הזה של המשחק ב־⟦0⟧ השבועות האחרונים. תלחץ על אחד כדי לפתוח אותו בסקירה.',
  'Won positions that slipped away over the last ⟦0⟧ weeks. Tap one to open it in the review.': 'עמדות מנצחות שהלכו לך ב־⟦0⟧ השבועות האחרונים. תלחץ על אחת כדי לפתוח אותה בסקירה.',
  'Better was ⟦0⟧': 'עדיף היה ⟦0⟧', 'lost ⟦0⟧ of your winning chances': 'איבד ⟦0⟧ מסיכויי הניצחון שלך', 'with ⟦0⟧ seconds left on your clock': 'כשנשארו לך ⟦0⟧ שניות בשעון',
  'This move gave away winning chances.': 'המסע הזה ויתר על סיכויי ניצחון.',
  'Train this': 'התאמן על זה', 'Trains:': 'מאמן:', "Today's plan gives it ⟦0⟧ min": 'התוכנית של היום נותנת לזה ⟦0⟧ דקות', "Not in today's plan": 'לא בתוכנית של היום',
  'The full picture': 'התמונה המלאה', 'What does this mean?': 'מה זה אומר?', 'Show the moments and the training': 'הצג את הרגעים ואת האימון',
  'How you play the first ⟦0⟧ moves.': 'איך אתה משחק ב־⟦0⟧ המסעים הראשונים.', 'Spotting tactics and not walking into them.': 'לזהות טקטיקות ולא ליפול בהן.',
  'Seeing what he is up to and keeping your pieces safe.': 'לראות מה הוא זומם ולשמור על הכלים שלך.', 'Whether your captures and trades work out.': 'האם הלקיחות וההחלפות שלך מצליחות.',
  'The quiet moves: plans and pawns.': 'המסעים השקטים: תוכניות ורגלים.', 'How you play once most pieces are off.': 'איך אתה משחק כשרוב הכלים כבר ירדו מהלוח.',
  'Winning the games where you were clearly winning.': 'לנצח את המשחקים שבהם היית בבירור מנצח.', 'How you play when the clock is low.': 'איך אתה משחק כשהשעון נמוך.',
  'an early slip': 'טעות קטנה מוקדמת', 'a tactic': 'טקטיקה', 'a threat': 'איום', 'a positional slip': 'טעות עמדתית קטנה', 'an endgame slip': 'טעות קטנה בסיום', 'a slip on the clock': 'טעות בלחץ זמן', 'a thrown win': 'ניצחון שהלך',
};
// the sentences with a skill's name in them: fell / rose (the two halves, each below or above), low, high; colour; the book of each tree
for (const [id, he] of Object.entries(HE_SKILL_NAMES)) {
  const en = SKILL_NAMES[id];
  if (id === 'all' || id === 'converting') continue;
  for (const a of ['b', 'a']) for (const b of ['b', 'a'])
    HE_SKILLS[`${en}: ${lvlEn(a, '⟦0⟧')} in the last ⟦1⟧ weeks; in the ⟦2⟧ weeks before, ${lvlEn(b, '⟦3⟧')}.`] = `${he}: ${lvl(a, '⟦0⟧')} ב־⟦1⟧ השבועות האחרונים; ב־⟦2⟧ השבועות שלפני כן, ${lvl(b, '⟦3⟧')}.`;
  HE_SKILLS[`${en}: you are below your level here, ⟦0⟧ below (±⟦1⟧) over ⟦2⟧ games in the last ⟦3⟧ weeks, and it was low the week before too.`] = `${he}: כאן אתה מתחת לרמה שלך, ⟦0⟧ מתחת (±⟦1⟧) ב־⟦2⟧ משחקים ב־⟦3⟧ השבועות האחרונים, וגם בשבוע שלפני כן זה היה נמוך.`;
  HE_SKILLS[`${en}: you are above your level here, ⟦0⟧ above (±⟦1⟧) over ⟦2⟧ games in the last ⟦3⟧ weeks, and it was high the week before too.`] = `${he}: כאן אתה מעל הרמה שלך, ⟦0⟧ מעל (±⟦1⟧) ב־⟦2⟧ משחקים ב־⟦3⟧ השבועות האחרונים, וגם בשבוע שלפני כן זה היה גבוה.`;
}
for (const a of ['b', 'a']) for (const b of ['b', 'a'])
  HE_SKILLS[`As Black you played about ${lvlEn(a, '⟦0⟧')}, as White about ${lvlEn(b, '⟦1⟧')} (last ⟦2⟧ weeks).`] = `בשחור שיחקת בערך ${lvl(a, '⟦0⟧')}, בלבן בערך ${lvl(b, '⟦1⟧')} (⟦2⟧ השבועות האחרונים).`;
const BOOK_HE = { 'Caro-Kann': 'בקארו-קאן', Dragon: 'בדרקון', 'Grünfeld': 'בגרינפלד', 'Open Sicilian': 'בסיציליאנית הפתוחה', 'Evans Gambit': 'בגמביט אוונס', 'Vienna Gambit': 'בגמביט וינאי' };
for (const [en, he] of Object.entries(BOOK_HE))
  HE_SKILLS[`In ⟦0⟧ of your last ⟦1⟧ ${en} games you left the moves you have learned before he left them, on move ⟦2⟧ on average.`] = `ב־⟦0⟧ מתוך ⟦1⟧ המשחקים האחרונים שלך ${he} יצאת מהמסעים שלמדת לפני שהוא יצא מהם, בממוצע במסע ⟦2⟧.`;
// 1.e4 and 1.d4 are moves (masked)
HE_SKILLS['In ⟦0⟧ of your last ⟦1⟧ ⟦2⟧ games you left the moves you have learned before he left them, on move ⟦3⟧ on average.'] = 'ב־⟦0⟧ מתוך ⟦1⟧ המשחקים האחרונים שלך עם ⟦2⟧ יצאת מהמסעים שלמדת לפני שהוא יצא מהם, בממוצע במסע ⟦3⟧.';
