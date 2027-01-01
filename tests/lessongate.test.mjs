// Every lesson item the app shows was read by a fresh reader (docs/specs/2026-12-31-lesson-check.md; tools/lesson_gate.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SETS, NOT_READ, REVIEW_DIR, itemHash, problems, sheet, sampleOf, MAX_POOR } from '../tools/lesson_gate.mjs';

test('the hash is of the content, not of the order of the keys', () => {
  assert.equal(itemHash({ a: 1, b: [2, { c: 'x', d: undefined }] }), itemHash({ b: [2, { c: 'x' }], a: 1 }));
  assert.notEqual(itemHash({ a: 1 }), itemHash({ a: 2 }));
  assert.match(itemHash({ a: 1 }), /^[0-9a-f]{16}$/);
});

test('a new, changed or refused item fails; a read one passes', () => {
  const set = { id: 'x' }, items = [{ id: 'a', item: { fen: '1' } }];
  const yes = { h: itemHash(items[0].item), ok: true, by: 'reader', note: '' };
  assert.deepEqual(problems(set, items, { a: yes }), []);
  assert.equal(problems(set, items, {}).length, 1);
  assert.equal(problems(set, [{ id: 'a', item: { fen: '2' } }], { a: yes }).length, 1);
  assert.equal(problems(set, items, { a: { ...yes, ok: false } }).length, 1);
});

test('a machine-made set needs a sample read on the file as it is', () => {
  const set = { id: 'x', sample: 2 }, items = [1, 2, 3].map(n => ({ id: String(n), item: { n } }));
  const all = { h: itemHash(items.map(x => x.item)), ok: true, by: 'reader', sample: sampleOf(items, 2).map(x => x.id) };
  assert.deepEqual(problems(set, items, { '*': all }), []);
  assert.equal(problems(set, items.slice(1), { '*': all }).length, 1, 'the file changed');
  assert.equal(problems(set, items, { '*': all, 2: { h: itemHash({ n: 2 }), ok: false, by: 'reader' } }).length, 1, 'a poor row is still there');
  assert.equal(MAX_POOR(30), 2);
});

for (const set of SETS) test(`${set.id}: every item read`, t => {
  const items = set.items();
  assert.ok(items.length, 'no items');
  assert.equal(new Set(items.map(x => x.id)).size, items.length, 'two items share an id');
  assert.match(sheet(set, { sample: 2 }), /=====/);
  const left = problems(set, items);
  if (NOT_READ.has(set.id)) { if (left.length) t.diagnostic(`WARNING ${set.id}: ${left.length} not read yet (node tools/lesson_gate.mjs --sheet ${set.id})`); return; }
  assert.deepEqual(left, []);
});

test('the list of unread sets and the review files name real sets', () => {
  const ids = new Set(SETS.map(s => s.id));
  for (const id of NOT_READ) assert.ok(ids.has(id), `NOT_READ names ${id}`);
  const files = fs.existsSync(REVIEW_DIR) ? fs.readdirSync(REVIEW_DIR).filter(f => f.endsWith('.json')) : [];
  for (const f of files) assert.ok(ids.has(f.replace('.json', '')), `${f} is for no set`);
});
