import test from 'node:test';
import assert from 'node:assert/strict';
import { onLine, lineDone, nextMove, moveName, allNew, isKnown, pickLine, contained } from '../js/coachteach.js';
import { moveKey } from '../js/openfair.js';

const A = { id: 'a', moves: 'e4 c6 d4 d5' }, B = { id: 'b', moves: 'e4 c6 d4 d5 e5 Bf5' }, C = { id: 'c', moves: 'e4 c6 Nc3 d5' };

test('a line is followed while the game is its start, and done once it is all on the board', () => {
  assert.equal(onLine(A, []), true);
  assert.equal(onLine(A, ['e4', 'c6', 'd4']), true);
  assert.equal(onLine(A, ['e4', 'e5']), false); // he, or the engine, went another way
  assert.equal(onLine(A, ['e4', 'c6', 'd4', 'd5']), false); // nothing left to play
  assert.equal(lineDone(A, ['e4', 'c6', 'd4']), false);
  assert.equal(lineDone(A, ['e4', 'c6', 'd4', 'd5']), true);
  assert.equal(lineDone(A, ['e4', 'c6', 'd4', 'd5', 'e5']), true); // the game went on past it
  assert.equal(lineDone(A, ['e4', 'c6', 'Nc3', 'd5']), false);
  assert.equal(nextMove(B, ['e4', 'c6', 'd4', 'd5']), 'e5');
  assert.equal(moveName(1, 'c6'), '1...c6');
  assert.equal(moveName(12, 'd6'), '7.d6');
});

test('a move is taught only when none of the right moves is one he knows', () => {
  const known = new Set([moveKey('pos', 'c6')]);
  assert.equal(allNew('pos', ['c6', 'e5'], known), false);
  assert.equal(allNew('pos', ['e5'], known), true);
  assert.equal(allNew('other', ['c6'], known), true); // the same move in another position is new
  assert.equal(isKnown('pos', 'c6', known), true);
});

test('the line to learn follows the game: one he met first, then one he may learn now, then the repertoire order', () => {
  const cand = (P, o = {}) => ({ P, met: false, open: true, order: 0, ...o });
  const sans = ['e4'];
  assert.equal(pickLine([cand(B, { order: 1 }), cand(A, { order: 0 })], ['c6'], sans), A);
  assert.equal(pickLine([cand(A), cand(C, { order: 5, met: true })], ['c6'], sans), C);
  assert.equal(pickLine([cand(A, { open: false }), cand(C, { order: 5 })], ['c6'], sans), C);
  assert.equal(pickLine([cand(B), cand(A)], ['c6'], sans), A); // the same order: the shorter one
  assert.equal(pickLine([cand(A), cand(C)], ['d4'], ['e4', 'c6']), A); // only a line with a right move here
  assert.equal(pickLine([cand(A)], ['c6'], ['d4']), null); // the game did not come by its moves
});

test('the shorter lines on the way are the ones wholly inside it', () => {
  assert.deepEqual(contained([A, B, C], B), [A]);
  assert.deepEqual(contained([A, B, C], A), []);
  assert.deepEqual(contained([{ id: 'x', moves: 'e4 c6 d4 d' }], A), []); // (whole moves only)
});
