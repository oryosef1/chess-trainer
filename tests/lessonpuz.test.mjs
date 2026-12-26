// Tactics lessons pick their puzzles around the solver's puzzle rating (js/puzzles.js, learning review 2026-12-17: they were far below the
// solver's rating): from 100 under it to 150 over it, easy to hard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessonTargets, pickLesson, LESSON_WINDOW } from '../js/puzzles.js';

const rows = JSON.parse(readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8')).map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
const theme = t => rows.filter(p => p.themes.includes(t));

test('the targets run from 100 under his puzzle rating to 150 over it', () => {
  assert.deepEqual(LESSON_WINDOW, [-100, 150]);
  const t = lessonTargets(1919, 8);
  assert.equal(t.length, 8); assert.equal(t[0], 1819); assert.equal(t[7], 2069);
  assert.ok(t.every((x, i) => i === 0 || x > t[i - 1]), 'easy to hard');
  assert.equal(lessonTargets(700, 8)[0], 900, 'never under 900');
});
test('a forks lesson gets 8 puzzles inside the window, easy to hard, none seen before', () => {
  const pool = theme('fork'), seen = new Set(pool.filter(p => p.rating > 1900 && p.rating < 1950).slice(0, 20).map(p => p.id));
  const got = pickLesson(pool, 1919, 8, seen, () => 0.5);
  console.log(`# forks lesson at 1919: ${got.map(p => p.rating).join(', ')}`);
  assert.equal(got.length, 8);
  assert.ok(got.every(p => p.rating >= 1819 - 40 && p.rating <= 2069 + 40), got.map(p => p.rating).join(','));
  assert.ok(got.every((p, i) => i === 0 || p.rating >= got[i - 1].rating));
  assert.ok(got.every(p => !seen.has(p.id) && !p.themes.includes('veryLong')));
  assert.equal(new Set(got.map(p => p.id)).size, 8);
});
test('every tactics lesson theme finds its 8 puzzles near the solver\'s rating', async () => {
  const { LESSONS } = await import('../js/lessons.js');
  for (const L of LESSONS.filter(x => x.theme)) {
    const got = pickLesson(theme(L.theme), 1919, 8, new Set(), () => 0.5);
    const inWin = got.filter(p => p.rating >= 1779 && p.rating <= 2109).length;
    assert.equal(got.length, 8, L.id);
    assert.ok(inWin >= 6, `${L.id}: ${got.map(p => p.rating).join(',')}`);
  }
});
test('a theme with nothing near his rating still gives its closest puzzles', () => {
  const pool = [{ id: 'a', rating: 1200, themes: ['x'] }, { id: 'b', rating: 1300, themes: ['x'] }, { id: 'c', rating: 1400, themes: ['x', 'veryLong'] }];
  assert.deepEqual(pickLesson(pool, 1919, 3, new Set(), () => 0).map(p => p.id), ['a', 'b']);
});
