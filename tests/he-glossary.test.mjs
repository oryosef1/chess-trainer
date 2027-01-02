// The Hebrew glossary (docs/he-glossary.md) as tests: banned words, moves isolated left-to-right, one written after its noun, the queen feminine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HE } from '../js/i18n-he.js';
import { isolateMoves, unmaskHe, mask, heHours, rtlStart } from '../js/i18n.js';
import { BANNED, badPlural } from './he-glossary.mjs';

test('no banned chess word is in any Hebrew string', () => {
  const bad = [];
  for (const [k, v] of Object.entries(HE)) for (const [re, why] of BANNED) if (re.test(v)) bad.push(`${why}: ${k.slice(0, 50)} => ${v.slice(0, 70)}`);
  assert.equal(bad.length, 0, `${bad.length} strings:\n${bad.slice(0, 12).join('\n')}`);
});

test('no digit placeholder is glued to a plural ending, and no number is written before a noun in the wrong number', () => {
  const bad = Object.entries(HE).filter(([, v]) => /⟦\d+⟧(?:ים|ות)(?![א-ת])/.test(v) || badPlural(v)).map(([k, v]) => `${k.slice(0, 50)} => ${v.slice(0, 70)}`);
  assert.equal(bad.length, 0, bad.slice(0, 10).join('\n'));
});

test('an English singular with a number (only ever 1) has Hebrew with no number: "one" is written after its noun', () => {
  const keys = Object.keys(HE), set = new Set(keys), bad = [];
  for (const k of keys) {
    const re = /⟦(\d+)⟧((?: [A-Za-z-]+){1,3})/g; let m;
    while ((m = re.exec(k))) {
      const words = m[2].trim().split(' ');
      for (let n = 1; n <= words.length; n++) {
        const last = words[n - 1], tail = words.slice(n).join(' ');
        for (const pl of [last + 's', last.replace(/y$/, 'ies'), last + 'es']) {
          if (pl === last) continue;
          const k2 = k.slice(0, m.index) + `⟦${m[1]}⟧ ` + [...words.slice(0, n - 1), pl].join(' ') + (tail ? ' ' + tail : '') + k.slice(m.index + m[0].length);
          if (k2 !== k && set.has(k2) && HE[k].includes(`⟦${m[1]}⟧`)) bad.push(`${k.slice(0, 60)} => ${HE[k].slice(0, 60)}`);
        }
      }
    }
  }
  assert.equal(new Set(bad).size, 0, [...new Set(bad)].slice(0, 12).join('\n'));
});

test('a move in Hebrew text is one left-to-right unit, with its ? and ! and without its commas', () => {
  const I = (a, b) => `⁦${a}⁩${b ?? ''}`;
  assert.equal(isolateMoves('המסע 15.Qf3 חזק'), `המסע ${I('15.Qf3')} חזק`);
  assert.equal(isolateMoves('רוסולימו, 3.c3, 3.Bc4'), `רוסולימו, ${I('3.c3')}, ${I('3.Bc4')}`);
  assert.equal(isolateMoves('9...Qd5? 10.Re1+'), I('9...Qd5? 10.Re1+'));
  assert.equal(isolateMoves(isolateMoves('שיחקת 8.h3')), `שיחקת ${I('8.h3')}`);   // twice is once
  const { t, keep } = mask('He played 9...Qd5? and 15.Qf3');
  assert.equal(unmaskHe('שיחק ⟦0⟧ ו־⟦1⟧', keep), `שיחק ${I('9...Qd5')} ו־${I('15.Qf3')}`);
  assert.equal(unmaskHe('שיחק ⟦0⟧? ⟦1⟧', keep), `שיחק ${I('9...Qd5? 15.Qf3')}`);   // moves side by side are one unit, or right to left shows the second first
  assert.ok(t.includes('⟦0⟧?'));
});

