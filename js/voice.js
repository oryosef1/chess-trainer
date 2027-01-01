// Coach voices (docs/specs/2026-12-19-coach-voices.md): a tone layer around the coach's facts. Pure: no DOM, no store, no imports.
// The facts (labels, evals, best moves, every "why" sentence) come from js/explain.js, js/reviewtext.js and js/retry.js and are never touched here.
// A voice only adds an opener, a verdict phrasing, a sign-off. A line never states a chess fact beyond its slot's meaning ("a blunder", "he blundered",
// "right", "wrong"): no piece names, no squares, no numbers. {m} is the move with its mark ("Nf3??"); lines with {m} are used only when a move is given.
// The Hebrew of a voice is written here (it is not a translation of the English: the Friend speaks Israeli teenage chat in Hebrew). Moves in Hebrew are one
// left-to-right unit. Hebrew follows docs/he-glossary.md (מסע, טעות גסה, אי־דיוק ...; the player is addressed in the masculine).

export const VOICES = ['classic', 'savage', 'gm', 'friend'];
export const DEFAULT_VOICE = 'classic';
export const isVoice = v => VOICES.includes(v);

export const NAME = { classic: { en: 'Classic', he: 'קלאסי' }, savage: { en: 'Savage', he: 'עוקצני' }, gm: { en: 'Calm GM', he: 'גרוסמייסטר רגוע' }, friend: { en: 'Friend', he: 'חבר' } };
export const BLURB = {
  classic: { en: 'The coach as it is', he: 'המאמן כמו שהוא' },
  savage: { en: 'Roasts the move, never you', he: 'יורד על המסע, אף פעם לא עליך' },
  gm: { en: 'Short, quiet, professional', he: 'קצר, שקט ומקצועי' },
  friend: { en: 'A casual friend on your side', he: 'חבר ליד הלוח, בצד שלך' },
};
// the line the Settings card shows for each voice (an example move, nothing about a real game)
export const PREVIEW = {
  classic: { en: 'Qh5 is a blunder. Best was Nf3.', he: 'Qh5 הוא טעות גסה. המסע הטוב ביותר היה Nf3.' },
  savage: { en: 'Qh5?? That one is going on the wall.', he: 'Qh5?? המסע הזה עולה לקיר התהילה.' },
  gm: { en: 'Qh5?? A blunder. Stop and look carefully.', he: 'Qh5?? טעות גסה. עצור והסתכל היטב.' },
  friend: { en: 'Bro, what was that? Qh5?? is a blunder.', he: 'אחי, מה זה? Qh5?? זו טעות גסה.' },
};
// the mark of a label after the move (the review's own symbols: !! ! ?! ? ??)
export const MARK = { brilliant: '!!', great: '!', inaccuracy: '?!', mistake: '?', blunder: '??' };
export const LABELS = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder'];
// the slots of a voice: open.<label> (his own move), his.<label> (his opponent's move; none for book and forced: they use open.*), retry.right|wrong|unknown,
// key, won, lost, drew, roast.in, roast.out, drill.right|second|wrong, sign (after the explanation of his own mistake, miss or blunder)
export const SLOTS = [...LABELS.map(l => 'open.' + l), ...LABELS.filter(l => l !== 'book' && l !== 'forced').map(l => 'his.' + l),
  'retry.right', 'retry.wrong', 'retry.unknown', 'key', 'won', 'lost', 'drew', 'roast.in', 'roast.out', 'drill.right', 'drill.second', 'drill.wrong', 'sign'];

