// Hebrew filled from one sentence for every piece and every count: the queen is feminine, and one is said "מסע אחד".
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');

const say = en => { const { t, keep } = mask(en); assert.ok(HE[t], `no Hebrew for ${en}`); return unmaskHe(HE[t], keep).replace(/[⁦⁩‏]/g, ''); };

test('one is said noun first, more than one as before', () => {
  assert.equal(say('Pattern: Mate in 1'), 'דפוס: מט במסע אחד');
  assert.equal(say('Pattern: Mate in 2'), 'דפוס: מט ב־2 מסעים');
  for (const n of ['1', '2']) assert.ok(!say(`White to move: Mate in ${n}. Find the best move.`).includes('1 מסעים'));
});

test('a queen is not told as a he, and the piece beside her keeps its own gender', () => {
  assert.match(say('You have to move it: Qd2.'), /להזיז את הכלי/);
  for (const s of ['Your queen on c5 was behind another piece on the line. It joins once that piece has gone.',
    'Your queen on c5 is pinned to your king, so it cannot take.', 'When the rook has taken, the queen behind it joins.']) {
    const { t } = mask(s); if (!HE[t]) continue;
    const he = say(s);
    assert.ok(!/(?:^| )(?:הוא|מצטרף|מרותק)(?=[ .,]|$)/.test(he), he);
  }
  assert.ok(!say('Yes. When the queen has taken, the rook behind it joins.').includes('מצטרף'));
});

test('a queen sentence leaves what is about another piece alone', async () => {
  const { queenFix } = await import('../js/i18n.js');
  const q = t => queenFix(t, ['queen']);
  assert.equal(q('ה⟦0⟧ תוקפת אותו.'), 'ה⟦0⟧ תוקפת אותו.');
  assert.equal(q('ה⟦0⟧ על אותו קו.'), 'ה⟦0⟧ על אותו קו.');
  assert.equal(q('מסע ה⟦0⟧ לא מרוויח.'), 'מסע ה⟦0⟧ לא מרוויח.');
  assert.equal(q('לקחת עם ה⟦0⟧ מיד נותן ל⟦1⟧ לרדוף.'), 'לקחת עם ה⟦0⟧ מיד נותן ל⟦1⟧ לרדוף.');
  assert.equal(q('ה⟦0⟧ והוא איבד זמן.'), 'ה⟦0⟧ והוא איבד זמן.');
  assert.equal(q('ה⟦0⟧ במקום לא טוב.'), 'ה⟦0⟧ במקום לא טוב.');
  assert.equal(q('ה⟦0⟧ שלך שוב חופשי.'), 'ה⟦0⟧ שלך שוב חופשית.');
  assert.equal(q('ה⟦0⟧ שלך מצטרף.'), 'ה⟦0⟧ שלך מצטרפת.');
});

test('after "עומד" the word for how she stands is an adverb and stays as it is', async () => {
  const { queenFix } = await import('../js/i18n.js');
  const q = t => queenFix(t, ['queen']);
  assert.equal(q('ה⟦0⟧ של השחור עומדת מצוין במרכז.'), 'ה⟦0⟧ של השחור עומדת מצוין במרכז.');
  assert.equal(q('ה⟦0⟧ עומד מצוין.'), 'ה⟦0⟧ עומדת מצוין.');
  assert.equal(q('ה⟦0⟧ מצוין.'), 'ה⟦0⟧ מצוינת.');
  const bad = Object.values(HE).filter(v => /⟦\d+⟧/.test(v)).map(v => queenFix(v, Array(12).fill('queen'))).filter(v => /עומדת (?:מצוינת|טובה|גרועה|רעה|חזקה)(?![א-ת])/.test(v));
  assert.deepEqual(bad, []);
});

// Sentences with a count that can be one: one has words of its own, never "1" before a plural noun.
test('a count of one has its own sentence, in English and in Hebrew', async () => {
  const { K } = await import('../js/skilltext.js');
  const { T } = await import('../js/persbottext.js');
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const inApp = ['One endgame position you misplayed: win or hold it now', 'one move left to make a capture or a pawn move', 'Prep: one new move today',
    'Prep: one new move today (game in ${d} days)', "won't fit before the game: ${", 'The one line: ${right} of 1 right',
    'The game is not added yet; it is waiting and goes on when it is back.', 'Your one costly move:'];
  assert.deepEqual(inApp.filter(s => !app.includes(s)), []);
  const lines = ['One endgame position you misplayed: win or hold it now', '50-move rule: one move left to make a capture or a pawn move, or the game is a draw.',
    'Prep: one new move today', 'Prep: one new move today (game in 3 days)', "Prep: new today: 1; won't fit before the game: 4. Learn the main lines first.",
    'The one line: 1 of 1 right', 'The one line: 0 of 1 right', 'The game is not added yet; it is waiting and goes on when it is back.', 'Your one costly move:',
    K.sumConv(1, 1), K.sumConv(0, 1), K.winConv(1, 1, 0), K.winConv(0, 1, 1), K.winConv(0, 1, 0), T.building(1)];
  for (const en of lines) assert.ok(!/(?:^|[^\d-])1 (?:\w+ )?(?:games|lines|positions|moves)/.test(en), en);
  for (const he of lines.map(say)) assert.ok(!/(?:^|[^\d])1 (?:ה)?(?:מסעים|משחקים|עמדות|ימים|וריאנטים)|(?:אחת|אחד) (?:סיום|חדשים|לעשות משחקים|מנצחים)/.test(he), he);
});
