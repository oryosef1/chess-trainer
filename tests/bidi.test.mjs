// Hebrew text direction helpers (js/i18n.js isolateSigns): a signed number stays one left-to-right unit in right-to-left text (L4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isolateSigns } from '../js/i18n.js';

const LRI = '⁦', PDI = '⁩';
test('a sign stays with its number', () => {
  assert.equal(isolateSigns('+4 למחר'), `${LRI}+4${PDI} למחר`);
  assert.equal(isolateSigns('הדירוג עלה (+50)'), `הדירוג עלה (${LRI}+50${PDI})`);
  assert.equal(isolateSigns('−56 נקודות'), `${LRI}−56${PDI} נקודות`);
  assert.equal(isolateSigns('+2.5%'), `${LRI}+2.5%${PDI}`);
  assert.equal(isolateSigns('כאן על +5.3.'), `כאן על ${LRI}+5.3${PDI}.`); // the full stop is the sentence's, not the number's
});
test('an ASCII minus is a sign too, and a hyphen that is not one is left alone', () => {
  assert.equal(isolateSigns('דירוג -18'), `דירוג ${LRI}-18${PDI}`);
  assert.equal(isolateSigns('עלה (-12).'), `עלה (${LRI}-12${PDI}).`);
  assert.equal(isolateSigns('ו־1-0, ב־2026-12-26, 3 - 4'), 'ו־1-0, ב־2026-12-26, 3 - 4');
});
test('plain numbers, moves and already isolated signs are left alone', () => {
  assert.equal(isolateSigns('15 מתוך 50'), '15 מתוך 50');
  assert.equal(isolateSigns('Qh5+ 1-0'), 'Qh5+ 1-0');
  assert.equal(isolateSigns('a+4'), 'a+4');
  const done = `${LRI}+4${PDI} למחר`; assert.equal(isolateSigns(done), done);
});
test('"...Nf6" keeps its dots inside the left-to-right isolate with its move, and the key keeps them in the text', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {} };
  const { mask, unmaskHe } = await import('../js/i18n.js');
  const m = mask('Prepares ...Nf6. Then 11... O-O and …e5');
  assert.equal(m.t, 'Prepares ...⟦0⟧. Then ⟦1⟧ and …⟦2⟧');
  assert.deepEqual(m.keep, ['...Nf6', '11... O-O', '…e5']);
  assert.equal(unmaskHe('מכין את ...⟦0⟧. אחר כך ⟦1⟧ ו־…⟦2⟧', m.keep), `מכין את ${LRI}...Nf6${PDI}. אחר כך ${LRI}11... O-O${PDI} ו־${LRI}…e5${PDI}`);
  assert.equal(unmaskHe('מכין את ⟦0⟧.', m.keep), `מכין את ${LRI}...Nf6${PDI}.`, 'a Hebrew string without the dots still shows them');
  assert.equal(unmaskHe('⟦0⟧ רגלי', mask('Nf3 pawn').keep), `${LRI}Nf3${PDI} רגלי`, 'a move without dots and a piece name as before');
});
test('a castling check is one move: "O-O+" stays together instead of showing "+O-O"', async () => {
  const { mask } = await import('../js/i18n.js');
  assert.deepEqual(mask('He plays O-O-O+ and Kb1').keep, ['O-O-O+', 'Kb1']);
  assert.equal(mask('O-O# wins').t, '⟦0⟧ wins');
});
test('a drill rating that went down shows its minus with the number: "(−12)", not "(12-)"', async () => {
  const { mask, unmaskHe } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  const { t, keep } = mask('Drill rating 1388 (-12).');
  assert.ok(isolateSigns(unmaskHe(HE[t], keep)).includes(`(${LRI}−12${PDI})`), HE[t]);
});