const SAVAGE = {
  en: {
    'open.brilliant': ['{m}. Okay, that was beautiful. I hate that I have to say it.', '{m}. Brilliant. Somewhere an engine is clapping, slowly.'],
    'open.great': ['{m}. The only move that held, and you found it. Fine, I am impressed.', '{m}. A great move. I had a joke ready, and you ruined it.'],
    'open.best': ['{m}. The engine\'s first choice. Nothing to roast, and I am annoyed.', '{m}. The best move. Boring, but correct.'],
    'open.excellent': ['{m}. Excellent. I will allow it.', '{m}. Excellent. Barely a scratch off the best.'],
    'open.good': ['{m}. Good. Not a headline, not a crime.', '{m}. A good move. The board shrugs.'],
    'open.book': ['{m}. A book move. Someone did their homework.', '{m}. Clean theory. I have nothing to add.'],
    'open.forced': ['{m}. Forced. The only legal move, so no credit and no blame.', '{m}. The only legal move. Hard to get this one wrong.'],
    'open.inaccuracy': ['{m}. An inaccuracy. A small crime, but still a crime.', '{m}. Slightly off. The engine raised one eyebrow.'],
    'open.mistake': ['{m}. A mistake. The board would like a word.', '{m}. That one costs winning chances. Look at what it allows.'],
    'open.miss': ['{m}. A miss. A chance was there, and it stayed on the table.', '{m}. A miss. Something better stood right there, waving.'],
    'open.blunder': ['{m}. A blunder. That one is going on the wall.', '{m}. Blunder. The engine just dropped its coffee.'],
    'his.brilliant': ['He found {m}, a brilliant move. Rude of him.'],
    'his.great': ['{m} from him is a great move. Cheeky.'],
    'his.best': ['He played the best move. Annoying.'],
    'his.excellent': ['{m}: excellent from him. He is not here to help you.'],
    'his.good': ['A good move from him. Nothing to laugh at.'],
    'his.inaccuracy': ['His {m} is an inaccuracy. Worth a look.'],
    'his.mistake': ['He slipped: {m} is a mistake. The door is open.'],
    'his.miss': ['His {m} is a miss. He left something on the table.'],
    'his.blunder': ['He blundered with {m}. Christmas came early.'],
    'retry.right': ['Yes, that works. Frame it.', 'Right. That one holds up.', 'Correct. The engine nods. Barely.'],
    'retry.wrong': ['Not this one. The engine is laughing quietly.', 'Wrong. Nice try, nice board, wrong move.', 'No. The board says no.'],
    'retry.unknown': ['I could not check that move. Even I am speechless. Try again.', 'The engine blinked and I could not check it. Try again.'],
    'key': ['The key moments. Bring snacks.', 'The turning points. Brace yourself.'],
    'won': ['Won. Enjoy it, then let us see how messy it was.', 'A win. The review will tell if it was earned.'],
    'lost': ['Lost. The moves below will explain, loudly.', 'Lost. Let us find who did it. Spoiler: a move, not you.'],
    'drew': ['A draw. Nobody won, nobody is proud.'],
    'roast.in': ['Your week, move by move. Sit down.', 'Welcome to your week in review. The gloves are off.', 'Here come your moves. I will be gentle. I will not.'],
    'roast.out': ['That was the week. Fix one thing and come back.', 'The roast is over. The drill is your apology.'],
    'drill.right': ['Yes! Right on the first try. Do not let it go to your head.', 'Correct, first try. I will tell the press.'],
    'drill.second': ['Second try. We all need a replay sometimes.'],
    'drill.wrong': ['Nope. Try again, slower.', 'Not that one. Try again, and look first.'],
    'sign': ['Do not worry, the engine forgets. I will not.', 'Write it down. Or do not. I will remember.', 'Next time, look first.'],
  },
  he: {
    'open.brilliant': ['{m}. אוקיי, זה היה יפה. אני שונא להודות בזה.', '{m}. מבריק. איפשהו מנוע מוחא כפיים, לאט.'],
    'open.great': ['{m}. המסע היחיד שהחזיק, ומצאת אותו. אני מתרשם, בעל כורחי.', '{m}. מסע נהדר. הכנתי בדיחה, והרסת לי אותה.'],
    'open.best': ['{m}. הבחירה הראשונה של המנוע. אין פה במה להתבדח, וזה מעצבן.', '{m}. המסע הטוב ביותר. משעמם, אבל נכון.'],
    'open.excellent': ['{m}. מצוין. אני מרשה את זה.', '{m}. מצוין. בקושי שריטה מהמסע הטוב ביותר.'],
    'open.good': ['{m}. טוב. לא כותרת ולא פשע.', '{m}. מסע טוב. הלוח מושך בכתפיים.'],
    'open.book': ['{m}. מסע מהתיאוריה. מישהו הכין שיעורי בית.', '{m}. תיאוריה נקייה. אין לי מה להוסיף.'],
    'open.forced': ['{m}. כפוי. המסע החוקי היחיד, אז אין קרדיט ואין אשמה.', '{m}. המסע החוקי היחיד. קשה לטעות בזה.'],
    'open.inaccuracy': ['{m}. אי־דיוק. פשע קטן, אבל פשע.', '{m}. סטייה קטנה. המנוע הרים גבה.'],
    'open.mistake': ['{m}. טעות. הלוח רוצה להגיד לך משהו.', '{m}. המסע הזה עולה בסיכויי ניצחון. תסתכל מה הוא מאפשר.'],
    'open.miss': ['{m}. החמצה. הייתה פה הזדמנות, והיא נשארה על השולחן.', '{m}. החמצה. מסע טוב יותר עמד שם והיה לו כוח לחכות.'],
    'open.blunder': ['{m}. טעות גסה. המסע הזה עולה לקיר התהילה.', '{m}. טעות גסה. המנוע הפיל את הקפה.'],
    'his.brilliant': ['הוא מצא {m}, מסע מבריק. חצוף מצידו.'],
    'his.great': ['{m} אצלו הוא מסע נהדר. חצוף.'],
    'his.best': ['הוא שיחק את המסע הטוב ביותר. מעצבן.'],
    'his.excellent': ['{m}: מצוין מצידו. הוא לא בא לעזור לך.'],
    'his.good': ['מסע טוב מצידו. אין פה במה לצחוק.'],
    'his.inaccuracy': ['{m} שלו הוא אי־דיוק. שווה מבט.'],
    'his.mistake': ['הוא החליק: {m} הוא טעות. הדלת פתוחה.'],
    'his.miss': ['{m} שלו הוא החמצה. הוא השאיר משהו על השולחן.'],
    'his.blunder': ['הוא עשה טעות גסה עם {m}. החג הגיע מוקדם.'],
    'retry.right': ['כן, זה עובד. תמסגר את זה.', 'נכון. המסע הזה מחזיק.', 'נכון. המנוע מהנהן. בקושי.'],
    'retry.wrong': ['לא המסע הזה. המנוע צוחק בשקט.', 'לא נכון. ניסיון יפה, לוח יפה, מסע לא נכון.', 'לא. הלוח אומר לא.'],
    'retry.unknown': ['לא הצלחתי לבדוק את המסע הזה. אפילו אני בלי מילים. נסה שוב.', 'המנוע מצמץ ולא הצלחתי לבדוק. נסה שוב.'],
    'key': ['הרגעים החשובים. תביא פופקורן.', 'נקודות המפנה. תתכונן.'],
    'won': ['ניצחת. יופי. עכשיו נראה כמה זה היה מבולגן.', 'ניצחון. הסקירה תגיד אם הוא היה ראוי.'],
    'lost': ['הפסדת. המסעים למטה יסבירו, בקול רם.', 'הפסדת. בוא נמצא מי אשם. ספוילר: מסע, לא אתה.'],
    'drew': ['תיקו. אף אחד לא ניצח ואף אחד לא גאה.'],
    'roast.in': ['השבוע שלך, מסע אחרי מסע. שב.', 'ברוך הבא לסיכום השבועי שלך. הכפפות בחוץ.', 'הנה המסעים שלך. אני אהיה עדין. לא.'],
    'roast.out': ['זה היה השבוע. תתקן דבר אחד וחזור.', 'הסיכום נגמר. התרגיל הוא ההתנצלות שלך.'],
    'drill.right': ['כן! נכון בניסיון הראשון. אל תתלהב.', 'נכון, ניסיון ראשון. אני מעדכן את העיתונות.'],
    'drill.second': ['ניסיון שני. כולנו צריכים שידור חוזר לפעמים.'],
    'drill.wrong': ['לא. נסה שוב, לאט יותר.', 'לא המסע הזה. נסה שוב, ותסתכל קודם.'],
    'sign': ['אל תדאג, המנוע שוכח. אני לא.', 'תרשום את זה. או שלא. אני אזכור.', 'בפעם הבאה, תסתכל קודם.'],
  },
};

