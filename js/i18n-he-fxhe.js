// Hebrew for the bug hunt of 2026-12-17 (Hebrew, RTL and layout lane): the learn flow, the coach game and Play on, Board vision, Rush, the intro, Me, the weekly report,
// the Train tiles and every sentence that names an opponent or a date. Keys are the English with moves, numbers, piece names, opponents' names and short dates as ⟦n⟧ (mask() in i18n.js).
const YOU = {   // the villains' "you" sentences (Me, the weekly report) and their "what" lines (the intro)
  'You leave a piece where it can be taken': 'אתה משאיר כלי במקום שאפשר לקחת אותו',
  "You don't save a piece that is already attacked": 'אתה לא מציל כלי שכבר מותקף',
  'You take where the swap loses material': 'אתה לוקח כשההחלפה מפסידה חומר',
  'You make an even trade that gives your edge away': 'אתה עושה החלפה שווה שמוותרת על היתרון שלך',
  'You walk into a fork, check or mating attack': 'אתה נופל למזלג, לשח או להתקפת מט',
  "You miss a win of material, or don't punish his blunder": 'אתה מפספס זכייה בחומר, או לא מעניש על הטעות של היריב',
  'You let a winning position slip': 'אתה נותן לעמדה מנצחת לחמוק',
  'You go wrong in the endgame': 'אתה טועה בסיום',
  "You don't see the threat on the board": 'אתה לא רואה את האיום שעל הלוח', // His threats' villain (js/thrtext.js villainYou)
};
const WHAT = {
  'leaves a piece where it can be taken': 'משאיר כלי במקום שאפשר לקחת אותו',
  "doesn't answer a piece that is already attacked": 'לא מגיב לכלי שכבר מותקף',
  'takes where the swap loses material': 'לוקח כשההחלפה מפסידה חומר',
  'makes an even trade that gives the edge away': 'עושה החלפה שווה שמוותרת על היתרון',
  'walks into a fork, check or mating attack': 'נופל למזלג, לשח או להתקפת מט',
  "misses a win of material or doesn't punish a blunder": 'מפספס זכייה בחומר או לא מעניש על טעות גסה',
  'lets a winning position slip': 'נותן לעמדה מנצחת לחמוק',
  'goes wrong in the endgame': 'טועה בסיום',
};
const MOTIFS = { forks: 'מזלגות', 'discovered attacks': 'התקפות נגלות', 'mating attacks': 'התקפות מט', tactics: 'טקטיקות' };
export const HE_FXHE = {
  // ---- Train tiles, XP, Scout ----
  'Move freely, the coach explains': 'זוז בחופשיות, המאמן מסביר',
  'Weak-spot puzzles': 'חידות לנקודות החולשה',
  'Forks, pins, mates…': 'מזלגות, ריתוקים, מטים…',
  '⟦0⟧ min, ⟦1⟧ min or Survival': '⟦0⟧ דקות, ⟦1⟧ דקות או הישרדות',
  'Safe': 'בטוח',
  'Back on schedule': 'חזרה ללוח הזמנים',
  'Scouted before': 'נסרקו בעבר',
  'Best ⟦0⟧': 'שיא ⟦0⟧',
  '⟦0⟧ XP': '⟦0⟧ נק׳ ניסיון', 'Level ⟦0⟧! +⟦1⟧ XP': 'רמה ⟦0⟧! +⟦1⟧ נק׳ ניסיון',
  'Block the square in front of the ⟦0⟧ with a ⟦1⟧, trade pieces (minor pieces first), then win the ⟦2⟧ in the endgame. The fewer pieces, the weaker the ⟦3⟧.':
    'תחסום את המשבצת שלפני ה⟦0⟧ עם ⟦1⟧, תחליף כלים (קודם הכלים הקלים), ואז תנצח את ה⟦2⟧ בסיום. ככל שיש פחות כלים, ה⟦3⟧ חלש יותר.',
  // ---- Me and the weekly report ----
  '⟦0⟧ times in your last ⟦1⟧ games he had a tactic against you.': '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך הייתה לו טקטיקה נגדך.',
  '⟦0⟧ times in your last ⟦1⟧ games a winning position slipped away.': '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך עמדה מנצחת חמקה.',
  '⟦0⟧ times in your last ⟦1⟧ games you left a piece where it could be taken.': '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך השארת כלי במקום שאפשר היה לקחת אותו.',
  "⟦0⟧ times in your last ⟦1⟧ games a piece was already attacked and you didn't save it.": '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך כלי כבר היה מותקף ולא הצלת אותו.',
  "⟦0⟧ times in your last ⟦1⟧ games you missed a win of material or didn't punish his blunder.": '⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך פספסת זכייה בחומר או לא הענשת אותו על הטעות הגסה שלו.',
  '⟦0⟧ of your mistakes in your last ⟦1⟧ games came in the endgame.': '⟦0⟧ מהטעויות שלך ב־⟦1⟧ המשחקים האחרונים הגיעו בסיום.',
  '⟦0⟧ of your ⟦1⟧ blunders came after less than ⟦2⟧ seconds of thought.': '⟦0⟧ מתוך ⟦1⟧ הטעויות הגסות שלך הגיעו אחרי פחות מ־⟦2⟧ שניות של מחשבה.',
  '⟦0⟧ of your ⟦1⟧ blunders came with under ⟦2⟧ minutes on your clock.': '⟦0⟧ מתוך ⟦1⟧ הטעויות הגסות שלך הגיעו עם פחות מ־⟦2⟧ דקות בשעון.',
  'You scored ⟦0⟧ in your last ⟦1⟧ games after ⟦2⟧.': 'השגת ⟦0⟧ ב־⟦1⟧ המשחקים האחרונים שלך אחרי ⟦2⟧.',
  "Keep the routine: Today's plan every day, and review every loss before the next game.": 'תמשיך בשגרה: התוכנית להיום בכל יום, וסקירה של כל הפסד לפני המשחק הבא.',
  // ---- the intro ----
  'Your games, analyzed move by move': 'המשחקים שלך, מנותחים מסע אחרי מסע',
  '⟦0⟧ games in ⟦1⟧ days': '⟦0⟧ משחקים ב־⟦1⟧ ימים',
  '⟦0⟧ games in one day': '⟦0⟧ משחקים ביום אחד',
  'clear blunders a game': 'טעויות גסות ברורות למשחק',
  'points in games started right after a loss (by rating you should have scored about ⟦0⟧)': 'נקודות במשחקים שהתחילו מיד אחרי הפסד (לפי הדירוג היית אמור לצבור בערך ⟦0⟧)',
  'points with the old ⟦0⟧ Scandinavian': 'נקודות עם הסקנדינבית הישנה ⟦0⟧',
  'This app trains exactly these things, using your own games.': 'האפליקציה הזאת מאמנת בדיוק את הדברים האלה, על סמך המשחקים שלך.',
  'Meet your villains': 'הכר את הנבלים שלך',
  'Your villains': 'הנבלים שלך',
  'Each is a mistake you keep making. Their meters move every time new games come in, and a villain retires after a week without showing up in your games.': 'כל אחד מהם הוא טעות שאתה ממשיך לעשות. המדדים שלהם זזים בכל פעם שנכנסים משחקים חדשים, ונבל פורש אחרי שבוע שבו הוא לא הופיע במשחקים שלך.',
  '⟦0⟧ time': 'פעם אחת',
  '⟦0⟧ times': '⟦0⟧ פעמים',
  'Fix your most painful one': 'תקן את הכואב ביותר',
  'Your most painful game': 'המשחק הכי כואב שלך',
  "Against ⟦0⟧ on ⟦1⟧ you reached ⟦2⟧ winning chances, and didn't win. Here's the moment it turned.": 'נגד ⟦0⟧ ב־⟦1⟧ הגעת ל־⟦2⟧ סיכויי ניצחון, ולא ניצחת. הנה הרגע שבו זה התהפך.',
  'Try to fix it': 'נסה לתקן את זה',
  'Your first trophy': 'הגביע הראשון שלך',
  'Your best find so far:': 'המציאה הכי טובה שלך עד כה:',
  'From now on: play up to ⟦0⟧ rapid games a day, import them here, and review each loss before your next game.': 'מעכשיו: תשחק עד ⟦0⟧ משחקי ראפיד ביום, תייבא אותם לכאן, ותסקור כל הפסד לפני המשחק הבא.',
  'Start training': 'התחל להתאמן',
  // ---- opponents and dates in the top bars and lists ----
  'vs ⟦0⟧': 'נגד ⟦0⟧', 'vs ⟦0⟧ (⟦1⟧)': 'נגד ⟦0⟧ (⟦1⟧)', 'vs ⟦0⟧, ⟦1⟧': 'נגד ⟦0⟧, ⟦1⟧',
  'Against ⟦0⟧': 'נגד ⟦0⟧', 'Against ⟦0⟧, ⟦1⟧': 'נגד ⟦0⟧, ⟦1⟧',
  'From your game against ⟦0⟧': 'מהמשחק שלך נגד ⟦0⟧',
  'Your game against ⟦0⟧, ⟦1⟧': 'המשחק שלך נגד ⟦0⟧, ⟦1⟧',
  'Your game against ⟦0⟧, move ⟦1⟧. Find the best move.': 'המשחק שלך נגד ⟦0⟧, מסע ⟦1⟧. תמצא את המסע הכי טוב.',
  'Your game against ⟦0⟧, move ⟦1⟧': 'המשחק שלך נגד ⟦0⟧, מסע ⟦1⟧',
  'Last game in the app: ⟦0⟧, ⟦1⟧. Games you already have are skipped.': 'המשחק האחרון באפליקציה: ⟦0⟧, ⟦1⟧. משחקים שכבר יש לך לא ייובאו שוב.',
  'Games you already have are skipped.': 'משחקים שכבר יש לך לא ייובאו שוב.',
  '⟦0⟧ · open its review': '⟦0⟧ · פתח את הסקירה',
  'You play White': 'אתה משחק לבן', 'You play Black': 'אתה משחק שחור',
  'Coached · engine about ⟦0⟧': 'עם מאמן · מנוע ברמה של כ־⟦0⟧', 'Exam · engine about ⟦0⟧': 'מבחן · מנוע ברמה של כ־⟦0⟧',
  'Play on · You are White. The engine plays Black.': 'המשך לשחק · אתה הלבן. המנוע משחק שחור.',
  'Play on · You are Black. The engine plays White.': 'המשך לשחק · אתה השחור. המנוע משחק לבן.',
  // ---- Play the coach and Play on ----
  'Your move: this is in your repertoire.': 'המסע שלך: זה בתוך הרפרטואר שלך.',
  'Your move: you know this line.': 'המסע שלך: אתה מכיר את הווריאנט הזה.',
  'Out of your repertoire': 'מחוץ לרפרטואר שלך',
  'Your move. The engine plays at about ⟦0⟧.': 'המסע שלך. המנוע משחק ברמה של כ־⟦0⟧.',
  'Resign…': 'כניעה…',
  'Keep my move': 'השאר את המסע שלי',
  'Play the book move': 'שחק את המסע התיאורטי',
  'Why ⟦0⟧': 'למה ⟦0⟧',
  "Why ⟦0⟧ doesn't work": 'למה ⟦0⟧ לא עובד',
  'Try another move': 'נסה מסע אחר',
  'Back to the position': 'חזרה לעמדה',
  'Blunder check: ⟦0⟧': 'בדיקת טעויות: ⟦0⟧',
  'After your move, can he win something? Tap the piece of yours he can take or win, or tap Safe.': 'אחרי המסע שלך, האם הוא יכול להרוויח משהו? תלחץ על הכלי שלך שהוא יכול לקחת או להרוויח, או תלחץ על "בטוח".',
  'Blunder: one retry': 'טעות גסה: ניסיון אחד נוסף',
  'Mistake: one retry': 'טעות: ניסיון אחד נוסף',
  'Your game, played on from here': 'המשחק שלך, ממשיך מכאן',
  'The engine did not answer.': 'המנוע לא ענה.',
  'From your line "': 'מהווריאנט שלך "',
  '" (not learned yet: it is in your tree).': '" (עוד לא נלמד: הוא בעץ שלך).',
  'From "': 'מתוך "',
  'It is the move of your repertoire line.': 'זה המסע של הווריאנט ברפרטואר שלך.',
  // ---- learning a line ----
  'Step ⟦0⟧ of ⟦1⟧: play it from memory.': 'שלב ⟦0⟧ מתוך ⟦1⟧: תשחק אותו מהזיכרון.',
  'Step ⟦0⟧ of ⟦1⟧: the plan.': 'שלב ⟦0⟧ מתוך ⟦1⟧: התוכנית.',
  'Now play it again.': 'עכשיו תשחק אותו שוב.',
  'From memory: ⟦0⟧ of ⟦1⟧ clean in a row.': 'מהזיכרון: ⟦0⟧ מתוך ⟦1⟧ נקיים ברצף.',
  'Step ⟦0⟧ of ⟦1⟧: the ones you missed.': 'שלב ⟦0⟧ מתוך ⟦1⟧: מה שפספסת.',
  'Step ⟦0⟧ of ⟦1⟧: the last run.': 'שלב ⟦0⟧ מתוך ⟦1⟧: המעבר האחרון.',
  'Now only the move you missed.': 'עכשיו רק המסע שפספסת.',
  'Now only the ⟦0⟧ moves you missed.': 'עכשיו רק ⟦0⟧ המסעים שפספסת.',
  'One last run, then the plan.': 'עוד מעבר אחרון, ואז התוכנית.',
  'The moves you missed will be asked more often.': 'את המסעים שפספסת תראה לעיתים קרובות יותר.',
  'The move you missed will be asked more often.': 'את המסע שפספסת תראה לעיתים קרובות יותר.',
  'You got it.': 'הצלחת.',
  'Also good. Your line plays another move here.': 'גם זה מסע טוב. בווריאנט שלך משחקים כאן מסע אחר.',
  'Also good. Now play the move of your line.': 'גם זה מסע טוב. עכשיו תשחק את המסע של הווריאנט שלך.',
  'Playable, but he can take on ⟦0⟧. Now play the move of your line.': 'אפשר לשחק את זה, אבל הוא יכול לקחת ב־⟦0⟧. עכשיו תשחק את המסע של הווריאנט שלך.',
  'But ⟦0⟧ is stronger.': 'אבל ⟦0⟧ חזק יותר.',
  'Start again': 'להתחיל מההתחלה',
  'Clean! ⟦0⟧ of ⟦1⟧ in a row.': 'נקי! ⟦0⟧ מתוך ⟦1⟧ ברצף.',
  'Clean from memory!': 'נקי מהזיכרון!',
  'Check the plan': 'בדוק את התוכנית',
  'Try another answer.': 'תנסה תשובה אחרת.',
  'Not this one. The move is ⟦0⟧.': 'לא זה. המסע הוא ⟦0⟧.',
  'The right move is ⟦0⟧.': 'המסע הנכון הוא ⟦0⟧.',
  // ---- Board vision, Rush, Spar, Master games ----
  'Tap ⟦0⟧ (you are White)': 'תלחץ על ⟦0⟧ (אתה הלבן)', 'Tap ⟦0⟧ (you are Black)': 'תלחץ על ⟦0⟧ (אתה השחור)',
  'Score ⟦0⟧': 'ניקוד ⟦0⟧', 'White to move': 'הלבן לשחק', 'Black to move': 'השחור לשחק', '⟦0⟧ solved': '⟦0⟧ נפתרו',
  '✓ Another winning move': '✓ עוד מסע מנצח',
  'You are White. Play your line.': 'אתה הלבן. תשחק את הווריאנט שלך.', 'You are Black. Play your line.': 'אתה השחור. תשחק את הווריאנט שלך.',
  'Not ⟦0⟧. Your line: ⟦1⟧.': 'לא ⟦0⟧. הווריאנט שלך: ⟦1⟧.',
  'Play it and go on': 'שחק אותו והמשך',
  '⟦0⟧ key moments left. Step through, or jump to the next question.': '⟦0⟧ רגעים חשובים נשארו. עבור עליהם, או דלג לשאלה הבאה.',
  'No more key moments. Step through to the end.': 'אין עוד רגעים חשובים. תעבור על המשחק עד הסוף.',
  'To the end': 'לסוף',
  'The plan in this structure': 'התוכנית במבנה הזה',
  'Next question': 'השאלה הבאה',
  // ---- Board vision, Rush, villain drills ----
  '⟦0⟧: light or dark?': '⟦0⟧: בהירה או כהה?',
  '✕ ⟦0⟧ is dark': '✕ ⟦0⟧ היא כהה', '✕ ⟦0⟧ is light': '✕ ⟦0⟧ היא בהירה',
  '✕ That was ⟦0⟧': '✕ זו הייתה ⟦0⟧',
  'Knight from ⟦0⟧ to ⟦1⟧: how many moves?': 'פרש מ־⟦0⟧ אל ⟦1⟧: כמה מסעים?',
  '✕ It takes ⟦0⟧': '✕ זה לוקח ⟦0⟧',
  'Tap every ⟦0⟧, ⟦1⟧, ⟦2⟧ or ⟦3⟧ (both colours) that nothing defends. Then Check.': 'תלחץ על כל ⟦0⟧, ⟦1⟧, ⟦2⟧ או ⟦3⟧ (משני הצבעים) שאף כלי לא מגן עליהם. אחר כך תלחץ על "בדוק".',
  '⟦0⟧ right': '⟦0⟧ נכונות',
  '⟦0⟧ right, ⟦1⟧ wrong': '⟦0⟧ נכונות, ⟦1⟧ שגויות',
  'New best!': 'שיא חדש!',
  'You ended the run.': 'סיימת את הריצה.',
  'You ended the run. Your best: ⟦0⟧.': 'סיימת את הריצה. השיא שלך: ⟦0⟧.',
  "These puzzles come from other players' games. Positions from your own games are in Missed positions.": 'החידות האלה מגיעות ממשחקים של שחקנים אחרים. עמדות מהמשחקים שלך נמצאות ב"עמדות שפספסת".',
  // ---- master games ----
  'Find the move. Think about the plan of this structure.': 'תמצא את המסע. תחשוב על התוכנית של המבנה הזה.',
  // ---- the coach game ----
  'You resigned.': 'נכנעת.',
  'Checkmate! You won.': 'מט! ניצחת.',
  'Checkmate. He won this one.': 'מט. הוא ניצח הפעם.',
  'Stalemate: a draw.': 'פט: תיקו.',
  'Draw by repetition.': 'תיקו בחזרה על עמדות.',
  'Draw.': 'תיקו.',
  'You lost on time.': 'הפסדת בזמן.',
  // ---- lessons hub ----
  'Endgame lessons': 'שיעורי סיומים',
  'Win or hold against the engine': 'נצח או החזק נגד המנוע',
  "Guess the master's move": 'נחש את המסע של האמן',
  // ---- Your endgames, the rush miss line ----
  '✕ The move was ⟦0⟧': '✕ המסע היה ⟦0⟧',
  'Move ⟦0⟧: about equal here. Hold at least the draw for ⟦1⟧ moves.': 'מסע ⟦0⟧: העמדה שקולה בערך. תחזיק לפחות תיקו במשך ⟦1⟧ מסעים.',
  'Move ⟦0⟧: you had ⟦1⟧ here. Win it: reach +⟦2⟧ or mate.': 'מסע ⟦0⟧: היה לך ⟦1⟧ כאן. תנצח את זה: תגיע ל־+⟦2⟧ או למט.',
  'In the game you played ⟦0⟧ here (⟦1⟧ → ⟦2⟧).': 'במשחק שיחקת ⟦0⟧ כאן (\u2066⟦1⟧ → ⟦2⟧\u2069).',
  'Checking your move…': 'בודק את המסע שלך…',
  // ---- the second profile's opening names ----
  'Italian, ⟦0⟧ Sicilian, Classical Caro': 'איטלקית, ⟦0⟧ סיציליאנית, קארו קלאסי',
  'Italian, ⟦0⟧ Sicilian, Classical Caro · you play White': 'איטלקית, ⟦0⟧ סיציליאנית, קארו קלאסי · אתה משחק לבן',
  'Grunfeld and the rest': 'גרינפלד והשאר',
  'Scandinavian (⟦0⟧)': 'סקנדינבית (⟦0⟧)',
  'Your answer to ⟦0⟧: Portuguese and Icelandic': 'התשובה שלך ל־⟦0⟧: פורטוגזית ואיסלנדית',
  'Classical: ⟦0⟧': 'קלאסי: ⟦0⟧',
};
// "Focus next week" and the villain lines, for every villain
for (const [en, he] of Object.entries(YOU)) {
  HE_FXHE[`${en}. ⟦0⟧ in the last ⟦1⟧ days: ⟦2⟧ a game, ⟦3⟧ before that.`] = `${he}. ⟦0⟧ ב־⟦1⟧ הימים האחרונים: ⟦2⟧ למשחק, ⟦3⟧ לפני כן.`;
  HE_FXHE[`${en}. Do its villain drill every day, and the "Find his reply" drill.`] = `${he}. תעשה את תרגיל הנבל שלו כל יום, ואת התרגיל "מצא את התשובה שלו".`;
}
for (const [en, he] of Object.entries(WHAT)) HE_FXHE[en] = he;
for (const [en, he] of Object.entries(MOTIFS)) HE_FXHE[`⟦0⟧ times in your last ⟦1⟧ games he had a tactic against you, ⟦2⟧ of them ${en}.`] = `⟦0⟧ פעמים ב־⟦1⟧ המשחקים האחרונים שלך הייתה לו טקטיקה נגדך, ⟦2⟧ מהן ${he}.`;
// the learn flow names his colour: "White played 1.e4. Play c5 (green arrow)."
for (const [c, hc] of [['White', 'הלבן'], ['Black', 'השחור']]) {
  HE_FXHE[`${c} played ⟦0⟧. Play ⟦1⟧ (green arrow).`] = `${hc} שיחק ⟦0⟧. תשחק ⟦1⟧ (החץ הירוק).`;
  HE_FXHE[`${c} played ⟦0⟧. Your move.`] = `${hc} שיחק ⟦0⟧. המסע שלך.`;
  HE_FXHE[`${c} played ⟦0⟧. Your move: you know this part already.`] = `${hc} שיחק ⟦0⟧. המסע שלך: אתה כבר מכיר את החלק הזה.`;
}

