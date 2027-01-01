// The lessons of puzzles show only checked ones (data/lesson-pz.json, tools/puzzle_lessons.mjs), around the solver's puzzle rating (js/puzzles.js,
// learning review 2026-12-17: they were far below his rating): from 100 under it to 150 over it, easy to hard, the motif at the first move first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as PZ from '../js/puzzles.js';
import { LESSONS } from '../js/lessons.js';
import { read, detectIn, likeness, openingKind, lastLook } from '../tools/puzzle_themes.mjs';
import { PER_LESSON, REFUSED } from '../tools/puzzle_lessons.mjs';

const { lessonTargets, pickLesson, LESSON_WINDOW } = PZ;
const json = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const SETS = { main: json('puzzles'), low: json('puzzles-low'), high: json('puzzles-high') };
const ROWS = new Map([...SETS.main, ...SETS.low, ...SETS.high].map(r => [r[0], r]));
const LIST = json('lesson-pz');
const THEMED = LESSONS.filter(L => L.theme);
const ids = s => (s ? s.split(' ') : []);
const listed = t => [...ids(LIST[t].a), ...ids(LIST[t].b)];
// Pillsbury's mate as the lesson describes it is rare: the whole data has seven
const LEAST = t => (t === 'pillsburysMate' ? 7 : 8);

// the app's own module, loaded as the app loads it
const real = globalThis.fetch;
globalThis.fetch = async url => { const text = readFileSync(new URL(`../${String(url).split('?')[0]}`, import.meta.url), 'utf8'); return { ok: true, text: async () => text, json: async () => JSON.parse(text) }; };
await PZ.load(); await PZ.loadExtra('low'); await PZ.loadExtra('high'); await PZ.loadLessons();
globalThis.fetch = real;

test('the targets run from 100 under his puzzle rating to 150 over it', () => {
  assert.deepEqual(LESSON_WINDOW, [-100, 150]);
  const t = lessonTargets(1919, 8);
  assert.equal(t.length, 8); assert.equal(t[0], 1819); assert.equal(t[7], 2069);
  assert.ok(t.every((x, i) => i === 0 || x > t[i - 1]), 'easy to hard');
  assert.equal(lessonTargets(700, 8)[0], 900, 'never under 900');
});

test('every lesson of puzzles has its checked list, and every id in it is a puzzle', () => {
  assert.deepEqual(Object.keys(LIST).sort(), THEMED.map(L => L.theme).sort());
  for (const L of THEMED) {
    const l = listed(L.theme);
    assert.ok(l.length >= LEAST(L.theme) && l.length <= PER_LESSON, `${L.id}: ${l.length}`);
    assert.equal(new Set(l).size, l.length, `${L.id}: an id twice`);
    assert.deepEqual(l.filter(id => !ROWS.has(id)), [], L.id);
    assert.equal(PZ.lessonList(L.theme).length, l.length, L.id);
  }
});

test('every listed puzzle passes its lesson\'s detector, at the move the list says', () => {
  for (const L of THEMED) for (const [k, at] of [['a', 0], ['b', 1]]) for (const id of ids(LIST[L.theme][k])) {
    assert.deepEqual(detectIn(L.theme, read(ROWS.get(id))), { at }, `${L.id} ${id}`);
  }
});

test('a puzzle is in one lesson only, a lesson holds few that look the same, and none a reader refused', () => {
  const where = new Map();
  for (const L of THEMED) {
    const seen = new Map();
    for (const id of listed(L.theme)) {
      assert.equal(where.get(id), undefined, `${id} in ${where.get(id)} and ${L.id}`); where.set(id, L.id);
      assert.ok(!REFUSED.has(id), `${L.id} ${id}`);
      for (const [k, most] of likeness(read(ROWS.get(id)))) { seen.set(k, (seen.get(k) || 0) + 1); assert.ok(seen.get(k) <= most, `${L.id} ${id}: ${k}`); }
    }
  }
});

test('"Tricks in the opening" is a mix: mates are at most half', () => {
  const kinds = listed('opening').map(id => openingKind(read(ROWS.get(id))));
  assert.ok(kinds.filter(k => k === 'mate').length * 2 <= kinds.length);
  for (const k of ['f7', 'pin', 'loose', 'fork']) assert.ok(kinds.includes(k), k);
});

test('none that the last look takes out is listed', () => {
  for (const L of THEMED) for (const id of listed(L.theme)) assert.equal(lastLook(L.theme, read(ROWS.get(id))), '', `${L.id} ${id}`);
});

