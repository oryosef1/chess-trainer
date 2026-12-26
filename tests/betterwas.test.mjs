// A sentence about the move that was NOT played says first that it was the better one: "d6 attacks his knight" alone was read with the
// pawn still on d5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
await import('../js/i18n-he.js');
const { heLine } = await import('../js/i18n.js');
const { explain } = await import('../js/explain.js');

// the pawn on d5 can go to d6 and hit the rook on c7; a king move was played instead
const before = '4k3/2r5/8/3P4/8/8/8/6K1 w - - 0 1';
const g = { startFen: before, color: 'w', san: ['Kf1'], uci: ['g1f1'], clk: [], tc: '0',
  ev: [{ l: [{ t: 'c', v: 300, pv: ['d5d6', 'e8d7'] }] }, { b: 'e8d7', l: [{ t: 'c', v: -20, pv: ['e8d7'] }] }] };

test('a game review names the better move as the better one', () => {
  const x = explain(g, { ply: 0, moveNo: 1, san: 'Kf1', uci: 'g1f1', best: 'd5d6', drop: 40, kind: 'slip', spent: 4, clk: 125 });
  const s = x.lines.find(l => /attacks his rook on c7/.test(l));
  assert.ok(s, x.lines.join(' | '));
  assert.match(s, /^Better was d6: it attacks his rook on c7\.$/);
  assert.match(heLine(s), /^עדיף היה/);
});