// Board vision "Count the attackers": the piece is named by its Hebrew word (a placeholder) or "piece"
for (const [c, hc] of [['white', 'לבנים'], ['black', 'שחורים']]) {
  for (const [what, name] of [['⟦0⟧', 'ה⟦0⟧'], ['piece', 'כלי']]) {
    HE_FXHE[`How many ${c} pieces attack the ${what} on ⟦${what === 'piece' ? 0 : 1}⟧?`] = `כמה כלים ${hc} תוקפים את ${name} ב־⟦${what === 'piece' ? 0 : 1}⟧?`;
    HE_FXHE[`How many ${c} pieces defend the ${what} on ⟦${what === 'piece' ? 0 : 1}⟧?`] = `כמה כלים ${hc} מגינים על ${name} ב־⟦${what === 'piece' ? 0 : 1}⟧?`;
  }
}

// the model games name the master: "Move 16: what did Capablanca play?"
for (const who of ["Botvinnik","Kasparov","Capablanca","Petrosian","Alekhine","Fischer"]) {
  HE_FXHE[`Move ⟦0⟧: what did ${who} play?`] = `מסע ⟦0⟧: מה שיחק ${who}?`;
  HE_FXHE[`${who} played ⟦0⟧.`] = `${who} שיחק ⟦0⟧.`;
  HE_FXHE[`Good, that works too. ${who} played ⟦0⟧.`] = `טוב, גם זה עובד. ${who} שיחק ⟦0⟧.`;
}
HE_FXHE['Game over: ⟦0⟧-⟦1⟧.'] = 'המשחק נגמר: ⟦0⟧-⟦1⟧.';
// "Na6 isn't your line. Here you play Nf6 or Nc6." (one to four book moves)
for (let n = 1; n <= 4; n++) {
  const en = Array.from({ length: n }, (_, i) => `⟦${i + 1}⟧`).join(' or '), he = Array.from({ length: n }, (_, i) => `⟦${i + 1}⟧`).join(' או ');
  HE_FXHE[`⟦0⟧ isn't your line. Here you play ${en}.`] = `⟦0⟧ לא נמצא בווריאנט שלך. כאן אתה משחק ${he}.`;
}