const GM = {
  en: {
    'open.brilliant': ['{m}. Brilliant. Well seen.', '{m}. A deep idea. Well found.'],
    'open.great': ['{m}. Great. The only move, and you found it.', '{m}. The critical move. Precisely played.'],
    'open.best': ['{m}. The best move.', '{m}. Best. Nothing to add.'],
    'open.excellent': ['{m}. Excellent. Very close to the best.', '{m}. Excellent. A sound decision.'],
    'open.good': ['{m}. Good. Solid.', '{m}. A good move.'],
    'open.book': ['{m}. Theory. Stay in the line.', '{m}. A book move. Good preparation.'],
    'open.forced': ['{m}. Forced. No choice here.', '{m}. The only legal move.'],
    'open.inaccuracy': ['{m}. An inaccuracy. A small slip, worth a second look.', '{m}. Slightly inaccurate. Compare it with the best move.'],
    'open.mistake': ['{m}. A mistake. Check what it allows.', '{m}. A mistake. Take a moment here.'],
    'open.miss': ['{m}. A miss. Something better was available.', '{m}. A missed chance. Look for it.'],
    'open.blunder': ['{m}. A blunder. Stop and look carefully.', '{m}. A blunder. This is the moment to learn from.'],
    'his.brilliant': ['He plays {m}. A brilliant move.'],
    'his.great': ['{m}. A great move from him.'],
    'his.best': ['The best move. He found it.'],
    'his.excellent': ['{m}. Excellent from him.'],
    'his.good': ['A good move from him.'],
    'his.inaccuracy': ['{m}. An inaccuracy from him.'],
    'his.mistake': ['{m}. He errs. Look for the opening it gives.'],
    'his.miss': ['{m}. He misses something.'],
    'his.blunder': ['{m}. He blunders. Stay calm and look.'],
    'retry.right': ['Correct. That works.', 'Right. A sound move.', 'Yes. Well done.'],
    'retry.wrong': ['Not this one. Look again.', 'Incorrect. Take your time.', 'No. Check what he can reply.'],
    'retry.unknown': ['I could not check that move. Try again.', 'No verdict: the check did not finish. Try again.'],
    'key': ['The key moments. Start here.', 'The turning points of the game.'],
    'won': ['A win. Now review it properly.', 'You won. Check how clean it was.'],
    'lost': ['A loss. Learning begins here.', 'Lost. Let us find the reason.'],
    'drew': ['A draw. Review it all the same.'],
    'roast.in': ['Your week, in review.', 'Here is the week. Calmly, move by move.', 'A look back at your week.'],
    'roast.out': ['One thing to fix. Start there.', 'That is the week. Practise one thing.'],
    'drill.right': ['Correct.', 'Right, on the first try. Well done.'],
    'drill.second': ['Correct, on the second try.'],
    'drill.wrong': ['Not quite. Try again.', 'Not quite. Look again, and take your time.'],
    'sign': ['Take a breath. Then the next move.', 'A mistake is a lesson. Note it.', 'Calmly. One move at a time.'],
  },
  he: {
    'open.brilliant': ['{m}. מבריק. ראייה יפה.', '{m}. רעיון עמוק. מצאת אותו יפה.'],
    'open.great': ['{m}. נהדר. המסע היחיד, ומצאת אותו.', '{m}. המסע הקריטי. שוחק בדיוק.'],
    'open.best': ['{m}. המסע הטוב ביותר.', '{m}. הטוב ביותר. אין מה להוסיף.'],
    'open.excellent': ['{m}. מצוין. קרוב מאוד לטוב ביותר.', '{m}. מצוין. החלטה נכונה.'],
    'open.good': ['{m}. טוב. יציב.', '{m}. מסע טוב.'],
    'open.book': ['{m}. תיאוריה. הישאר בווריאנט.', '{m}. מסע מהתיאוריה. הכנה טובה.'],
    'open.forced': ['{m}. כפוי. אין ברירה.', '{m}. המסע החוקי היחיד.'],
    'open.inaccuracy': ['{m}. אי־דיוק. מעידה קטנה, שווה מבט שני.', '{m}. סטייה קלה. השווה למסע הטוב ביותר.'],
    'open.mistake': ['{m}. טעות. בדוק מה היא מאפשרת.', '{m}. טעות. עצור לרגע.'],
    'open.miss': ['{m}. החמצה. היה משהו טוב יותר.', '{m}. הזדמנות שהוחמצה. חפש אותה.'],
    'open.blunder': ['{m}. טעות גסה. עצור והסתכל היטב.', '{m}. טעות גסה. זה הרגע ללמוד ממנו.'],
    'his.brilliant': ['הוא משחק {m}. מסע מבריק.'],
    'his.great': ['{m}. מסע נהדר מצידו.'],
    'his.best': ['המסע הטוב ביותר. הוא מצא אותו.'],
    'his.excellent': ['{m}. מצוין מצידו.'],
    'his.good': ['מסע טוב מצידו.'],
    'his.inaccuracy': ['{m}. אי־דיוק מצידו.'],
    'his.mistake': ['{m}. הוא טועה. חפש את הפתח שזה נותן.'],
    'his.miss': ['{m}. הוא מחמיץ משהו.'],
    'his.blunder': ['{m}. הוא עושה טעות גסה. הישאר רגוע והסתכל.'],
    'retry.right': ['נכון. זה עובד.', 'נכון. מסע יציב.', 'כן. כל הכבוד.'],
    'retry.wrong': ['לא המסע הזה. הסתכל שוב.', 'לא נכון. קח את הזמן.', 'לא. בדוק מה הוא יכול לענות.'],
    'retry.unknown': ['לא הצלחתי לבדוק את המסע. נסה שוב.', 'אין פסק דין: הבדיקה לא הסתיימה. נסה שוב.'],
    'key': ['הרגעים החשובים. התחל מכאן.', 'נקודות המפנה של המשחק.'],
    'won': ['ניצחון. עכשיו סקור אותו כראוי.', 'ניצחת. בדוק כמה נקי היה.'],
    'lost': ['הפסד. הלמידה מתחילה כאן.', 'הפסדת. בוא נמצא את הסיבה.'],
    'drew': ['תיקו. סקור אותו בכל זאת.'],
    'roast.in': ['השבוע שלך, בסקירה.', 'הנה השבוע. בשקט, מסע אחרי מסע.', 'מבט לאחור על השבוע שלך.'],
    'roast.out': ['דבר אחד לתקן. התחל משם.', 'זה היה השבוע. תרגל דבר אחד.'],
    'drill.right': ['נכון.', 'נכון, בניסיון הראשון. כל הכבוד.'],
    'drill.second': ['נכון, בניסיון השני.'],
    'drill.wrong': ['לא בדיוק. נסה שוב.', 'לא בדיוק. הסתכל שוב, וקח את הזמן.'],
    'sign': ['נשום. ואז המסע הבא.', 'טעות היא שיעור. רשום אותה.', 'ברוגע. מסע אחד בכל פעם.'],
  },
};

