// Is a puzzle about its lesson? The detectors of tools/puzzle_themes.mjs on real puzzle rows (Lichess, CC0), each read on the board:
// for every lesson theme cases it takes and cases it must leave out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { detect, read, netGain, see, between, pinsOn, threatsIn, lastLook, THEMES } from '../tools/puzzle_themes.mjs';
import { LESSONS } from '../js/lessons.js';
import { Chess } from '../lib/chess.js';

const F = JSON.parse(readFileSync(new URL('./fixtures/puzzle-themes.json', import.meta.url), 'utf8'));
const row = id => F.rows[id];

test('every lesson theme has a detector and cases of both kinds', () => {
  const themes = LESSONS.filter(L => L.theme).map(L => L.theme);
  assert.deepEqual([...THEMES].sort(), [...themes].sort());
  for (const t of themes) { assert.ok(F.yes[t]?.length, `no positive case: ${t}`); assert.ok(F.no[t]?.length, `no negative case: ${t}`); }
});
for (const [theme, ids] of Object.entries(F.yes)) {
  test(`${theme}: takes what is about the lesson`, () => { for (const id of ids) assert.ok(detect(theme, row(id)), `${theme} ${id}`); });
}
for (const [theme, cases] of Object.entries(F.no)) {
  test(`${theme}: leaves out ${cases.map(c => c[1]).join(', ')}`, () => { for (const [id, why] of cases) assert.equal(detect(theme, row(id)), null, `${theme} ${id}: ${why}`); });
}
test('the last look takes out the thin ones of four lessons, and keeps the clear ones', () => {
  for (const [theme, id, why] of F.late) assert.match(lastLook(theme, read(row(id))), new RegExp(why), `${theme} ${id}`);
  for (const [theme, id] of F.kept) assert.equal(lastLook(theme, read(row(id))), '', `${theme} ${id}`);
});
test('the move of the motif: first or second, never later', () => {
  assert.deepEqual(detect('fork', row('EFDqU')), { at: 0 });
  assert.deepEqual(detect('fork', row('8uQ2O')), { at: 1 });
});
test('the board helpers: an exchange, a line, a pin, a threat', () => {
  assert.equal(see(new Chess('4k3/8/3p4/4r3/8/8/8/4RK2 w - - 0 1'), 'e5'), 0, 'a rook for a rook guarded by a pawn gains nothing');
  assert.equal(see(new Chess('4k3/8/8/4r3/8/8/8/4RK2 w - - 0 1'), 'e5'), 5);
  assert.deepEqual(between('a1', 'd4'), ['b2', 'c3']);
  assert.equal(between('a1', 'b3'), null);
  assert.equal(pinsOn(new Chess('4k3/4q3/8/8/8/8/8/4RK2 b - - 0 1'), 'w').length, 1);
  assert.deepEqual(threatsIn(new Chess('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1')).map(t => t.gain), [99]);
  const A = read(row('8uQ2O'));
  assert.equal(A.me, 'b'); assert.ok(netGain(A) >= 2);
});