// A line that starts at move 1: your own first move has no move of his before it
HE_FXHE['Play ⟦0⟧ (green arrow).'] = 'תשחק ⟦0⟧ (החץ הירוק).';
// the coach teaches a new line in the game (docs/specs/2026-12-29-coach-teaches.md)
Object.assign(HE_FXHE, {
  'New move: ⟦0⟧.': 'מסע חדש: ⟦0⟧.',
  'Line learned:': 'למדת וריאנט:',
  'Its new moves are due for review within ⟦0⟧ minutes.': 'המסעים החדשים שלו יגיעו לחזרה בתוך ⟦0⟧ דקות.',
  'Lines learned in this game:': 'וריאנטים שלמדת במשחק הזה:',
  'Show me a move': 'הראה לי מסע', 'Best move: ⟦0⟧.': 'המסע הטוב ביותר: ⟦0⟧.',
});
// "Your games" on a tree page: up to four moves of your opponents' that the tree has no line for, each with its game count when over one
for (let n = 1; n <= 4; n++) {
  for (let counted = 0; counted < 1 << n; counted++) {
    const en = [], he = [];
    for (let i = 0, k = 0; i < n; i++) {
      const move = `⟦${k++}⟧`;
      if (counted & (1 << i)) { const games = `⟦${k++}⟧`; en.push(`${move}, ${games} games`); he.push(`${move}, ${games} משחקים`); }
      else { en.push(move); he.push(move); }
    }
    HE_FXHE[`Lines your opponents play that aren't in your tree yet: ${en.join('; ')}.`] = `וריאנטים שהיריבים שלך משחקים ושעוד לא בעץ שלך: ${he.join('; ')}.`;
  }
}
