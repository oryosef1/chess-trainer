// What the search of Games compares (pure): the opponent's name and the opening's, both without case, accents, hyphens,
// apostrophes, punctuation and double spaces; and the Hebrew names the app gives those openings.
export function fold(s) {
  return String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-֑ͯ-ֽֿ-ׇ]/g, '')
    .replace(/['’‘`´׳״"]/g, '').replace(/[-‐-―־:;,.()\/\s]+/g, ' ').replace(/\bdefence\b/g, 'defense').trim();
}
// the Hebrew definite article dropped ("הדרקון" is "דרקון"); only as a second try, so a name that starts with ה is found as it is typed
const noHe = s => s.replace(/(^| )ה(?=[א-ת]{3})/g, '$1');

// [the English name (folded), the Hebrew names of it]
const HEBREW = [
  [/caro kann/, 'קארו-קאן'], [/sicilian/, 'ההגנה הסיציליאנית'], [/sicilian.*\bopen\b/, 'הסיציליאנית הפתוחה'], [/french defense/, 'ההגנה הצרפתית'],
  [/scandinavian/, 'ההגנה הסקנדינבית'], [/gr(u|ue)nfeld/, 'גרינפלד'], [/dragon/, 'הדרקון'], [/accelerated dragon/, 'הדרקון המואץ'], [/najdorf/, 'נאידורף|ניידורף'],
  [/sveshnikov/, 'סבשניקוב'], [/alapin/, 'אלאפין'], [/italian/, 'המשחק האיטלקי|הפתיחה האיטלקית'], [/ruy lopez|spanish/, 'הפתיחה הספרדית|רוי לופז'],
  [/petrov|russian game/, 'פטרוב'], [/vienna/, 'המשחק הווינאי|הגמביט הווינאי|הפתיחה הווינאית'], [/evans gambit/, 'גמביט אוונס'], [/scotch/, 'המשחק הסקוטי|הפתיחה הסקוטית'],
  [/two knights/, 'משחק שני הפרשים'], [/max lange/, 'מקס לאנגה'], [/philidor/, 'פילידור'], [/queens gambit/, 'גמביט המלכה'],
  [/queens gambit declined/, 'גמביט המלכה המסורב'], [/queens gambit accepted/, 'גמביט המלכה המקובל'], [/kings gambit/, 'גמביט המלך'],
  [/kings indian/, 'ההגנה ההודית המלכותית|הודית מלך'], [/queens indian/, 'ההודית של המלכה'], [/nimzo (indian)?/, 'נימצו'], [/english/, 'הפתיחה האנגלית'],
  [/london/, 'הלונדון|שיטת לונדון'], [/catalan/, 'הפתיחה הקטלנית'], [/pirc/, 'הגנת פירץ'], [/modern defense/, 'ההגנה המודרנית'], [/dutch/, 'ההגנה ההולנדית'],
  [/alekhine/, 'הגנת אלכין'], [/benoni/, 'בנוני'], [/\breti\b/, 'רטי'], [/slav/, 'ההגנה הסלאבית'], [/exchange/, 'וריאנט החילופים|וריאנט ההחלפה'], [/advance/, 'הווריאנט המתקדם'],
];
export const hebrewOpening = name => { const n = fold(name); return HEBREW.filter(([re]) => re.test(n)).map(([, he]) => he).join('|'); };

// q -> a test of a game's texts (opponent, opening), or null when there is nothing to look for
export function matcher(q) {
  const t = fold(q); if (!t) return null;
  const s = noHe(t), has = text => text.includes(t) || noHe(text).includes(s);
  return (opp, opening) => has(fold(opp)) || has(fold(opening)) || hebrewOpening(opening).split('|').some(he => he && has(fold(he)));
}