test('the question mark that ends a Hebrew sentence is not the move\'s mark', () => {
  const I = a => `\u2066${a}\u2069`, { keep } = mask('Is it safe to play Qg5?');
  assert.equal(unmaskHe('האם בטוח לשחק ⟦0⟧?', keep), `האם בטוח לשחק ${I('Qg5')}?`);
  assert.equal(unmaskHe('אחרי ⟦0⟧!', keep), `אחרי ${I('Qg5!')}`);          // a "!" is the move's
  assert.equal(unmaskHe('⟦0⟧?', keep), I('Qg5?'));                          // a move alone keeps its mark
  assert.equal(unmaskHe('⟦0⟧?? מפסיד', keep), `${I('Qg5??')} מפסיד`);
});

test('the queen is feminine: the predicate after her takes its feminine form, the others stay masculine', () => {
  assert.equal(unmaskHe('ה⟦0⟧ מותקף.', ['queen']), 'המלכה מותקפת.');
  assert.equal(unmaskHe('ה⟦0⟧ שלך ב־⟦1⟧ כבר היה מותקף', ['queen', 'e4']), 'המלכה שלך ב־⁦e4⁩ כבר הייתה מותקפת');
  assert.equal(unmaskHe('ה⟦0⟧ מותקף.', ['rook']), 'הצריח מותקף.');
  assert.equal(unmaskHe('ה⟦0⟧ והפרש הוא שם', ['queen']), 'המלכה והפרש הוא שם');
  // she is what the move takes or hits: the verb joined with ו goes on about the piece that moves
  assert.match(unmaskHe('⟦0⟧ לוקח את ה⟦1⟧ שלך ותוקף את המלך', ['Nxd5', 'queen']), /את המלכה שלך ותוקף את המלך/);
  assert.match(unmaskHe('תוקף את ה⟦0⟧ שלך שעומד כאן', ['queen']), /שעומדת/);
});

test('the banned words are caught in every inflection (the regexes themselves)', () => {
  const hit = w => BANNED.some(([re]) => re.test(w));
  for (const w of ['אכילות', 'שלא אוכל כלום', 'אוכל לך את', 'אכול את התוקף', 'לאכול', 'הכאה', 'והאכילה', 'רוסט שבועי', 'מט מאולץ', 'מסע מהספר', 'מסע מספר הפתיחות', 'נשאר בהכנה', 'משחקי אמנים', 'לא מדויק']) assert.ok(hit(w), w);
  for (const w of ['לוקח', 'לקיחות', 'סיכום שבועי', 'מט כפוי', 'מסע מהתיאוריה', 'משחקי מאסטרים', 'אי־דיוק', 'הכנה ליריב']) assert.ok(!hit(w), w);
});

test('hours: 1 is שעה, 2 is שעתיים, otherwise N שעות (the Today hours pill and menu)', () => {
  assert.deepEqual([0.5, 1, 1.5, 2, 2.5, 3, 5, 8].map(heHours), ['חצי שעה', 'שעה', 'שעה וחצי', 'שעתיים', 'שעתיים וחצי', '3 שעות', '5 שעות', '8 שעות']);
  assert.ok(![...Array(9).keys()].map(h => heHours(h + 1)).some(t => /(?:^|\s)[12] שעות/.test(t)));
});

test('a full stop, colon or comma after a name or move stays outside its isolate, so it shows on the left', () => {
  assert.equal(unmaskHe('נגד ⟦0⟧.', ['Zorvanu']), 'נגד \u2066Zorvanu\u2069.');
  assert.equal(unmaskHe('נגד ⟦0⟧: הדרקון', ['4...g6']), 'נגד \u20664...g6\u2069: הדרקון');
  assert.equal(unmaskHe('שיחקת ⟦0⟧, ואז', ['Qf3']), 'שיחקת \u2066Qf3\u2069, ואז');
});

