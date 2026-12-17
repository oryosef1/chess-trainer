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
});
test('plain numbers, moves and already isolated signs are left alone', () => {
  assert.equal(isolateSigns('15 מתוך 50'), '15 מתוך 50');
  assert.equal(isolateSigns('Qh5+ 1-0'), 'Qh5+ 1-0');
  assert.equal(isolateSigns('a+4'), 'a+4');
  const done = `${LRI}+4${PDI} למחר`; assert.equal(isolateSigns(done), done);
});
