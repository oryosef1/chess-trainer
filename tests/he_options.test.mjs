// Hebrew answer options: the choices of one question are in one verb form. Command ("קח"), second person future ("תיקח"), infinitive ("לקחת")
// and the impersonal present ("לוקחים") never stand next to each other ("אל תיקח" is the same in both registers). Collected from the courses, the question texts and the two-button rows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { IMPERATIVE_TO_FUTURE } from './he-glossary.mjs';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { trNow, setLang } = await import('../js/i18n.js');
try { setLang('he'); } catch (e) { /* no page to walk: the language is set, which is all trNow needs */ }

const words = s => s.split(' ');
const FORMS = {
  command: new Set([...Object.keys(IMPERATIVE_TO_FUTURE), ...words('השאר הגן התעלם חכה תמוך הסג התרחק הישאר הכה הרווח זכה רוץ קפוץ רתק ברח פרוץ העמק הקרב הימנע')]),
  future: new Set([...Object.values(IMPERATIVE_TO_FUTURE), ...words('תביא תגן תחכה תכין תסוג תערער תצא תצריח תשאיר תתעלם תתרחק תישאר תזכה תרוץ תרוויח תקפוץ תרתק תברח תפרוץ תעמיק תקריב תימנע תתמוך תכה')]),
  infinitive: new Set(words('לאבד לברוח לבדוק לגרש לדחוף להביא להגיע להגן להזיז להחביא להחזיק להחזיר להחליף להילחם להימנע להישאר להכות להמשיך להעמיק להצריח להקריב להרוויח להשאיר להשתמש להתחיל להתעלם להתפתח להתקיף להתרחק לדחוק להציע לעשות לבקש לזוז לזכות לחטוף לחכות לחסום לכוון ללכוד לנצח לנצל לסגור לסגת לספור לעבור לעצור לפרוץ לפרק לפתוח לפתח לצאת לקחת לקפוץ לרדת לרוץ לרתק לשחק לשחרר לשים לשמור לתמוך לתפוס לתקוף לתת')),
  impersonal: new Set(words('מתעלמים מכים בורחים נשארים מחליפים לוקחים דוחפים משחקים מחכים בורח')),
};
// the form of an option is that of its first Hebrew word (after a move, a "no," or a "yes,"); null: it does not open with a verb
function formOf(he) {
  const w = he.replace(/[⁦-⁩]/g, '').replace(/^((כן|לא), |לא )/, '').match(/[א-ת][א-ת׳״'-]*/)?.[0];
  return w ? Object.keys(FORMS).find(f => FORMS[f].has(w) || (w[0] === 'ו' && FORMS[f].has(w.slice(1)))) || null : null;
}

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const list = d => readdirSync(new URL('../' + d, import.meta.url));
async function questions() {
  const out = new Map(), seen = new Set();
  const add = (src, texts) => { if (texts.length > 1 && texts.every(t => typeof t === 'string' && t)) out.set(texts.join(' | '), { src, texts }); };
  const walk = (o, src) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o);
    if (Array.isArray(o.options)) add(src, o.options.map(x => (typeof x === 'string' ? x : x?.t)));
    for (const k of Object.keys(o)) { // the texts of the lessons' questions: q1a q1b q1c, exTradeKeep exTradeTake
      if (/^q\d+a$/.test(k)) add(src, ['a', 'b', 'c', 'd'].map(c => o[k.slice(0, -1) + c]).filter(Boolean));
      if (/Keep$/.test(k)) add(src, [o[k], o[k.replace(/Keep$/, 'Take')]]);
      walk(o[k], src);
    }
  };
  for (const f of list('js').filter(f => f.endsWith('.js') && !/^i18n|^app\.js|^gamepage\.js|worker|firebase|^fb\.js|^store\.js|^skillwork\.js/.test(f))) walk(await import('../js/' + f), 'js/' + f);
  for (const f of list('data').filter(f => /^struct-.*\.json$/.test(f))) walk(JSON.parse(read('data/' + f)), 'data/' + f);
  // the answer buttons of a screen: btns([id, label], [id, label])
  for (const line of read('js/app.js').split('\n').filter(l => l.includes('btns(['))) add('js/app.js', [...line.matchAll(/\['[\w-]+', '((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
  return [...out.values()];
}

test('the choices of one question are in one Hebrew verb form', async () => {
  const all = await questions();
  assert.ok(all.length > 900, `questions found: ${all.length}`);
  assert.equal(formOf(trNow('Yes, trade')), 'command', 'the dictionary is read');
  const mixed = [];
  for (const q of all) {
    const he = q.texts.map(t => trNow(t)), forms = new Set(he.map(formOf).filter(Boolean));
    if (forms.size > 1) mixed.push(`${q.src}: ${he.map((h, i) => `${formOf(h) || '-'}: ${h} (${q.texts[i]})`).join(' || ')}`);
  }
  assert.deepEqual(mixed, []);
});

test('"you are a piece down" is natural Hebrew, for a pawn and for the queen', () => {
  assert.match(trNow('After Bxd5 you are just a pawn down.'), /יש לך רק רגלי אחד פחות\.$/);
  assert.match(trNow('After Bxd5 you are just a queen down.'), /יש לך רק מלכה אחת פחות\.$/);
});
