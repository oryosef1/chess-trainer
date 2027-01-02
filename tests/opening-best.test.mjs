// Three lines of the sets anyone can pick taught a move half a pawn or more worse than the best (2.f3 g6, 9.O-O into ...c6, 4.d3). The new
// move comes under a new id (progress is kept per piece id), and what was learned of the old line stays where it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const CD = await import('../js/cards.js');
const { SW_PIECES } = await import('../js/starter-white.js');
const { SQ_PIECES } = await import('../js/starter-qg.js');
const { SK_PIECES } = await import('../js/starter-kid.js');

const CHANGED = [
  { key: 'kid', side: 'b', P: SK_PIECES, was: 'sk-f3', now: 'sk-f3-d5', start: 'd4 Nf6 f3 d5', old: 'd4 Nf6 f3 g6 e4 d6 Be3 Bg7 Nc3 O-O Qd2 e5 d5 c6 O-O-O cxd5 exd5 Nbd7' },
  { key: 'qg', side: 'w', P: SQ_PIECES, was: 'sq-d6', now: 'sq-d6-be3', start: 'd4 d6 c4 e5 d5 Nf6 Nc3 Be7 e4 O-O Nf3 Nbd7 Be2 Nc5 Qc2 a5 Be3', old: 'd4 d6 c4 e5 d5 Nf6 Nc3 Be7 e4 O-O Nf3 Nbd7 Be2 Nc5 Qc2 a5 O-O' },
  { key: 'white', side: 'w', P: SW_PIECES, was: 'sw-qe7', now: 'sw-qe7-nc3', start: 'e4 e5 Nf3 Qe7 Bc4 Nf6 Nc3', old: 'e4 e5 Nf3 Qe7 Bc4 Nf6 d3 Nc6 O-O' },
];
const ctx = { today: '2027-01-02', now: Date.UTC(2027, 0, 2) };

for (const C of CHANGED) test(`${C.now}: the better move, and a learned ${C.was} keeps its cards`, () => {
  const L = C.P.find(p => p.id === C.now);
  assert.ok(L, 'the new line is there');
  assert.ok(L.moves === C.start || L.moves.startsWith(C.start + ' '), L.moves);
  assert.ok(!C.P.some(p => p.id === C.was), 'the old id is not used again');
  // a save that learned the old line
  const oldL = { ...L, id: C.was, moves: C.old }, oldT = { key: C.key, side: C.side, P: C.P.map(p => (p === L ? oldL : p)) };
  const cards = {}, deck = { ['k-' + C.was]: { id: 'k-' + C.was, piece: C.was } };
  CD.learnPiece({ reg: CD.buildRegistry(oldT), cards, P: oldL, ...ctx });
  const before = structuredClone(cards);
  // the app with the new line
  const T = { key: C.key, side: C.side, P: C.P }; T.reg = CD.buildRegistry(T);
  const r = CD.ensureCards({ trees: [T], deck, cards: { [C.key]: cards }, cardsV: 1, ...ctx });
  assert.equal(r.created, 0, 'nothing is asked that was not taught');
  assert.deepEqual(cards, before, 'no card is changed or dropped');
  assert.equal(CD.learnedMark(deck, L), undefined, 'the new line is there to learn');
  const ids = CD.pieceCardIds(T.reg, L), kept = ids.filter(id => before[id]), fresh = ids.filter(id => !before[id]);
  assert.ok(kept.length >= 1 && fresh.length >= 1, `${kept.length} kept, ${fresh.length} new`);
  assert.ok(CD.dueIds(T.reg, cards, ctx).every(id => T.reg.cards.has(id)), 'a card of a move no line has is never asked');
});