test('no lesson can pick a puzzle outside its checked list', () => {
  for (const L of THEMED) {
    const ok = new Set(listed(L.theme)), pool = PZ.lessonList(L.theme), later = PZ.lessonLater(L.theme);
    for (const rating of [400, 900, 1300, 1700, 2100, 2600]) {
      const got = pickLesson(pool, rating, 8, new Set(), () => 0.3, later);
      assert.ok(got.every(p => ok.has(p.id)), L.id);
      assert.ok(PZ.pick({ list: pool, n: 2, target: rating }).every(p => ok.has(p.id)), `${L.id}: placement`);
    }
    assert.ok(ok.has(PZ.lessonExample(L.theme).id), `${L.id}: example`);
    // a whole list seen: nothing else is taken instead
    assert.deepEqual(pickLesson(pool, 1500, 8, ok, () => 0.3, later), [], L.id);
  }
  // and the app takes a lesson's puzzles from nowhere else
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(!app.includes('PZ.themeList('), 'a lesson must take PZ.lessonList');
  assert.ok(!app.includes('themes: [L.theme], n:'), 'the placement test takes the list');
  assert.equal(app.split('PZ.pickLesson(').length - 1, 1);
  assert.ok(app.includes('PZ.pickLesson(PZ.lessonList(L.theme),'));
});

test('the worked example shows the motif in the first move of the solver, four plies at most', () => {
  for (const L of THEMED) {
    const ex = PZ.lessonExample(L.theme);
    assert.ok(ids(LIST[L.theme].a).includes(ex.id), `${L.id}: ${ex.id}`);
    assert.ok(ex.moves.length - 1 <= 4, `${L.id}: ${ex.moves.length - 1} plies`);
    // every player can be shown it: in the set all load, or its row is in the lesson file
    assert.ok(SETS.main.some(r => r[0] === ex.id) || LIST[L.theme].x?.[0] === ex.id, `${L.id}: the example needs no other set`);
  }
});

test('every lesson finds 8 puzzles near ratings 700 to 2200 (the thin ones are named)', () => {
  const thin = [];
  const has = set => new Set(SETS[set].map(r => r[0]));
  const main = has('main'), low = has('low'), high = has('high');
  for (const L of THEMED) {
    const all = PZ.lessonList(L.theme), later = PZ.lessonLater(L.theme);
    for (const rating of [700, 1100, 1500, 1900, 2200]) {
      // what a player of that rating has loaded (js/app.js ensurePuzzles)
      const short = all.filter(p => main.has(p.id)).length < PZ.LESSON_SHORT; // (it then loads every set)
      const pool = all.filter(p => short || main.has(p.id) || (rating <= 1150 && low.has(p.id)) || (rating >= 2050 && high.has(p.id)));
      const got = pickLesson(pool, rating, 8, new Set(), () => 0.5, later);
      assert.equal(got.length, Math.min(8, pool.length), `${L.id} ${rating}`);
      const [lo, hi] = [lessonTargets(rating)[0], lessonTargets(rating)[7]];
      const near = got.filter(p => p.rating >= lo - 100 && p.rating <= hi + 100).length;
      if (near < 6) thin.push(`${L.id}@${rating} ${near}/8`);
    }
    assert.ok(all.length >= LEAST(L.theme), L.id);
  }
  console.log(`# thin near a rating: ${thin.join(', ') || 'none'}`);
  assert.ok(thin.length <= 20, thin.join(', '));
});

test('a puzzle with the motif at the second move is taken only when none with it at the first is as near, and stands last', () => {
  const p = (id, rating) => ({ id, rating, themes: ['x'] });
  const pool = [p('late', 1500), p('first', 1510), p('far', 1700)];
  assert.deepEqual(pickLesson(pool, 1600, 1, new Set(), () => 0, new Set(['late'])).map(x => x.id), ['first']);
  assert.deepEqual(pickLesson(pool, 1600, 3, new Set(), () => 0, new Set(['late'])).map(x => x.id), ['first', 'far', 'late']);
});

test('a theme with nothing near his rating still gives its closest puzzles', () => {
  const pool = [{ id: 'a', rating: 1200, themes: ['x'] }, { id: 'b', rating: 1300, themes: ['x'] }, { id: 'c', rating: 1400, themes: ['x', 'veryLong'] }];
  assert.deepEqual(pickLesson(pool, 1919, 3, new Set(), () => 0).map(p => p.id), ['a', 'b']);
});

test('the drills made from puzzles hold none that was taken out as wrong', () => {
  for (const f of ['conv-pz', 'easy-punish']) assert.deepEqual(json(f).items.map(r => r[0]).filter(id => !ROWS.has(id)), [], f);
});

test('every name, idea and pattern of the lessons has its Hebrew', async () => {
  const { loadHe, hasHebrew } = await import('../js/i18n.js'); await loadHe();
  const words = LESSONS.flatMap(L => [L.name, ...(L.idea || []), ...(L.theme ? [`White to move: ${PZ.lessonThemeName(L.theme)}. Find the best move.`] : [])]);
  assert.deepEqual(words.filter(s => !hasHebrew(s)), []);
});