const FRIEND = {
  en: {
    'open.brilliant': ['Bro, {m}. That is insane. How did you see that?', '{m}. Okay wow, that was sick.'],
    'open.great': ['Nice! {m} was the only move and you found it.', '{m}, a great find. Respect.'],
    'open.best': ['{m}, the best move. Nice.', 'Yep, {m}. That is exactly it.'],
    'open.excellent': ['{m}, excellent. Almost perfect.', 'Solid, {m}. Basically the best.'],
    'open.good': ['{m}, good one.', 'Fine move, {m}. Keep going.'],
    'open.book': ['{m}, straight from the book. Easy.', '{m} is theory. You know your stuff.'],
    'open.forced': ['{m}, forced. You had no choice here.', 'Only legal move, {m}. No stress.'],
    'open.inaccuracy': ['{m}, a bit off. Not a big deal.', 'Eh, {m} is slightly inaccurate. Easy fix.'],
    'open.mistake': ['Dude, {m} is a mistake. Look at it again.', 'Aw, {m} was a mistake. It happens.'],
    'open.miss': ['Bro, you missed something there. Look again.', 'A miss, there was something better.'],
    'open.blunder': ['Bro, what was that? {m} is a blunder.', 'Oof, {m}. Big blunder. Deep breath.'],
    'his.brilliant': ['He found {m}. A brilliant move, wow.'],
    'his.great': ['{m} from him, a great move. Respect.'],
    'his.best': ['He played the best move. Nice one from him.'],
    'his.excellent': ['{m}, excellent from him.'],
    'his.good': ['A good move from him.'],
    'his.inaccuracy': ['His {m} is a bit off. Keep an eye on it.'],
    'his.mistake': ['Ooh, {m} is a mistake from him. Your chance.'],
    'his.miss': ['His {m} is a miss. He let something go.'],
    'his.blunder': ['Dude, he blundered with {m}. Your chance!'],
    'retry.right': ['Yes! That works, nice one.', 'Right, that is good. Nice!', 'Yep, that works. Well done!'],
    'retry.wrong': ['Nope, not that one. Try again.', 'Hmm, no. Think again, you got this.', 'Not this one, bro. Another try.'],
    'retry.unknown': ['Could not check that one, sorry. Try again.', 'My bad, the check did not finish. Try again.'],
    'key': ['Okay, the key moments. The big swings.', 'These are the big moments. Let us go through them.'],
    'won': ['You won! Nice. Let us see how it went.', 'A win, nice! Let us look at how it went.'],
    'lost': ['Rough one. Let us see what happened.', 'You lost, it happens. Let us find out why.'],
    'drew': ['A draw. Let us take a look.'],
    'roast.in': ['Okay, your week. Brace yourself, I will be honest.', 'Time for your week review. I will tell it straight.', 'Let us go through your week together.'],
    'roast.out': ['That is your week. Fix one thing and you are good.', 'Done. Pick the drill and let us fix it together.'],
    'drill.right': ['Yes! First try, nice!', 'Boom, right first time!'],
    'drill.second': ['There you go, second try!'],
    'drill.wrong': ['Not quite, try again.', 'Hmm, not that one. Try again.'],
    'sign': ['Do not stress, it happens to everyone.', 'Shake it off, next one.', 'It is fine, you will catch it next time.'],
  },
  he: {
    'open.brilliant': ['אחי, {m}. מטורף. איך ראית את זה?', '{m}. וואלה, זה היה אש.'],
    'open.great': ['יפה! {m} היה המסע היחיד ומצאת אותו.', '{m}, מציאה מעולה. כל הכבוד.'],
    'open.best': ['{m}, המסע הכי טוב. יפה.', 'בול, {m}. בדיוק זה.'],
    'open.excellent': ['{m}, מצוין. כמעט מושלם.', 'סבבה, {m}. כמעט הכי טוב.'],
    'open.good': ['{m}, טוב.', 'מסע סבבה, {m}. תמשיך.'],
    'open.book': ['{m}, ישר מהתיאוריה. קל.', '{m} זה תיאוריה. אתה מכיר.'],
    'open.forced': ['{m}, כפוי. לא הייתה לך ברירה.', 'המסע החוקי היחיד, {m}. בלי לחץ.'],
    'open.inaccuracy': ['{m}, קצת סטייה. לא נורא.', 'אה, {m} זה אי־דיוק. תיקון קל.'],
    'open.mistake': ['אחי, {m} זו טעות. תסתכל שוב.', 'אוי, {m} זו טעות. קורה.'],
    'open.miss': ['אחי, החמצת משהו פה. תסתכל שוב.', 'החמצה, היה משהו יותר טוב.'],
    'open.blunder': ['אחי, מה זה? {m} זו טעות גסה.', 'אוף, {m}. טעות גסה. תנשום עמוק.'],
    'his.brilliant': ['הוא מצא {m}. מסע מבריק, וואלה.'],
    'his.great': ['{m} אצלו, מסע נהדר. כבוד.'],
    'his.best': ['הוא שיחק את המסע הטוב ביותר. יפה מצידו.'],
    'his.excellent': ['{m}, מצוין מצידו.'],
    'his.good': ['מסע טוב מצידו.'],
    'his.inaccuracy': ['{m} שלו קצת סטייה. תשים לב לזה.'],
    'his.mistake': ['אוו, {m} זו טעות שלו. הזדמנות בשבילך.'],
    'his.miss': ['{m} שלו זו החמצה. הוא פספס משהו.'],
    'his.blunder': ['אחי, הוא עשה טעות גסה עם {m}. הזדמנות בשבילך!'],
    'retry.right': ['כן! זה עובד, יפה.', 'נכון, זה טוב. יאללה!', 'בול, זה עובד. כל הכבוד!'],
    'retry.wrong': ['לא, לא המסע הזה. נסה שוב.', 'אממ, לא. תחשוב שוב, אתה יכול.', 'לא זה, אחי. עוד ניסיון.'],
    'retry.unknown': ['לא הצלחתי לבדוק את זה, סליחה. נסה שוב.', 'באסה, הבדיקה לא הסתיימה. נסה שוב.'],
    'key': ['אוקיי, הרגעים החשובים. הנדנדות הגדולות.', 'אלה הרגעים הגדולים. יאללה, נעבור עליהם.'],
    'won': ['ניצחת! יפה. בוא נראה איך זה היה.', 'ניצחון, וואלה! בוא נראה איך זה היה.'],
    'lost': ['משחק קשה. בוא נראה מה קרה.', 'הפסדת, קורה. בוא נבין למה.'],
    'drew': ['תיקו. בוא נסתכל.'],
    'roast.in': ['אוקיי, השבוע שלך. תתכונן, אגיד לך את האמת.', 'זמן לסיכום השבועי שלך. אגיד לך ישר.', 'בוא נעבור על השבוע שלך ביחד.'],
    'roast.out': ['זה השבוע. תתקן דבר אחד ואתה סבבה.', 'סיימנו. תבחר תרגיל ונתקן את זה ביחד.'],
    'drill.right': ['כן! בניסיון הראשון, יפה!', 'בום, נכון מהפעם הראשונה!'],
    'drill.second': ['הנה, בניסיון השני!'],
    'drill.wrong': ['לא בדיוק, נסה שוב.', 'אממ, לא זה. נסה שוב.'],
    'sign': ['אל תלחץ, זה קורה לכולם.', 'תנער את זה, הבא בתור.', 'סבבה, בפעם הבאה תתפוס את זה.'],
  },
};

