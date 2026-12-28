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
