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
  [/(?:^|\s)הקש(?:\s|$)/, 'tap is לחץ'],
  [/רוסט/, 'the weekly roast is סיכום שבועי'],
  [/מאולץ/, 'forced is כפוי'],
  [/מהספר|מספר הפתיחות|מסע הספר|נשאר בהכנה/, 'in book is בתיאוריה / מהתיאוריה (הכנה is Prep only)'],
  [/אמנים/, 'master games are משחקי מאסטרים'],
  [/לא מדויק(?! מ)/, 'the label is אי־דיוק'],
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
