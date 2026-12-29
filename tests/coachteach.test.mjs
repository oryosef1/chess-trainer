import test from 'node:test';
import assert from 'node:assert/strict';
import { moveAt, moveName, lineDone, unheld, playedMoves, allNew, isKnown, pickLine, lineHere, markable, inOrder, contained } from '../js/coachteach.js';
import { moveKey } from '../js/openfair.js';
import { walkPiece, posKey } from '../js/cards.js';
import { Chess } from '../lib/chess.js';

const posOf = sans => { const c = new Chess(); for (const s of sans.split(' ').filter(Boolean)) c.move(s); return posKey(c.fen()); };
const A = { id: 'a', moves: 'e4 c6 d4 d5' }, B = { id: 'b', moves: 'e4 c6 d4 d5 e5 Bf5' }, C = { id: 'c', moves: 'e4 c6 Nc3 d5' };
// the same moves in two orders
const T1 = { id: 't1', moves: 'e4 c5 Nf3 d6 d4 cxd4' }, T2 = { id: 't2', moves: 'e4 c5 d4 cxd4 Nf3 d6' };

test('a line is matched by the position, whatever order the game came by', () => {
  assert.equal(moveAt(A, posOf('')), 'e4');
  assert.equal(moveAt(A, posOf('e4 c6 d4')), 'd5');
  assert.equal(moveAt(A, posOf('e4 c6 d4 d5')), null); // it ends here
  assert.equal(moveAt(A, posOf('e4 e5')), null); // it does not pass here
  assert.equal(moveAt(A, posOf('d4 c6 e4')), 'd5'); // another move order
  assert.equal(moveName(1, 'c6'), '1...c6');
  assert.equal(moveName(12, 'd6'), '7.d6');
});

test('a line is finished for him when no move of his is left, whatever the opponent still plays', () => {
  assert.equal(lineDone(A, posOf('e4 c6 d4'), 1), false); // Black still has ...d5
  assert.equal(lineDone(A, posOf('e4 c6 d4 d5'), 1), true);
  assert.equal(lineDone(A, posOf('e4 c6 d4'), 0), true); // White: only Black's ...d5 is left
  assert.equal(lineDone(A, posOf('e4 c6'), 0), false);
  assert.equal(lineDone(A, posOf('e4 e5'), 0), false); // not on the line at all
});

test('his moves of a line that he does not hold', () => {
  const pos = walkPiece(B).pos, held = new Set([moveKey(pos[1], 'c6')]), has = k => held.has(k);
  assert.deepEqual(unheld(B, 1, has), [3, 5]);
  assert.deepEqual(unheld(B, 1, has, { before: pos[3] }), []);
  assert.deepEqual(unheld(B, 1, has, { from: 4 }), [5]);
  assert.deepEqual(markable([A, B], 1, has), []);
  assert.deepEqual(markable([A, B], 1, k => held.has(k) || k === moveKey(pos[3], 'd5')), [A]);
  assert.deepEqual(playedMoves([pos[0], pos[1]], ['e4', 'c6'], 1), held);
});

test('a move is taught only when none of the right moves is one he knows', () => {
  const known = new Set([moveKey('pos', 'c6')]);
  assert.equal(allNew('pos', ['c6', 'e5'], known), false);
  assert.equal(allNew('pos', ['e5'], known), true);
  assert.equal(allNew('other', ['c6'], known), true); // the same move in another position is new
  assert.equal(isKnown('pos', 'c6', known), true);
});

test('the line to learn passes through the position: one with nothing skipped first, then one he met, then one he may learn now', () => {
  const cand = (P, o = {}) => ({ P, gap: false, met: false, open: true, own: true, order: 0, ...o });
  const pos = posOf('e4');
  assert.equal(pickLine([cand(B, { order: 1 }), cand(A, { order: 0 })], ['c6'], pos), A);
  assert.equal(pickLine([cand(A), cand(C, { order: 5, met: true })], ['c6'], pos), C);
  assert.equal(pickLine([cand(A, { gap: true, met: true }), cand(C, { order: 5 })], ['c6'], pos), C);
  assert.equal(pickLine([cand(A, { open: false }), cand(C, { order: 5 })], ['c6'], pos), C);
  assert.equal(pickLine([cand(A, { own: false }), cand(C, { order: 5 })], ['c6'], pos), C);
  assert.equal(pickLine([cand(B), cand(A)], ['c6'], pos), A); // the same order: the shorter one
  assert.equal(pickLine([cand(A), cand(C)], ['d4'], posOf('e4 c6')), A); // only a line with a right move here
  assert.equal(pickLine([cand(A)], ['c6'], posOf('d4')), null);
});

test('a line reached by another move order is taught there, and is not learned while a move of it was passed by', () => {
  const info = () => ({ skip: 0, met: false, open: true, own: true, order: 0 });
  const at = posOf('e4 c5 d4 cxd4 Nf3'), known = new Set();
  assert.equal(lineHere({ pos: at, books: ['d6'], lines: [T1], known, has: () => false, mine: 1, info }), null); // (T1 does not pass here)
  const pos = posOf('e4 c5 Nf3'), cut = { id: 'x', moves: 'e4 c5 Nf3 d6 d4' };
  assert.equal(lineHere({ pos, books: ['d6'], lines: [cut], known, has: () => false, mine: 1, info }), cut);
  assert.equal(lineHere({ pos, books: ['d6', 'Nc6'], lines: [cut], known: new Set([moveKey(pos, 'Nc6')]), has: () => false, mine: 1, info }), null);
  // T1 and T2 meet after six moves; in T2's order his ...d6 of T1 was never asked, so T1 is not marked without its card
  const has = k => unheld(T2, 1, () => false).map(j => moveKey(walkPiece(T2).pos[j], T2.moves.split(' ')[j])).includes(k);
  assert.equal(lineDone(T1, posOf('e4 c5 d4 cxd4 Nf3 d6'), 1), true);
  assert.deepEqual(markable([T1, T2], 1, has), [T2]);
});

test('the opponent keeps to a line\'s own order when a reply does', () => {
  assert.deepEqual(inOrder([T1, T2], ['e4', 'c5'], ['Nf3', 'd4', 'c3']), ['Nf3', 'd4']);
  assert.deepEqual(inOrder([T1], ['e4', 'c5', 'd4', 'cxd4'], ['Nf3']), ['Nf3']); // only another order goes on here
});

test('the shorter lines on the way are the ones wholly inside it', () => {
  assert.deepEqual(contained([A, B, C], B), [A]);
  assert.deepEqual(contained([A, B, C], A), []);
  assert.deepEqual(contained([{ id: 'x', moves: 'e4 c6 d4 d' }], A), []); // (whole moves only)
});
