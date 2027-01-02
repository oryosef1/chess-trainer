// The glossary (docs/he-glossary.md) as code: the words a Hebrew string must not use, and the plural check. Shared by tests/he-glossary.test.mjs and e2e/he.mjs.
// [regex, why]
export const BANNED = [
  [/(?<![א-ת])פין(?![א-ת])/, 'pin is ריתוק (not פין)'],
  [/הצמד|מצמיד|מצמיד/, 'pin is ריתוק / מרתק'],
  [/נעיצ|נעוץ|נעוצ/, 'pin is ריתוק / מרתק'],
  [/עמודה|עמודת|עמודות/, 'file is טור'],
  [/(?<![\u05d0-\u05ea])[הבלמו]?מהל(?:ך|כים)(?![\u05d0-\u05ea])/, 'move is מסע (not מהלך)'],
  [/(?<![\u05d0-\u05ea])ווריאנט/, 'variation is וריאנט (one vav)'],
  [/(?<![\u05d0-\u05ea])[והלבכמש]*(?:אכל|אכיל|אכול|אוכל|הכא)[\u05d0-\u05ea]*/, 'capture is לקיחה / לוקח: no inflection of the root א־כ־ל, and not הכאה'],
  [/מגול/, 'discovered is נגלית'],
  [/טעות חמורה|טעויות חמורות/, 'blunder is טעות גסה'],
  [/רפיד/, 'rapid is ראפיד'],
  [/נק״ס/, 'XP is נק׳ ניסיון'],
  [/להמיר|המרה/, 'convert is לממש יתרון'],
  [/נגד־משחק/, 'counterplay is משחק נגדי'],
  [/(?:^|\s)הקש(?:\s|$)|(?<![א-ת])ו?(?:תקיש|להקיש)(?![א-ת])/, 'tap is לחץ'],
  [/(?:להזיז|להגן|לחסום)[^.!?]*[\s,]לקח(?![א-ת])/, 'the infinitive is לקחת (לקח is "took" or a lesson)'],
  [/רוסט/, 'the weekly roast is סיכום שבועי'],
  [/מאולץ/, 'forced is כפוי'],
  [/מהספר|מספר הפתיחות|מסע הספר|נשאר בהכנה/, 'in book is בתיאוריה / מהתיאוריה (הכנה is Prep only)'],
  [/אמנים/, 'master games are משחקי מאסטרים'],
  [/לא מדויק(?! מ)/, 'the label is אי־דיוק'],
  // "מפגר" said of a person is an insult ("retarded"): it is only ever the backward pawn ("רגלי מפגר")
  [/(?<![א-ת])(?<!רגלי |⟦\d⟧ )[והש]{0,2}מפגר/, 'behind in development is "נשאר מאחור בפיתוח" / "הפיתוח מתעכב"; מפגר is only the backward pawn'],
  [/(?<![א-ת])[ובלכשמ]{0,2}הוריאנט/, 'after ה the word is written with two vavs: הווריאנט'],
  [/החלקה (?:עמדתית|מוקדמת|בסיום|בלחץ)/, 'a slip in play is טעות, not החלקה'],
  [/ב־\u2066?(?:⟦\d⟧|[a-h][1-8])\u2069? של[וך](?![א-ת])/, 'whose piece comes before the square: "ה... שלך ב־e4", never "ב־e4 שלך"'],
];
// a number written as a digit next to a noun that must be plural / singular: "1 טעויות", "3 טעות", "2 שעה"
const SING = '(?:טעות גסה|טעות|שעה|נקודה|משחק|פספוס|דקה|שיעור|יום|שבוע|מסע|עמדה|רגע|תרגיל|חידה|סיום|פתיחה|וריאנט)';
const PLUR = '(?:טעויות גסות|טעויות|שעות|נקודות|משחקים|פספוסים|דקות|שיעורים|ימים|שבועות|מסעים|עמדות|רגעים|תרגילים|חידות|סיומים|פתיחות|וריאנטים)';
const NUM = '(?<![\\d.:,־-])';
export const badPlural = s => {
  let m = s.match(new RegExp(`${NUM}\\b([2-9]|[1-9]\\d+)\\s+${SING}(?![\\u05d0-\\u05ea])`));
  if (m && !/\b(?:in|ב)/.test(m[0])) return m[0];
  m = s.match(new RegExp(`${NUM}\\b1\\s+${PLUR}(?![\\u05d0-\\u05ea])`));
  if (m) return m[0];
  return null;
};

