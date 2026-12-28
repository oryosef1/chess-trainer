import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORDS, wordsIn, meaning } from '../js/words.js';
import { ariaName } from '../js/i18n.js';
import { T as CV } from '../js/convtext.js';

const ids = s => wordsIn(s).map(f => f.id);

test('a word a newcomer may not know is found, in English and in Hebrew, with its Hebrew prefixes', () => {
  assert.deepEqual(ids('Your repertoire: the Alapin, little theory, no counterplay.'), ['repertoire', 'alapin', 'theory', 'counterplay']);
  assert.deepEqual(ids('An isolated pawn. An inaccuracy. Copy FEN or PGN. You win material: +0.3.'), ['isolated', 'inaccuracy', 'fen', 'pgn', 'material', 'score']);
  assert.deepEqual(ids('בוריאנט הזה של הרפרטואר יש אי־דיוק, החמצה וחומר'), ['line', 'repertoire', 'inaccuracy', 'miss', 'material']);
  assert.deepEqual(ids('וריאנטים, החמצות, משחק נגדי, רגלי מבודד'), ['line', 'miss', 'counterplay', 'isolated']);
});

test('ordinary words, moves and whole numbers are not marked', () => {
  assert.deepEqual(ids('You win a knight in 3 moves, +6 or mate. 15.Qf3 e4, 1.0 pawns.'), []);
  assert.deepEqual(ids('המחשב חושב על המסע'), []);
});

test('every word has one short meaning in both languages', () => {
  for (const w of WORDS) for (const lang of ['en', 'he']) {
    const s = meaning(w.id, lang);
    assert.ok(s && s.length <= 90, `${w.id} ${lang}: ${s}`);
  }
  assert.match(meaning('miss', 'he'), /[א-ת]/);
});

test('the drills about a won position say "minimum", not "floor"', () => {
  const said = Object.values(CV).map(v => typeof v === 'function' ? String(v(1, 2, 'e4')) : JSON.stringify(v)).join(' ');
  assert.doesNotMatch(said, /\bfloor\b/i);
  const he = readFileSync(new URL('../js/i18n-he-conv.js', import.meta.url), 'utf8');
  assert.doesNotMatch(he, /רצפה|התרגיל להעניש/);
});

test('the arrow buttons have Hebrew names for a screen reader', () => {
  for (const en of ['Back', 'Forward', 'Start', 'End', 'Close']) {
    assert.match(ariaName(en, 'he'), /^[א-ת ]+$/, en);
    assert.equal(ariaName(en, 'en'), en);
  }
});

test('a row\'s own words, where a tap opens the row and cannot explain, are plain', () => {
  const row = readFileSync(new URL('../js/gamesui.js', import.meta.url), 'utf8').match(/sub: '(Set up a position[^']*)'/)[1];
  assert.deepEqual(ids(row), []);
});
