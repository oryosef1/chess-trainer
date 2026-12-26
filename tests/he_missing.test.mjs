// tools/he_missing.mjs runs on a screen's source, and the screen's sentences it found without Hebrew have one (2026-12-22).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { literals, visible, missingInSource } = await import('../tools/he_missing.mjs');
const { hasHebrew } = await import('../js/i18n.js');
await import('../js/i18n-he.js').then(() => new Promise(r => setTimeout(r)));
const { THEME_NAMES } = await import('../js/puzzles.js');
const { ENDGAMES } = await import('../js/endgames.js');

test('the tool reads a source without running it: comments and regular expressions are passed over', () => {
  const src = "// 'A comment to skip.'\nconst re = /'A pattern to skip.'/g;\nsay(`<p title=\"Flip the board\">Some words nobody has translated at all.</p>`);";
  assert.deepEqual(literals(src).map(x => x.line), [3]);
  assert.deepEqual(visible(literals(src)[0].text), ['Flip the board', 'Some words nobody has translated at all.']);
  assert.ok(missingInSource(src).some(x => x.text === 'Some words nobody has translated at all.'));
  assert.ok(!missingInSource(src).some(x => /skip/.test(x.text)));
});
test('it runs on js/app.js', () => {
  const out = JSON.parse(execFileSync(process.execPath, ['tools/he_missing.mjs', 'js/app.js'], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }));
  assert.ok(Array.isArray(out) && out.every(x => x.key && x.line));
});
test('the sentences it found on the screens have Hebrew', () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const said = ['Sign in with Google', 'Couldn\'t reach Chess.com:', 'Try again, or use a downloaded file.', 'Most of these were:', 'Out of the book:', 'Book move ✓', 'Longest thinks:',
    'Your checklist for this game', 'When the position is sharp, slow down: see his best reply before you move.'];
  for (const s of said) { assert.ok(src.includes(s.replace(/'/g, '\\\'')) || src.includes(s), `still on a screen: ${s}`); assert.ok(hasHebrew(s), s); }
  for (const s of ['He threatens Qh5, winning your knight on f3.', 'e4 was a little inaccurate (−5%). Better was d4.', '✕ Loose: e4 d5',
    'Tomorrow: 3 positions come back, plus up to 5 new ones from your games.', 'This one comes back tomorrow:', 'Two Knights and Max Lange']) assert.ok(hasHebrew(s), s);
});
test('every puzzle theme has Hebrew, alone and in the question above the board; every endgame rule too', () => {
  for (const t of Object.values(THEME_NAMES)) for (const s of [t, `Pattern: ${t}`, `White to move: ${t}. Find the best move.`, `Black to move: ${t}. Find the best move.`]) assert.ok(hasHebrew(s), s);
  for (const e of ENDGAMES) assert.ok(hasHebrew(e.hint), e.hint);
});
test('the end of an endgame lesson and of the other counted ends has no English inside the Hebrew', () => {
  // the next lesson's button is two pieces: the word, and the lesson's name (each a text node of its own, js/i18n.js)
  for (const s of ['Review:', 'Next:', ...ENDGAMES.flatMap(e => [e.name, e.name.split(':')[0]])]) assert.ok(hasHebrew(s), s);
  for (const s of ['1 of 2 done on the first try', '0 of 3 done on the first try', '1 of 2 found', '1 of 2 lines right']) assert.ok(hasHebrew(s), s);
});