// ---- Voice: a button is commanded (בחר, שחק, הזז, לחץ), a coach or instruction sentence is spoken in the future (תבחר, תשחק, תזיז, תלחץ) ----
// Exact lists, no guessing from grammar: IMPERATIVE_TO_FUTURE is every command form the app uses and the future form that replaces it in a sentence.
export const IMPERATIVE_TO_FUTURE = {
  'קח': 'תיקח', 'שים': 'תשים', 'ספור': 'תספור', 'חפש': 'תחפש', 'החלף': 'תחליף', 'תקוף': 'תתקוף', 'התחל': 'תתחיל', 'הוצא': 'תוציא', 'הורד': 'תוריד', 'שפר': 'תשפר',
  'השתמש': 'תשתמש', 'הצרח': 'תצריח', 'היזהר': 'תיזהר', 'הוסף': 'תוסיף', 'הצג': 'תציג', 'גרש': 'תגרש', 'תן': 'תיתן', 'מצא': 'תמצא', 'עשה': 'תעשה', 'ענה': 'תענה',
  'בנה': 'תבנה', 'פתח': 'תפתח', 'ראה': 'תראה', 'חשוב': 'תחשוב', 'סגור': 'תסגור', 'שמור': 'תשמור', 'דחוף': 'תדחוף', 'עצור': 'תעצור', 'עזב': 'תעזוב', 'למד': 'תלמד',
  'בחר': 'תבחר', 'שאל': 'תשאל', 'שחרר': 'תשחרר', 'סיים': 'תסיים', 'החזק': 'תחזיק', 'המשך': 'תמשיך', 'גן': 'תגן', 'נסה': 'תנסה', 'זכור': 'תזכור', 'שחק': 'תשחק',
  'בדוק': 'תבדוק', 'הראה': 'תראה', 'דמיין': 'תדמיין', 'נחש': 'תנחש', 'כתוב': 'תכתוב', 'סקור': 'תסקור', 'רשום': 'תרשום', 'הזז': 'תזיז', 'מחק': 'תמחק', 'נסח': 'תנסח',
  'זרוק': 'תזרוק', 'הסתכל': 'תסתכל', 'התפתח': 'תתפתח', 'תרגל': 'תתרגל', 'חזור': 'תחזור', 'פתור': 'תפתור', 'בטל': 'תבטל', 'הסתר': 'תסתיר', 'תפוס': 'תתפוס',
  'התכונן': 'תתכונן', 'נצל': 'תנצל', 'חסום': 'תחסום', 'הצל': 'תציל', 'החזר': 'תחזיר', 'נצח': 'תנצח', 'ייבא': 'תייבא', 'הגע': 'תגיע', 'הקלד': 'תקלד', 'נתק': 'תנתק',
  'טפל': 'תטפל', 'הגן': 'תגן', 'השב': 'תשיב', 'העתק': 'תעתיק', 'השווה': 'תשווה', 'לחץ': 'תלחץ',
};
export const FUTURE = new Set(Object.values(IMPERATIVE_TO_FUTURE));
// the first word of a Hebrew string, without a leading ו, a quote or a bracket
const firstWord = he => (he.replace(/^[^א-ת]+/, '').match(/^[א-ת]+/) || [''])[0];
export const startsInFuture = he => { const w = firstWord(he); return FUTURE.has(w) || (w.startsWith('ו') && FUTURE.has(w.slice(1))); };
export const startsInImperative = he => { const w = firstWord(he); return w in IMPERATIVE_TO_FUTURE; };

// A coach or instruction sentence: the English key ends a sentence (. ! ?), runs on after one, has nine words or more, or is a line of an opening tree.
// A button or tile (one with its note after a "·") is not.
export const isSentenceKey = (key, treeText = '') => {
  const k = key.trim();
  if (k.includes(' · ')) return false;
  if (/[.!?]\s*$/.test(k) || /[.!?]\s+\S/.test(k) || k.split(/\s+/).length >= 9) return true;
  if (!treeText) return false;
  const q = k.split(/⟦\d+⟧/).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[^\'"`]{1,40}').replace(/\\?'/g, "['’]");
  return new RegExp('(?<=["\'`])' + q + '(?=["\'`])').test(treeText);
};
// a bare imperative where the future is the rule: at the start of a clause (after . : ; ! ? , · ( or ואז / קודם / עכשיו / "after ⟦0⟧"), or one of the unambiguous commands anywhere
// (never after על: 'לחץ על בדוק' names a button)
const CLAUSE_BEFORE = '(?:^|[.!?:;·,—(]\\s*|(?<=^|\\s)(?:ו?אז|קודם|עכשיו|פשוט|רק|תמיד|שוב|ראשית|כך|גם|לפני כל מסע|בעמדות שקטות|בעמדה שקטה|בכל מסע)\\s+|(?<=(?:אחרי|לפני|נגד|על|אם|עם)\\s(?:\\.\\.\\.)?⟦\\d+⟧\\s))';
const ANYWHERE = ['קח', 'שים', 'ספור', 'חפש', 'החלף', 'תקוף', 'התחל', 'הוצא', 'הורד', 'שפר', 'השתמש', 'הצרח', 'היזהר', 'הוסף', 'הצג', 'גרש'];
const alts = a => [...a].sort((x, y) => y.length - x.length).join('|');
const RE_CLAUSE = new RegExp(`(?:${CLAUSE_BEFORE})ו?(${alts(Object.keys(IMPERATIVE_TO_FUTURE).filter(w => w !== 'לחץ'))})(?![א-ת])`, 'g');
const RE_ANY = new RegExp(`(?<![א-ת־])(?<!על )ו?(${alts(ANYWHERE)})(?![א-ת])`, 'g');
// לחץ is also "pressure" ("לחץ על ⟦0⟧"): it is a command only where the English says tap or press
const RE_TAP = new RegExp(`(?:${CLAUSE_BEFORE})ו?(לחץ)(?![א-ת])`, 'g');
// (a button named after "press", in quotes, keeps the button's own command: תלחץ על "התחל מחדש")
const noLabels = he => he.replace(/(לחץ על )"[^"]*"/g, '$1');
export const bareImperatives = (text, key = '', he = noLabels(text)) => [...new Set([...he.matchAll(RE_CLAUSE)].map(m => m[1])
  .concat([...he.matchAll(RE_ANY)].map(m => m[1]))
  .concat(/\b(?:Tap|tap|Press|press)\b/.test(key) && !/pressure/.test(key) ? [...he.matchAll(RE_TAP)].map(m => m[1]) : []))];