export const LINES = { classic: { en: {}, he: {} }, savage: SAVAGE, gm: GM, friend: FRIEND };

// the lines of a slot ([] for Classic and for an unknown slot)
export const linesOf = (voice, lang, slot) => ((LINES[voice] || LINES.classic)[lang === 'he' ? 'he' : 'en'][slot]) || [];
const hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
// {m} -> the move with its mark. A "." right after a mark that is itself "!" or "?" is dropped ("Qf3??." -> "Qf3??"); in Hebrew the move is one left-to-right unit.
export const fill = (t, san, label, lang) => {
  const mark = MARK[label] || '';
  const mv = lang === 'he' ? `\u2066${san}${mark}\u2069` : san + mark, stop = /[!?]$/.test(mark);
  return t.replace(/\{m\}(\.?)/g, (_, d) => mv + (stop ? '' : d));
};
export const placeholdersOf = t => [...t.matchAll(/\{(\w+)\}/g)].map(x => x[1]);

// One line for a slot, picked by `seed`: '' for Classic (no tone layer), for a slot the voice does not have, or when every line needs a move and none is given.
// opts: san (the move, for lines with {m}), label (its mark), seed.
export function tone(voice, lang, slot, { san = '', label = '', seed = '' } = {}) {
  if (!voice || voice === 'classic') return '';
  const all = linesOf(voice, lang, slot), ok = san ? all : all.filter(t => !t.includes('{m}'));
  if (!ok.length) return '';
  const t = ok[hash(`${seed}|${slot}`) % ok.length];
  return san ? fill(t, san, label, lang) : t;
}
// The opener of a label: his own move, or his opponent's (book and forced read the same for both).
export function opener(voice, lang, label, { mine = true, san = '', seed = '' } = {}) {
  const slot = !mine && SLOTS.includes('his.' + label) ? 'his.' + label : 'open.' + label;
  return tone(voice, lang, slot, { san, label, seed });
}
// the sign-off after the explanation of his own mistake, miss or blunder (not of an inaccuracy: it is small)
export const SIGN_LABELS = ['mistake', 'miss', 'blunder'];
export const signoff = (voice, lang, label, seed = '') => SIGN_LABELS.includes(label) ? tone(voice, lang, 'sign', { seed }) : '';
// every line of a voice in a language filled with a sample move, for the tests: [{ slot, tpl, text }]
export function allSamples(voice, lang) {
  const out = [];
  for (const slot of SLOTS) for (const tpl of linesOf(voice, lang, slot)) out.push({ slot, tpl, text: tpl.includes('{m}') ? fill(tpl, 'Nf3', slot.split('.')[1], lang) : tpl });
  return out;
}
