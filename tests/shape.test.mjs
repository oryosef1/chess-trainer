// js/shape.js: what is refused, what is only trimmed, and that real data is neither (the whole load and restore paths: e2e/damaged.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDoc, checkMeta, checkProfiles } from '../js/shape.js';

const game = extra => ({ id: 'g', end: 1, color: 'w', san: ['e4'], uci: ['e2e4'], ev: [null, null], ...extra });
const check = (coll, id, d) => checkDoc(coll, id, structuredClone(d));

test('a game without what it is made of is refused', () => {
  for (const d of [{ id: 'g' }, game({ san: 'e4' }), game({ san: [null] }), game({ end: 'x' }), game({ color: 2 }), game({ id: 'h' }), game({ ev: 'x' }), game({ ev: [5] }), game({ startFen: 'x' }), null, [1], 'x']) assert.equal(check('games', 'g', d).doc, null, JSON.stringify(d));
});
test('a wrong part is left out and the game stays', () => {
  const r = check('games', 'g', game({ opp: 5, clk: 'x', cls: 'x', clsv: 3, _fens: ['x'] }));
  assert.ok(r.bad && r.doc.opp === '' && r.doc.clk.length === 0 && !('cls' in r.doc) && !('clsv' in r.doc) && !('_fens' in r.doc));
});
test('a card map keeps its good cards', () => {
  const r = check('deck', 'cards-w', { id: 'cards-w', tree: 'w', cards: { a: { due: '2027-01-01', reps: 1 }, b: null, c: { due: 4 } } });
  assert.ok(r.bad); assert.deepEqual(Object.keys(r.doc.cards), ['a']);
});
test('a damaged entry of his own openings is handed back to be kept', () => {
  const r = check('deck', 'own-w', { id: 'own-w', kind: 'own', lines: 'x', ans: { a: { san: 'e4' }, b: 3 } });
  assert.deepEqual(r.kept, { lines: 'x', ans: { b: 3 } }); assert.deepEqual(Object.keys(r.doc.ans), ['a']);
});
test('a settings field of a wrong kind moves to setAside, an earlier one of its name stays', () => {
  const { doc, bad } = checkMeta({ puz: 'x', seenFeat: ['a'], preps: [null, { id: 'p' }], setAside: { puz: 'older' } });
  assert.ok(bad);
  assert.deepEqual(doc.setAside, { puz: 'older', 'puz~2': 'x', preps: [null, { id: 'p' }] });
  assert.deepEqual(doc.preps, [{ id: 'p' }]); assert.deepEqual(doc.seenFeat, ['a']);
  const good = { puz: { rating: 1 }, x: 5, daily: null };
  assert.equal(checkMeta(good).doc, good);
});
test('a list of profiles keeps the good ones', () => {
  assert.deepEqual(checkProfiles([{ id: '', name: 'Me' }, null]), { list: [{ id: '', name: 'Me' }], aside: [null] });
  assert.deepEqual(checkProfiles('abc'), { list: [], aside: 'abc' });
});
test('the games the app ships with are all good', () => {
  const d = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const games = Array.isArray(d) ? d : d.games;
  assert.ok(games.length > 50);
  assert.deepEqual(games.filter(g => check('games', g.id, g).bad).map(g => g.id), []);
});
