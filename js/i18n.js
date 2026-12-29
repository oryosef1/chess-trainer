// Hebrew for the whole app, without touching each screen's code.
// - A fixed word list switches menus and buttons at once.
// - Everything else in English (explanations, lessons, the coach) is translated by Claude when it appears,
//   in batches, and kept on this device so each sentence is translated only once.
// - Chess moves, squares and numbers stay as they are: they are swapped for placeholders before translating.
// The Hebrew dictionary (js/i18n-he.js and its parts, 1.4 MB) loads only when Hebrew is on (loadHe): an English start never downloads or
// parses it. A page that starts in Hebrew begins loading it as soon as this module runs; in node (the tests and tools) it is loaded before
// this module is done (the end of the file), so every export answers as before.
let HE = {}, heP = null, lastNames = null, heReady = false; // heReady: the dictionary is in (or could not load: the word list alone then)
export function loadHe() {
  return heP ||= import('./i18n-he.js').then(m => { HE = m.HE; heReady = true; keyWords = null; if (lastNames) { namesKey = null; setNames(lastNames); } }, e => { heReady = true; heP = null; throw e; });
}
if (typeof window !== 'undefined') { try { if (localStorage.getItem('lang') === 'he') loadHe().catch(() => { heP = null; }); } catch (e) { /* no storage */ } }
const DICT = {
  'Today': 'היום', 'Train': 'אימון', 'Games': 'משחקים', 'Me': 'אני',
  'Start': 'התחל', 'Next': 'הבא', 'Continue': 'המשך', 'Done': 'סיום', 'Back': 'חזרה', 'Again': 'שוב', 'Check': 'בדוק',
  'Review now': 'חזור עכשיו', 'Learn it': 'למד את זה', 'Hint': 'רמז', 'Show answer': 'הראה תשובה', 'Try again': 'נסה שוב',
  'Undo': 'בטל', 'Restart': 'התחל מחדש', 'Skip': 'דלג', 'Play': 'שחק', 'New': 'חדש', 'Locked': 'נעול', 'Due': 'לחזרה',
  'Review': 'סקירה', 'Analyze here': 'נתח כאן', 'Play on': 'המשך לשחק', 'Next mistake': 'הטעות הבאה', 'Back to the game': 'חזרה למשחק',
  'Flip': 'הפוך', 'Position': 'עמדה', 'Import': 'ייבוא', 'Settings': 'הגדרות', 'Language': 'שפה',
  "Today's plan": 'התוכנית להיום', 'Next up': 'הבא בתור', 'Missed positions': 'עמדות שפספסת', 'Villain drill': 'תרגיל הנבל',
  'Openings': 'פתיחות', 'Calculation': 'חישוב', 'Endgame': 'סיום', 'Endgames': 'סיומים', 'Lesson': 'שיעור', 'Lessons': 'שיעורים',
  'Boss of the day': 'הבוס של היום', 'Rated games': 'משחקים מדורגים', 'Find his reply': 'מצא את התשובה שלו',
  'Win the won position': 'נצח את העמדה המנצחת', 'Puzzle Rush': 'מרוץ חידות', 'Board vision': 'ראיית לוח', 'Blindfold': 'שחמט עיוור',
  'Mixed puzzles': 'חידות מעורבות', 'One pattern': 'דפוס אחד', 'Puzzles you missed': 'חידות שפספסת', 'Long lines': 'וריאנטים ארוכים',
  'Master games': 'משחקי מאסטרים', 'Game review': 'סקירת משחק', 'Analysis board': 'לוח ניתוח', 'Play the engine': 'שחק נגד המנוע',
  'Weekly report': 'דוח שבועי', 'Villains': 'נבלים', 'Villains to watch': 'נבלים שצריך לשים לב אליהם', 'All villains': 'כל הנבלים',
  'Ratings': 'דירוגים', 'puzzles': 'חידות', 'calculation': 'חישוב', 'level': 'רמה', 'This week': 'השבוע',
  'The tree': 'העץ', 'Your games': 'המשחקים שלך', 'The plan from here': 'התוכנית מכאן', 'Not learned yet': 'עוד לא נלמד', 'Auto': 'אוטומטי', 'Board: auto size': 'לוח: גודל אוטומטי', 'Board: large': 'לוח: גדול', 'Board: medium': 'לוח: בינוני', 'Board: small': 'לוח: קטן', 'Natural moves that are wrong': 'מסעים טבעיים ושגויים',
  'A trap to know': 'מלכודת שכדאי להכיר', 'Review it': 'חזור עליו', 'Play on from here': 'המשך לשחק מכאן', 'Back to the opening': 'חזרה לפתיחה',
  'Learn the next one': 'למד את הבא', 'The idea': 'הרעיון', 'Key moments': 'רגעים חשובים', 'Your move.': 'המסע שלך.',
  'Yes, take': 'כן, קח', 'No, it loses material': 'לא, זה מפסיד חומר', 'Yes, trade': 'כן, החלף', 'No, keep them': 'לא, השאר',
  "I don't see it": 'אני לא רואה', 'Show me': 'הראה לי', 'Now stop it': 'עכשיו עצור את זה', 'End run': 'סיים ריצה',
  'Take it back': 'קח בחזרה', 'I checked: play it': 'בדקתי: שחק', 'Change my line': 'שנה את הווריאנט', 'It holds: check it': 'זה מחזיק: בדוק',
  'Light': 'בהיר', 'Dark': 'כהה', 'Clear tap': 'נקה בחירה', 'Other drills': 'תרגילים אחרים', 'Review misses now': 'חזור על הטעויות עכשיו',
  'White': 'לבן', 'Black': 'שחור', 'Random': 'אקראי', 'Coached': 'עם מאמן', 'Exam': 'מבחן', 'Off': 'כבוי', 'On': 'פועל',
  'Start the game': 'התחל משחק', 'Resign': 'כניעה', 'Opponent:': 'יריב:', 'Full': 'מלא',
  "Engine's top moves": 'המסעים הטובים של המנוע', 'Moves': 'מסעים', 'Thinking…': 'חושב…', 'Checking…': 'בודק…', 'Loading…': 'טוען…',
  'Practice': 'תרגול', 'Real rook endings': 'סיומי צריחים אמיתיים', 'Trade or keep?': 'להחליף או להשאיר?', 'Your endgames': 'הסיומים שלך',
  'Endgame puzzles': 'חידות סיום', 'Fundamentals': 'יסודות', 'Tactics': 'טקטיקה', 'Mating patterns': 'דפוסי מט', 'Attack': 'התקפה',
  'Positional play': 'משחק עמדתי', 'Pawn structure': 'מבנה רגלים', 'King and pawn': 'מלך ורגלי', 'Rook endings': 'סיומי צריחים',
  'Other endings': 'סיומים אחרים', 'Basic mates': 'מטים בסיסיים',
};
const SAN = /\b(?:O-O(?:-O)?[+#]?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)/g;
const SKIP = '.board, .moves, .linemoves, #seq, #lm, svg, textarea, input, script, style, [data-notr], #lines';
let lang = 'en', sample = null, cache = {}, queue = new Map(), timer = null, busy = false;
const orig = new WeakMap();
const touched = new Set();
const setv = (node, v) => { v = rtlStart(isolateMoves(isolateSigns(v))); touched.add(node); if (touched.size > 4000) for (const n of touched) if (!n.isConnected) touched.delete(n); if (node.nodeValue !== v) node.nodeValue = v; };
const KEY = 'trHE1';
try { cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { cache = {}; }
const save = () => { try { const ks = Object.keys(cache); if (ks.length > 8000) for (const k of ks.slice(0, ks.length - 8000)) delete cache[k]; localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* storage full or blocked */ } };
// "You played Ng5 on move 14" -> "You played ⟦0⟧ on move ⟦1⟧", with the pieces kept aside
// a whole run of moves ("Nf3 Nc6 Bb5") is one placeholder, and piece names are placeholders too,
// so one translated sentence fits every game: "your ⟦1⟧ on ⟦2⟧" -> "ה⟦1⟧ שלך ב־⟦2⟧"
const PIECE_HE = { king: 'מלך', queen: 'מלכה', rook: 'צריח', bishop: 'רץ', knight: 'פרש', pawn: 'רגלי' };
// a black move written "...Nf6" (or "…Nf6") keeps its dots: they go into the left-to-right isolate with the move, or right-to-left text shows "Nf6..."
const MV = `(?:\\d+\\.+\\s*|\\.\\.\\.|…)?(?:${SAN.source})`;
// a short date ("Dec 15", "15 Dec") is one placeholder, so "Against ⟦0⟧, ⟦1⟧" is one sentence for every game; in Hebrew it is written the Hebrew way
const MON = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
const DATE = `\\b(?:(?:${MON})\\.?\\s+\\d{1,2}|\\d{1,2}\\s+(?:${MON}))\\b`;
const DATE_ONLY = new RegExp(`^(?:(${MON})\\.?\\s+(\\d{1,2})|(\\d{1,2})\\s+(${MON}))$`);
const MON_I = m => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m.slice(0, 3));
const heDate = k => { const m = k.match(DATE_ONLY); if (!m) return null; const mi = MON_I(m[1] || m[4]), d = +(m[2] || m[3]); return mi < 0 ? null : new Date(2001, mi, d).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' }); };
// player names (his opponents) are placeholders too, so the sentences around them translate once: "Against ⟦0⟧, ⟦1⟧"
let namesKey = '', namesRe = '';
let keyWords = null; // words the Hebrew keys already use ("Maroczy Bind"): a player with such a name is left alone, or the sentences that name it would lose their Hebrew
export function setNames(list) {
  lastNames = list;
  if (!keyWords) keyWords = new Set([...Object.keys(HE), ...Object.keys(DICT)].join(' ').match(/[A-Za-z][\w'’-]*/g) || []); // the word list too: a player named "Hint" leaves the Hint button alone
  const ns = [...new Set(list.map(x => String(x || '')).filter(x => x.length >= 3 && /[A-Za-z]/.test(x) && !keyWords.has(x) && !/^(?:the|you|your|him|his|white|black|today|none)$/i.test(x)))].sort((a, b) => b.length - a.length);
  const key = ns.join('\n'); if (key === namesKey) return; namesKey = key;
  namesRe = ns.length ? `(?<![\\w-])(?:${ns.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w-])|` : ''; TOK = tokRe();
}
// a game whose opponent is not known (yet): one word stands where the name would, marked (U+2060) so the sentence around it translates like
// one with a name
const NOOPP = 'Opponent\u2060', NOOPP_HE = 'יריב\u2060';
export const oppName = n => n || (lang === 'he' ? NOOPP_HE : NOOPP);
const tokRe = () => new RegExp(`${namesRe}${NOOPP}|${NOOPP_HE}|${DATE}|${MV}(?:\\s+${MV})*|\\b(?:king|queen|rook|bishop|knight|pawn)\\b(?![\\w'’])|\\d+(?:[.:]\\d+)?%?`, 'g');
let TOK = tokRe();
// the dots of "...Nf6" stay in the key's text ("Prepares ...⟦0⟧."), so every key still matches, and are kept with the move as well;
// unmasking writes them once, inside the isolate, whether or not the Hebrew string has them before the placeholder
const DOTS = /^(?:\.\.\.|…)/;
export function mask(s) { const keep = []; const t = s.replace(TOK, m => `${(DOTS.exec(m) || [''])[0]}⟦${keep.push(m) - 1}⟧`); return { t, keep }; }
const heOf = k => { if (k === NOOPP || k === NOOPP_HE) return 'יריב'; if (PIECE_HE[k]) return PIECE_HE[k]; const d = heDate(k); if (d) return d; return /[A-Za-z]/.test(k) ? `\u2066${k}\u2069` : k; };
// The queen is feminine (מלכה), the other pieces are masculine, and the Hebrew sentences are written once with the piece as a placeholder ("ה⟦0⟧ מותקף"):
// when the piece is the queen, the predicate right after it ("מותקף", "יכול", "הוא", "היה") takes its feminine form. Only the first words after the noun are looked at,
// skipping "שלך", "של הלבן", "ב־e4", so another subject later in the clause is left alone. A new subject "זה" ends the look, and a word after "מקום" describes the place.
const FEM = { 'מותקף': 'מותקפת', 'מוגן': 'מוגנת', 'תלוי': 'תלויה', 'חשוף': 'חשופה', 'פעיל': 'פעילה', 'חזק': 'חזקה', 'חלש': 'חלשה', 'לכוד': 'לכודה', 'נתפס': 'נתפסת', 'נלקח': 'נלקחת',
  'יכול': 'יכולה', 'עומד': 'עומדת', 'נשאר': 'נשארת', 'צריך': 'צריכה', 'יוצא': 'יוצאת', 'הופך': 'הופכת', 'מוביל': 'מובילה', 'תוקף': 'תוקפת', 'שומר': 'שומרת', 'תומך': 'תומכת', 'מאיים': 'מאיימת',
  'מגן': 'מגינה', 'בטוח': 'בטוחה', 'פנוי': 'פנויה', 'חופשי': 'חופשית', 'גרוע': 'גרועה', 'טוב': 'טובה', 'חשוב': 'חשובה', 'רחוק': 'רחוקה', 'קרוב': 'קרובה', 'פתוח': 'פתוחה', 'סגור': 'סגורה',
  'היה': 'הייתה', 'הוא': 'היא', 'לעצמו': 'לעצמה', 'יוכל': 'תוכל',
  'ימשיך': 'תמשיך', 'יישאר': 'תישאר', 'יהיה': 'תהיה', 'ילך': 'תלך', 'יזוז': 'תזוז', 'יעמוד': 'תעמוד', 'מסוכן': 'מסוכנת', 'מושקע': 'מושקעת', 'מרוויח': 'מרוויחה', 'לוקח': 'לוקחת', 'אחד': 'אחת',
  'השני': 'השנייה', 'ראשון': 'ראשונה', 'נוסף': 'נוספת', 'אחר': 'אחרת', 'מגיע': 'מגיעה', 'עולה': 'עולה', 'נכנס': 'נכנסת', 'משחק': 'משחקת', 'רץ': 'רצה', 'זז': 'זזה', 'תקוע': 'תקועה', 'נעול': 'נעולה',
  'מסתכל': 'מסתכלת', 'חייב': 'חייבת', 'מפריע': 'מפריעה', 'חוסם': 'חוסמת', 'מבזבז': 'מבזבזת', 'חותך': 'חותכת', 'נותן': 'נותנת', 'חוזר': 'חוזרת', 'מרותק': 'מרותקת', 'חזר': 'חזרה', 'מצוין': 'מצוינת',
  'תקף': 'תקפה', 'נדחף': 'נדחפת', 'מכוון': 'מכוונת', 'הולך': 'הולכת', 'מגורש': 'מגורשת', 'נרדף': 'נרדפת', 'מצטרף': 'מצטרפת', 'עמד': 'עמדה', 'לקח': 'לקחה', 'שמר': 'שמרה' };
const FEM_SKIP = /^(?:שלך|שלו|שלהם|של|הלבן|השחור|כבר|עדיין|גם|עכשיו|לא|רק|עוד|אז|בכלל|תמיד|אף|פעם|שוב|אל|שמאחור|שמלפנים|⟦\d+⟧|ה⟦\d+⟧|ב־.*|ל־.*|מ־.*|על|ב|ל|מ|את)$/;
export const queenFix = (t, keep) => {
  if (!keep.includes('queen')) return t;
  const re = /ה?⟦(\d+)⟧/g; let m;
  while ((m = re.exec(t))) {
    if (keep[+m[1]] !== 'queen') continue;
    const from = m.index + m[0].length, rest = /^[^.!?;:,\n]*/.exec(t.slice(from))[0];
    const parts = rest.split(/( +)/); let seen = 0, done = 0, prev = '';
    // "לוקח את המלכה שלך ותוקף": she is what is taken, so a verb joined with ו goes on about the one who takes
    const object = /(?:^|[\s"(])(?:(?:את|על|אל|של) |ו?ש?[לב])$/.test(t.slice(0, m.index));
    // "מסע המלכה לא מרוויח": the subject is the move, the queen only says which
    // "לקחת עם המלכה מיד נותן": nor is she the subject after "עם"
    if (/מסע(?:\s+(?!את |על |אל |עם )\S+)?\s+(?:של\s+)?$|(?:^|\s)ו?עם $/.test(t.slice(0, m.index))) continue;
    for (let k = 0; k < parts.length && seen < 5 && done < 2; k++) {
      const w = parts[k]; if (!w.trim()) continue; seen++;
      const adverb = /^[וש]{0,2}עומדת?$/.test(prev) && /^(?:מצוין|טוב|רע|גרוע|חזק)$/.test(w); // "עומדת מצוין": how she stands, not what she is
      const x = w.match(/^([וש]?)(.+)$/), pre = x[1], base = x[2], place = /^[ובלמ]{0,2}מקום$/.test(prev), what = prev === 'מה'; if (w !== 'לא') prev = w;
      if (object && pre === 'ו') break;
      if (what) break; // "היא מה שהופך": about "מה", not about her
      if (base === 'זה') break; // a new subject: "עם המלכה זה פשוט וחזק יותר"
      if ((pre === 'ו' && base === 'הוא') || base === 'כלי' || (w === 'אחר' && parts.slice(k + 1).join('').trim().startsWith('כך'))) break; // "והוא איבד", "כלי אחר", "אחר כך"
      if (place && /^(?:בטוח|טוב|גרוע|שבו)$/.test(w)) continue; // the word describes the place, not the queen: "למקום בטוח", "במקום שבו היא"
      if (FEM_SKIP.test(w) || adverb) continue;
      if (FEM[w]) { parts[k] = FEM[w]; done++; } else if (pre && FEM[base]) { parts[k] = pre + FEM[base]; done++; } else if (done || pre) break;
    }
    t = t.slice(0, from) + parts.join('') + t.slice(from + rest.length); re.lastIndex = from;
  }
  return t;
};
// One of something is said the Hebrew way, noun first: "ב־1 מסעים" -> "במסע אחד", "1 שניות" -> "שנייה אחת". The sentences are written once for every
// count, so the count 1 is put right here. A range ("2–1 מסעים") is left as it is.
const ONE = { 'טעויות גסות': 'טעות גסה אחת', 'טעויות': 'טעות אחת', 'מסעים': 'מסע אחד', 'שניות': 'שנייה אחת', 'דקות': 'דקה אחת', 'שעות': 'שעה אחת', 'משחקים': 'משחק אחד', 'ימים': 'יום אחד', 'פעמים': 'פעם אחת',
  'חידות': 'חידה אחת', 'רגלים': 'רגלי אחד', 'נקודות': 'נקודה אחת', 'עמדות': 'עמדה אחת', 'שיעורים': 'שיעור אחד', 'ניצחונות': 'ניצחון אחד', 'הפסדים': 'הפסד אחד', 'וריאנטים': 'וריאנט אחד', 'כלים': 'כלי אחד',
  'תשובות': 'תשובה אחת', 'שגיאות': 'שגיאה אחת', 'שאלות': 'שאלה אחת', 'תרגילים': 'תרגיל אחד', 'רגעים': 'רגע אחד',
  'משבצות': 'משבצת אחת', 'מזלגות': 'מזלג אחד', 'התקפות': 'התקפה אחת', 'תוקפים': 'תוקף אחד', 'מגינים': 'מגן אחד' };
const ONE_RE = new RegExp(`(?<![–\\-/+\\d⟧])(?:([ובלמכש]{1,2})־)?⟦(\\d+)⟧ (${Object.keys(ONE).join('|')})(?![א-ת])`, 'g');
export const oneFix = (t, keep) => t.replace(ONE_RE, (m, pre = '', i, noun) => keep[+i] === '1' ? pre + ONE[noun] : m);
// A full stop or colon after a name or a move ("...נגד Zorvanu.") ends the Hebrew sentence, so it stays outside the isolate and right-to-left text puts
// it on the left, where the sentence ends. Inside the isolate it showed on the right, between the Hebrew and the name.
// a "?" or "!" right after a move is the move's own mark ("9...Qd5?"): it goes inside the isolate, or right-to-left text puts it on the wrong side.
// But one "?" that ends a Hebrew sentence is the question's ("האם בטוח לשחק Qg5?"): it stays outside, at the left end, and does not read as "a bad move"
const fill = (t, keep, show) => { const s = oneFix(queenFix(t, keep), keep), heb = /[\u05d0-\u05ea]/.test(s); return s.replace(/(\.\.\.|…)?⟦(\d+)⟧([?!]{1,2})?/g, (m, d = '', i, mark = '', at) => { const k = keep[+i]; if (k == null) return d + mark; const mv = /[A-Za-z]/.test(k) && !PIECE_HE[k] && !heDate(k), own = mv && !(heb && mark === '?' && at + m.length === s.length); return (DOTS.test(k) ? '' : d) + show(own ? k + mark : k) + (own ? '' : mark); }).replace(RUNS, joinRun); };
// the Hebrew string with its moves, squares, pieces, names and dates put back (moves isolated left-to-right, pieces and dates in Hebrew)
export const unmaskHe = (t, keep) => fill(t, keep, heOf);
const unmask = (t, keep) => fill(t, keep, lang === 'he' ? heOf : k => k);
const hebrew = s => /[֐-׿]/.test(s.replaceAll(NOOPP_HE, '')); // (the placeholder alone does not make a sentence Hebrew)
const latin = s => /[A-Za-z]{2}/.test(s) && !hebrew(s);
// a signed number ("+4", "−56") is one left-to-right unit: in right-to-left text the sign would otherwise land after its number
// every move or run of moves ("15.Qf3", "3...Bc5 4.O-O", "...Nf6") in Hebrew text is one left-to-right unit, or right-to-left text turns "15.Qf3" into "Qf3.15"
// and puts the commas of a list of moves on the wrong side. Text that is already isolated (the dictionary path does it) is left alone.
const MV2 = `${MV}(?:[?!]{1,2})?`;
const MVRUN = new RegExp(`${MV2}(?:\\s+${MV2})*`, 'g');
const MOVES_ISOLATE = new RegExp(`^\u2066${MV2}(?:(?:\\s+|[-–→])${MV2})*\u2069$`);
// Two moves joined by a hyphen or an arrow ("...Nh6-f7", the pawn chain "d4-e5") share one isolate: apart, right to left shows them backwards.
const joinMoves = v => v.replace(/\u2069([-–→])\u2066/g, '$1').replace(RUNS, joinRun);
// Consecutive moves share one isolate too ("3...Nxe4? 4.Qe2": a mark ends a masked run, so they come as two): apart, right to left shows the second
// one first. Only isolates of moves with nothing but space between them: a list of moves with commas stays a list.
const RUNS = /\u2066[^\u2066\u2069]*\u2069(?:\s+\u2066[^\u2066\u2069]*\u2069)+/g;
const joinRun = run => run.split(/(\u2066[^\u2069]*\u2069)/).filter(Boolean).reduce((out, part) => {
  const last = out[out.length - 2], gap = out[out.length - 1];
  if (last !== undefined && /^\s+$/.test(gap) && onlyMoves(last) && onlyMoves(part)) out.splice(-2, 2, last.slice(0, -1) + gap + part.slice(1)); else out.push(part);
  return out;
}, []).join('');
const onlyMoves = x => MOVES_ISOLATE.test(x);
export const isolateMoves = v => joinMoves(v.includes('\u2066') ? v.split(/(\u2066[^\u2069]*\u2069)/).map((p, i) => i % 2 ? p : p.replace(MVRUN, '\u2066$&\u2069')).join('') : v.replace(MVRUN, '\u2066$&\u2069'));
// A line's name made of moves only ("7...dxc3: 8.Bxf7+") is one left-to-right unit too: as two, right to left shows its halves reversed.
// Tested without the marks it may already carry: the top bar translates the title again (trNow) when it fits it.
const bare = s => s.replace(/[\u2066\u2069\u200f]/g, '');
const NAME_OF_MOVES = new RegExp(`^${MV2}(?:\\s+${MV2})*:\\s+${MV2}(?:\\s+${MV2})*$`);
export const movesName = s => NAME_OF_MOVES.test(bare(s));
export const oneName = s => `\u2066${bare(s)}\u2069`;
// A Hebrew line that STARTS with a move or a name ("...Nf6, ..."): Safari takes the Latin inside the isolate as the line's first strong letter and
// lays the whole line out from the left. A right-to-left mark in front settles it (Chrome skips isolates and needs nothing).
export const rtlStart = v => /^\s*\u2066/.test(v) && /[\u05d0-\u05ea]/.test(v) ? '\u200f' + v : v;
export const isolateSigns = v => v.replace(/(^|[^\w\u2066])([+−]\d+(?:[.,:]\d+)*%?)/g, '$1\u2066$2\u2069').replace(/(^|[\s(])(-\d+(?:[.,]\d+)*%?)/g, '$1\u2066$2\u2069');
// A line that glues fixed sentences to computed ones ("<why> One more try.") is read in runs of sentences, the longest run that has a key first
// ("Ne5? He answers ..." is one key); null unless every run has its Hebrew
function bySentence(s, of) {
  const parts = s.split(/(?<=[.!?])\s+/), out = [];
  const one = p => { if (!latin(p)) return p; if (DICT[p]) return DICT[p]; const { t, keep } = mask(p), h = of(t) || (/[A-Za-z]{2}/.test(t) ? null : t); return h == null ? named(p) : unmaskHe(h, keep); };
  // "Better was Nd5: it wins a pawn." (js/keyrev.js betterSay): the reason is its own sentence ("Nd5 wins a pawn."), said after the move's name
  const named = p => {
    const b = p.match(/^Better was (\S+): (.+)$/); if (!b) return null;
    const own = b[2].startsWith('it '), h = one(own ? `${b[1]} ${b[2].slice(3)}` : b[2].replace(/^(after|with) /, w => w[0].toUpperCase() + w.slice(1)));
    return h == null ? null : `עדיף היה \u2066${b[1]}\u2069: ${own ? h.replace(/^\u200f?\u2066[^\u2069]*\u2069\s*/, '') : h}`;
  };
  for (let i = 0, j; i < parts.length; i = j) {
    let h = null;
    for (j = parts.length; j > i; j--) if ((h = one(parts.slice(i, j).join(' '))) != null) break;
    if (h == null) return null;
    out.push(h);
  }
  return parts.length > 1 || /^Better was /.test(s) ? out.join(' ') : null;
}
function apply(node) {
  const raw = orig.get(node) ?? node.nodeValue; const s = raw.trim();
  if (!s) return;
  if (movesName(s)) { const el = node.parentElement; if (!el || el.closest(SKIP)) return; if (!orig.has(node)) orig.set(node, raw); setv(node, raw.replace(s, oneName(s))); return; }
  if (!latin(s)) { // already Hebrew, or only numbers and moves: nothing to translate, but keep signs with their numbers
    const el = node.parentElement; if (!el || el.closest(SKIP)) return;
    const w = rtlStart(isolateMoves(isolateSigns(node.nodeValue))); if (w !== node.nodeValue) { if (!orig.has(node)) orig.set(node, node.nodeValue); setv(node, w); }
    return;
  }
  const el = node.parentElement; if (!el || el.closest(SKIP)) return;
  if (!orig.has(node)) orig.set(node, raw);
  // the name of a line or chapter of the player's own file stays as written, also where the app has the same words ("Two Knights: 4...Bc5"): one
  // name, the same beside the chapter's ("Two Knights: 1 of 2 lines learned")
  if (ownTexts.includes(s) && s !== 'Other lines') { if (s.search(SAN) >= 0) setv(node, raw.replace(s, oneName(s))); return; }
  if (DICT[s]) { setv(node, raw.replace(s, DICT[s])); return; }
  const { t, keep } = mask(s);
  if (!/[A-Za-z]{2}/.test(t)) { if (keep.some(heDate)) setv(node, raw.replace(s, unmask(t, keep))); else setv(node, node.nodeValue); return; } // only moves and numbers (and dates, which are written the Hebrew way); setv isolates the moves (once: it leaves isolated text alone)
  const pre = HE[t] || cache[t];
  if (pre) { setv(node, raw.replace(s, unmask(pre, keep))); return; }
  // a sentence that follows a bold name: ". You don't save a piece." or ": Take space in the centre."
  const lead = t.match(/^([:.,;·]\s+)(\S[\s\S]*)$/), pre2 = lead && (HE[lead[2]] || cache[lead[2]]);
  if (pre2) { setv(node, raw.replace(s, lead[1] + unmask(pre2, keep))); return; }
  const glued = bySentence(s, k => HE[k] || cache[k]);
  if (glued) { setv(node, raw.replace(s, glued)); return; }
  // the player's own words (an imported line's name, "Chapter 2: 3...Bc5 4.a3") are never translated; with moves in them they are one left-to-right unit
  if (ownTexts.some(n => s.includes(n))) { if (t.includes('⟦') && s.search(SAN) >= 0) setv(node, raw.replace(s, oneName(s))); return; }
  if (!sample) return;
  if (!queue.has(t)) queue.set(t, []);
  queue.get(t).push({ node, raw, s, keep });
  clearTimeout(timer); timer = setTimeout(flush, 250);
}
async function flush() {
  if (busy || !queue.size || !sample) return;
  busy = true;
  const batch = [...queue.keys()].slice(0, 40);
  try {
    const out = await sample.json(
      `Translate each English string to simple, natural Hebrew for a chess learning app (short sentences, everyday words; standard Hebrew chess terms: מלך, מלכה, צריח, רץ, פרש, רגלי, שח, מט, החלפה). ` +
      `Keep every placeholder like ⟦0⟧ exactly as it is, in a sensible place. Keep player names and the app's villain names in English. ` +
      `Return only a JSON array of strings, in the same order, the same length.\n\n` + JSON.stringify(batch),
      { modelTier: 'quick' });
    if (Array.isArray(out)) batch.forEach((k, i) => { if (typeof out[i] === 'string' && out[i].trim()) cache[k] = out[i]; });
    save();
  } catch (e) {
    if (e && e.code === 'not_granted') sample = null; // the person said no: menus stay translated, the rest stays English
    busy = false; if (e && e.code === 'rate_limited') setTimeout(flush, 20000);
    for (const k of batch) queue.delete(k);
    return;
  }
  for (const k of batch) { for (const x of queue.get(k) || []) if (x.node.isConnected && cache[k] && x.node.nodeValue === x.raw) setv(x.node, x.raw.replace(x.s, unmask(cache[k], x.keep))); queue.delete(k); }
  busy = false;
  if (queue.size) setTimeout(flush, 100);
}
function walk(root) {
  if (lang !== 'he' || !root) return;
  if (root.nodeType === 3) return apply(root);
  ariaWalk(root);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) apply(n);
}
// does this English text have a static Hebrew form? (the word list, the sentence with its moves, numbers, names and dates masked, or a glued line
// sentence by sentence)
export const hasHebrew = str => { const s = str.trim(); if (!s || !latin(s) || DICT[s]) return true; const { t } = mask(s); if (!/[A-Za-z]{2}/.test(t) || HE[t]) return true; const lead = t.match(/^[:.,;·]\s+(\S[\s\S]*)$/); return !!(lead && HE[lead[1]]) || bySentence(s, k => HE[k]) != null; };
// that Hebrew, from the static dictionary alone; the line as it is when it has none
export function heLine(str) {
  const s = str.trim(); if (!latin(s) || !hasHebrew(s)) return str; if (DICT[s]) return DICT[s];
  const { t, keep } = mask(s); if (HE[t] || !/[A-Za-z]{2}/.test(t)) return unmaskHe(HE[t] || t, keep);
  const lead = t.match(/^([:.,;·]\s+)(\S[\s\S]*)$/); if (lead && HE[lead[2]]) return lead[1] + unmaskHe(HE[lead[2]], keep);
  return bySentence(s, k => HE[k]);
}
// hours as Hebrew says them: שעה, שעה וחצי, שעתיים, שעתיים וחצי, 3 שעות (the plural helper for the Today hours: never "2 שעות" or "1 שעות")
export const heHours = h => h === 0.5 ? 'חצי שעה' : h === 1 ? 'שעה' : h === 1.5 ? 'שעה וחצי' : h === 2 ? 'שעתיים' : h === 2.5 ? 'שעתיים וחצי' : `${h} שעות`;
// the names of the looks and board sets, in Hebrew (they are proper names, so the dictionary does not touch them)
const SET_HE = { club: 'ליל מועדון', arcade: 'ארקייד', study: 'חדר עיון', classic: 'קלאסי', neon: 'ניאון', marble: 'שיש', lava: 'לבה', metal: 'זהב וכסף', ice: 'קרח', glass: 'זכוכית', candy: 'ממתקים', pixel: 'פיקסלים',
  gameboy: 'גיים בוי', blueprint: 'שרטוט', chalk: 'לוח גיר', comic: 'קומיקס', bauhaus: 'באוהאוס', jade: 'ירקן ואלמוג', steam: 'סטימפאנק', space: 'חלל', ink: 'דיו', cyber: 'סייבר', spooky: 'ליל כל הקדושים', ocean: 'אוקיינוס' };
export const setName = (id, en) => lang === 'he' && SET_HE[id] ? SET_HE[id] : en;
export const getLang = () => lang;
// the names a screen reader says for the arrow and close buttons: an attribute is not text, so the walk sets these
const ARIA_HE = { Back: 'חזרה', Forward: 'קדימה', Start: 'להתחלה', End: 'לסוף', Close: 'סגירה' };
export const ariaName = (en, to = lang) => (to === 'he' && ARIA_HE[en]) || en;
function ariaWalk(root) {
  if (!root.querySelectorAll) return;
  for (const el of [root, ...root.querySelectorAll('[aria-label]')]) {
    const en = el.dataset?.ariaEn || el.getAttribute?.('aria-label');
    if (ARIA_HE[en]) { el.dataset.ariaEn = en; el.setAttribute('aria-label', ariaName(en)); }
  }
}
// One string in the current language, for text the page walk does not reach (an aria-label): the word list, else the dictionary by its key.
export function trNow(s) { if (lang !== 'he' || (ownTexts.includes(s) && s !== 'Other lines')) return s; // (a name of his, written whole: a board's title, js/bscreen.js)
  if (movesName(s)) return oneName(s); if (DICT[s]) return DICT[s]; const { t, keep } = mask(s); return HE[t] ? unmaskHe(HE[t], keep) : s; }
export function setLang(l) {
  lang = l === 'he' ? 'he' : 'en';
  try { localStorage.setItem('lang', lang); } catch (e) { /* none */ }
  document.documentElement.lang = lang; document.documentElement.classList.toggle('rtl', lang === 'he');
  if (lang === 'en') { ariaWalk(document.body); for (const n of touched) if (n.isConnected && orig.has(n)) n.nodeValue = orig.get(n); touched.clear(); }
  // switching to Hebrew: the page keeps its English until the dictionary is in, then is walked once (no half-translated page)
  if (lang === 'he') { if (heReady) walk(document.body); else loadHe().catch(() => {}).finally(() => { if (lang === 'he') walk(document.body); }); }
}
// -> a promise that is done when the dictionary of the language is ready (Hebrew: once loaded; the first screen waits for it)
// the language to open in: what he chose; else Hebrew only for a brand new visitor (nothing of this app saved) whose browser is Hebrew
export const startLang = (stored, hadData, navLang) => stored ? (stored === 'he' ? 'he' : 'en') : !hadData && /^(he|iw)\b/i.test(navLang || '') ? 'he' : 'en';
// names that came from the player's own files: nothing with one in it is ever sent away to be translated
let ownTexts = [];
export const setOwnTexts = list => { ownTexts = [...new Set(list)].filter(n => n && /[A-Za-z]{2}/.test(n)); };

export function initI18n() {
  // (window.__hadData: index.html notes it before any module has saved anything; unknown counts as used before)
  try { const nav = (navigator.languages && navigator.languages[0]) || navigator.language; lang = startLang(localStorage.getItem('lang'), window.__hadData !== false, nav); } catch (e) { lang = 'en'; }
  // the loading screen's words index.html already put in Hebrew: keep their English, so English can come back
  for (const [n, en] of window.__bootWords || []) { orig.set(n, en); touched.add(n); }
  setLang(lang);
  new MutationObserver(ms => { if (lang !== 'he' || !heReady) return; for (const m of ms) { if (m.type === 'characterData') { const n = m.target; if (!hebrew(n.nodeValue)) { orig.delete(n); apply(n); } } else for (const n of m.addedNodes) walk(n); } })
    .observe(document.body, { childList: true, subtree: true, characterData: true });
  (async () => { try { sample = (await window.claude?.use('sample')) || null; } catch (e) { sample = null; } if (lang === 'he' && heReady) walk(document.body); })();
  return lang === 'he' ? loadHe().catch(() => { heP = null; }) : Promise.resolve();
}
if (typeof window === 'undefined') await loadHe();
