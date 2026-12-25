// js/anakeep.js: the analysis board he left, kept and read back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack } from '../js/anakeep.js';
import { Chess } from '../lib/chess.js';

const START = new Chess().fen();
const ms = ucis => ucis.map(uci => ({ uci }));
const tree = (o = {}) => {
  const vars = [{ at: 2, moves: ms(['g1f3', 'b8c6']) }, { at: 2, moves: ms(['g1f3', 'd7d6']) }, { at: 0, moves: ms(['d2d4']) }];
  return { start: START, main: ms(['e2e4', 'e7e5', 'f1c4', 'g8f6']), vars, sel: vars[1], cur: 4, free: true, orient: 'b', ...o };
};
const trip = t => unpack(JSON.parse(JSON.stringify(pack(t))));

test('the main line, the variations, the one shown, the move and the side of the board come back', () => {
  const x = trip(tree());
  assert.deepEqual(x.main.map(m => m.san), ['e4', 'e5', 'Bc4', 'Nf6']);
  assert.deepEqual(x.vars.map(v => [v.at, v.moves.map(m => m.san).join(' ')]), [[2, 'Nf3 Nc6'], [2, 'Nf3 d6'], [0, 'd4']]);
  assert.equal(x.sel, x.vars[1]);
  assert.deepEqual([x.cur, x.free, x.orient, x.start], [4, true, 'b', START]);
  assert.equal(x.main[0].prev, x.R);
  assert.equal(x.main[3].k, 4);
});

test('two variations that begin alike share that move, as on the board', () => {
  const x = trip(tree());
  assert.equal(x.vars[0].moves[0], x.vars[1].moves[0]);
  assert.notEqual(x.vars[0].moves[1], x.vars[1].moves[1]);
});

test('a set-up position, no moves', () => {
  const fen = '6k1/8/6K1/8/8/8/8/R7 w - - 0 1';
  const x = trip({ start: fen, main: [], vars: [], sel: null, cur: 0, free: true, orient: 'w' });
  assert.deepEqual([x.start, x.main.length, x.vars.length, x.cur, x.sel], [fen, 0, 0, 0, null]);
});

test('what cannot be read is nothing, or is cut where it stops being legal', () => {
  assert.equal(unpack(null), null);
  assert.equal(unpack({ start: 'not a position', main: [], vars: [] }), null);
  const x = unpack({ start: START, main: ['e2e4', 'e2e4', 'd2d4'], vars: [{ at: 3, moves: ['d2d4'] }, { at: 1, moves: ['c7c5'] }], sel: 0, cur: 99 });
  assert.deepEqual([x.main.length, x.vars.length, x.sel, x.cur], [1, 1, null, 1]);
});