// ---- Voice: buttons are commanded, coach and instruction sentences are spoken in the future ----
import fs from 'node:fs';
import { IMPERATIVE_TO_FUTURE, startsInFuture, startsInImperative, isSentenceKey, bareImperatives } from './he-glossary.mjs';
const root = new URL('..', import.meta.url).pathname;
const read = f => fs.readFileSync(root + f, 'utf8');
// the word list in js/i18n.js (menus and buttons that switch at once), read from the source
const DICT = (() => { const s = read('js/i18n.js'), a = s.indexOf('const DICT = {'), b = s.indexOf('\n};', a); return new Function('return ' + s.slice(a + 13, b + 3))(); })();
const heOf = k => HE[k] ?? DICT[k];
// every literal button label in the app, as the code writes it: <button ...>Label</button>, and the board screen's btns(['id', 'Label']) and menuAdd rows
const rowLabels = src => src.split('\n').filter(l => /btns\(|menuAdd\(/.test(l)).flatMap(l => [...l.matchAll(/\['[\w-]+', '([^'$<{}]+)'(?=, '|\])/g)].map(m => m[1]));
const STATIC_BUTTONS = [...new Set(['js/app.js', 'js/rvlines.js', 'js/settingsui.js'].flatMap(f => { const src = read(f); return [...[...src.matchAll(/<button\b[^>]*>([^<${}]+)<\/button>/g)].map(m => m[1]), ...rowLabels(src)].map(t => t.trim().replace(/\\'/g, "'")); }))].filter(t => /[A-Za-z]/.test(t));
// Buttons and tiles whose label is a command, by hand: the ones set by a variable that the scan above cannot see (js/*text.js, drill names, the tree and plan buttons).
const BUTTON_KEYS = [
  'Start', 'Check', 'Review now', 'Learn it', 'Show answer', 'Try again', 'Undo', 'Restart', 'Skip', 'Play', 'Play on', 'Play on from here', 'Analyze here', 'Continue',
  'Learn the next one', 'Review it', 'Show me', 'End run', 'Take it back', 'Change my line', 'It holds: check it', 'Clear tap', 'Review misses now', 'Start the game',
  'Now stop it', 'Find his reply', 'Win the won position', 'Play the engine', 'Learn', 'Play the coach', 'Scout an opponent', 'Scout him', 'Start the lesson', 'Play the next one',
  'Replay your own endgames', 'Save backup file', 'Add a profile', 'Start the drill', 'Save', 'Check now', 'Show line', 'Retry', 'Retry a mistake', 'Close', 'Try to fix it',
  'Start training', 'Keep my move', 'Play the book move', 'Try another move', 'Check the plan', 'Play it and go on', 'Practise this line', 'Pick what to practise', 'Pick your look',
  'Stop', 'Stop here', 'Keep playing', 'Practise it', 'Dismiss', 'Add to my surprises', 'Open on the board', 'Hide this prep', 'Delete this prep', 'Delete this line',
  'Tap again to delete', 'Tap again to sign out', 'Open on chess.com', 'Open on Lichess', 'Start review', 'Check for new games', 'Review your last game', 'Review your last loss',
  'Replay the turning point', 'Show the better move', 'Show the answer', 'Choose backup file', 'Choose the downloaded file', 'Open the line', 'Find the win you missed',
  'Download this month\'s games', 'Download your newest Lichess games', 'Review game ⟦0⟧', 'Review last game', 'Review that game', 'Start ⟦0⟧ minutes', 'Start the full day', 'Start warm-up', 'Start tactics', 'Start openings', 'Start endgames', 'Start lessons', 'Start placement test',
  'Start the structure', 'Start Learn ⟦0⟧', 'Play game ⟦0⟧', 'Do a few puzzles', 'See your day', 'Review the lesson',
  'Test it on this device', 'Show your best answer', 'Solve it', 'Learn it, then spar it',
];

// the buttons whose Hebrew is in the future: [] when every button is commanded
const futureButtons = (he, keys) => keys.filter(k => he(k) !== undefined && startsInFuture(he(k))).map(k => `${k} => ${he(k)}`);
test('a button is commanded, never in the spoken future (בחר, שחק, הזז, לחץ; not תבחר, תשחק)', () => {
  assert.ok(STATIC_BUTTONS.length > 80, `the scan found ${STATIC_BUTTONS.length} literal buttons: the pattern broke`);
  const keys = [...new Set([...STATIC_BUTTONS, ...BUTTON_KEYS, ...Object.keys(DICT)])];
  assert.deepEqual(BUTTON_KEYS.filter(k => heOf(k) === undefined), [], 'a listed button has no Hebrew');
  const bad = futureButtons(heOf, keys);
  assert.equal(bad.length, 0, `${bad.length} buttons in the future:\n${bad.join('\n')}`);
  // the check does fail on a button written in the future
  assert.deepEqual(futureButtons(k => ({ Play: 'תשחק', Pick: 'בחר', Tap: 'ותלחץ' })[k], ['Play', 'Pick', 'Tap']), ['Play => תשחק', 'Tap => ותלחץ']);
});

// the lines of the opening trees are coach text even when short ("Take the centre")
const TREE = ['dragon', 'caro', 'grunfeld', 'najdorf', 'white', 'opening', 'dtree'].map(n => read(`js/${n}.js`)).join('\n');
test('a coach or instruction sentence has no bare command where the spoken future is the rule (תבחר, not בחר)', () => {
  const buttons = new Set([...STATIC_BUTTONS, ...BUTTON_KEYS, ...Object.keys(DICT)]);
  const bad = [];
  for (const [k, v] of Object.entries(HE)) {
    if (buttons.has(k) || !isSentenceKey(k, TREE)) continue;
    const w = bareImperatives(v, k);
    if (w.length) bad.push(`${w.join(' ')} | ${k.slice(0, 60)} => ${v.slice(0, 90)}`);
  }
  assert.equal(bad.length, 0, `${bad.length} sentences:\n${bad.slice(0, 15).join('\n')}`);
  // a button's name in quotes is not a command to him; the same word outside the quotes is
  assert.deepEqual(bareImperatives('תלחץ על "התחל מחדש" בשביל עוד ניסיון.', 'Tap Restart.'), []);
  assert.ok(bareImperatives('תלחץ על "בדוק". התחל מחדש.', 'Tap Check. Restart.').length);
});

test('the voice checks themselves: commands are found where they start a clause, never inside a button name or a noun', () => {
  assert.deepEqual(bareImperatives('קודם תחשוב, ואז בחר את המסע.'), ['בחר']);
  assert.deepEqual(bareImperatives('תעשה מסע על הלוח. לחץ על המשבצת.', 'Tap the square.'), ['לחץ']);
  assert.deepEqual(bareImperatives('תבחר את המסע ותשחק אותו.'), []);
  assert.deepEqual(bareImperatives('לחץ על בדוק ואז תמשיך.'), ['לחץ'].filter(() => false));   // a button name after על is not a command; לחץ needs "Tap" in the key
  assert.deepEqual(bareImperatives('לחץ על בדוק', 'Tap Check'), ['לחץ']);
  assert.deepEqual(bareImperatives('לחץ על ⟦0⟧', 'Pressure on ⟦0⟧'), []);   // "pressure on", not "press"
  assert.deepEqual(bareImperatives('הלבן מצא הגנה.'), []);   // a past tense after its subject
  assert.ok(startsInFuture('תבחר מסע') && startsInFuture('ותשחק') && !startsInFuture('בחר מסע') && !startsInFuture('תוכנית'));
  assert.ok(startsInImperative('בחר מסע') && !startsInImperative('תבחר'));
  assert.equal(IMPERATIVE_TO_FUTURE['בחר'], 'תבחר');
  assert.ok(isSentenceKey('Pick a move.') && isSentenceKey('Pick a move, then think about what he wants to do next') && !isSentenceKey('Pick a move') && !isSentenceKey('Play on · You are White. The engine plays Black.'));
});

test('no number is followed by a Latin unit in Hebrew: right to left shows it backwards ("MB 100")', () => {
  const bad = Object.values(HE).filter(v => /(\d|⟦\d+⟧) ?(KB|MB|GB|ms|s|min|px)(?![A-Za-z0-9])/.test(v));
  assert.deepEqual(bad, []);
});

test('a black move keeps its dots inside its isolate, and the sentence\'s full stop stays outside', () => {
  const { keep } = mask('Hit the knight with ...Nf6.');
  assert.equal(unmaskHe('תתקוף את ה⟦0⟧ עם ...⟦1⟧.', keep), 'תתקוף את הפרש עם \u2066...Nf6\u2069.');
  assert.equal(isolateMoves('תתקוף עם ...Bf5.'), 'תתקוף עם \u2066...Bf5\u2069.');
});

test('a Hebrew line that starts with a move begins with a right-to-left mark (Safari lays it out from the left otherwise)', () => {
  assert.equal(rtlStart('\u2066...Nf6\u2069, תוקף את הפרש'), '\u200f\u2066...Nf6\u2069, תוקף את הפרש');
  assert.equal(rtlStart(rtlStart('\u2066...Nf6\u2069 מיד')), rtlStart('\u2066...Nf6\u2069 מיד'));
  assert.equal(rtlStart('תשחק \u2066...Nf6\u2069'), 'תשחק \u2066...Nf6\u2069');   // Hebrew first: nothing to add
  assert.equal(rtlStart('\u2066...Nf6\u2069'), '\u2066...Nf6\u2069');               // a move alone stays as it is
});

test('moves joined by a hyphen share one isolate (apart, "d4-e5" shows as "e5-d4" in Hebrew)', () => {
  assert.equal(isolateMoves('השרשרת d4-e5 שלו'), 'השרשרת \u2066d4-e5\u2069 שלו');
  assert.equal(isolateMoves('שוב \u2066...Nh6\u2069-\u2066f7\u2069, ואז'), 'שוב \u2066...Nh6-f7\u2069, ואז');
  assert.equal(isolateMoves('אלכסון b8-h2.'), 'אלכסון \u2066b8-h2\u2069.');
});

test('a button name inside a Hebrew sentence stands in quotes, as the button is written (תלחץ על "בדוק")', () => {
  const NAMES = { Check: 'בדוק', Done: 'סיום', Stop: 'עצור', 'It is safe': 'זה בטוח', Safe: 'בטוח' };
  const bad = [];
  for (const [k, v] of Object.entries(HE)) for (const [en, he] of Object.entries(NAMES)) {
    if (!new RegExp(`\\b(?:[Tt]ap|[Pp]ress) ${en}\\b|\\bThen ${en}\\.`).test(k)) continue;
    if (v.includes(he) && !v.includes(`"${he}"`)) bad.push(`${k.slice(0, 60)} => ${v.slice(0, 90)}`);
  }
  assert.equal(bad.length, 0, `${bad.length} strings:\n${bad.join('\n')}`);
});

// ---- the release audit of the words, 2027-01-01 ----
test('no file of the app calls the reader "מפגר" (an insult): only the backward pawn keeps the word', () => {
  const INSULT = /אתה מפגר|הוא מפגר|את מפגרת|מפגר(?:ים)? (?:בהתפתחות|בפיתוח)|הפיתוח \S+ מפגר/;
  const files = ['index.html', 'view.html', ...fs.readdirSync(root + 'js').filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
  assert.deepEqual(files.filter(f => INSULT.test(read(f))), []);
});

test('a pawn named by its file is "רגלי ה־h", and a forced mate against the reader is not a "danger of mate"', () => {
  const wrong = [], danger = [];
  for (const [k, v] of Object.entries(HE)) {
    for (const [, f, n] of k.matchAll(/\b([a-h])-⟦(\d+)⟧/g)) if (new RegExp(`(?<![א-ת])[ושמכ]{0,2}ה⟦${n}⟧ ב־${f}(?![1-8a-z0-9])`).test(v)) wrong.push(`${k} => ${v}`);
    if (/getting mated in/.test(k) && !(v.includes('מט') && !v.includes('בסכנת מט'))) danger.push(`${k} => ${v}`);
  }
  assert.deepEqual(wrong.slice(0, 5), []);
  assert.deepEqual(danger.slice(0, 5), []);
  assert.equal(HE['You were winning. After ⟦0⟧ you are getting mated in ⟦1⟧.'], 'היית בעמדה מנצחת. אחרי ⟦0⟧ אתה בעמדה מפסידה, עם מט כפוי נגדך ב־⟦1⟧.');
});
