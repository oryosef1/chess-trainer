// The Hebrew glossary (docs/he-glossary.md) as tests: banned words, moves isolated left-to-right, one written after its noun, the queen feminine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HE } from '../js/i18n-he.js';
import { isolateMoves, unmaskHe, mask } from '../js/i18n.js';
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
  assert.equal(unmaskHe('שיחק ⟦0⟧? ⟦1⟧', keep), `שיחק ${I('9...Qd5?')} ${I('15.Qf3')}`);
  assert.ok(t.includes('⟦0⟧?'));
});

test('the queen is feminine: the predicate after her takes its feminine form, the others stay masculine', () => {
  assert.equal(unmaskHe('ה⟦0⟧ מותקף.', ['queen']), 'המלכה מותקפת.');
  assert.equal(unmaskHe('ה⟦0⟧ שלך ב־⟦1⟧ כבר היה מותקף', ['queen', 'e4']), 'המלכה שלך ב־⁦e4⁩ כבר הייתה מותקפת');
  assert.equal(unmaskHe('ה⟦0⟧ מותקף.', ['rook']), 'הצריח מותקף.');
  assert.equal(unmaskHe('ה⟦0⟧ והפרש הוא שם', ['queen']), 'המלכה והפרש הוא שם');
});
