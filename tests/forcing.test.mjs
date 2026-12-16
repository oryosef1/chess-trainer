// forcingMoves (js/forcing.js) against python-chess (tools/make_forcing_fixture.py).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { forcingMoves, forcingPairs } from '../js/forcing.js';
const FIX = JSON.parse(readFileSync(new URL('./fixtures/forcing.json', import.meta.url), 'utf8'));

test('forcingMoves equals python-chess on 10 fixed positions', () => {
  assert.equal(FIX.length, 10);
  for (const f of FIX) assert.deepEqual(forcingMoves(f.fen).map(m => m.uci), f.moves, f.note);
});
test('the fixture covers the tricky cases', () => {
  const all = FIX.flatMap(f => f.moves);
  assert.ok(all.some(u => u.length === 5), 'a promotion');
  assert.ok(FIX.some(f => f.note.includes('en passant') && f.moves.includes('e5f6')));
  assert.ok(FIX.some(f => f.note.includes('castling gives check') && f.moves.includes('e1c1')));
  assert.ok(FIX.some(f => f.note.includes('discovered') && f.moves.includes('e4a8')));
  assert.ok(FIX.some(f => f.note.includes('pinned') && !f.moves.includes('e2d3') && f.moves.includes('a1a3')));
});
test('forcingPairs drops promotion letters', () => {
  const f = FIX.find(x => x.note.startsWith('promotion'));
  const p = forcingPairs(f.fen); assert.ok(p.every(x => x.length === 4)); assert.equal(new Set(p).size, p.length);
});
