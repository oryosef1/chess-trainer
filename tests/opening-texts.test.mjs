// What the opening texts say about material and castling is true on the board (tools/check_opening_texts.mjs walks every line's why, quiz,
// plan and trap texts). A sentence about a position a few moves away is listed here with the moves, so it is still proven, not waved through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allTexts, materialProblems, castlingProblems, checkClaim, claims, sentences, follow } = await import('../tools/check_opening_texts.mjs');
const { Chess } = await import('../lib/chess.js');

// [line id, words of the sentence, plies to take back from the text's position, the moves to play from there]
const PROOF = [
  // the pawn on d5 forks the bishop and the knight: White saves one, you win the other
  ['ad-bb3-qd2', 'so you win one of them', 0, 'O-O-O dxe4'],
  ['ad-bb3-qd2', 'You are a pawn up with a strong centre', 0, 'O-O-O dxe4'],
  // 12.Bc2 Nd3+ 13.Qxd3 Qxd5 (White's twelfth move, not the one of the line)
  ['ad-f3-bc4', 'His other moves at move 12', 6, 'Bc2 Nd3+ Qxd3 Qxd5'],
  // 7...dxc3 8.Nxc3 O-O instead of the 7...h6? of the game note
  ['ad-morra', 'After 8.Nxc3 O-O', 4, 'dxc3 Nxc3 O-O'],
  // "to try to keep the extra pawn" is about the position after 3.Nxe5
  ['sw-petrov', 'try to keep the extra pawn', 11, ''],
  ['sw-petrov-nxe4', 'now pinned and will fall', 0, 'd6 d4 dxe5 dxe5'],
];

const texts = allTexts();
const proofOf = p => PROOF.find(([id, words]) => id === p.id && p.sentence.includes(words));
function proven(p, [, , back, moves]) {
  const c = new Chess();
  for (const m of p.path.slice(0, p.path.length - back)) c.move(m);
  const list = moves ? moves.split(' ') : [];
  for (const m of list) c.move(m); // every move as written, from the side to move
  const cl = claims(p.sentence, p.side).find(x => x.words === p.words);
  return checkClaim(p, cl, [c.fen()]) === null;
}

test('a material claim in an opening text is what the board shows', () => {
  assert.ok(texts.length > 8000, 'texts walked: ' + texts.length);
  assert.ok(texts.flatMap(t => sentences(t.text).flatMap(s => claims(s, t.side))).length > 250, 'claims found');
  const bad = [], used = new Set();
  for (const p of materialProblems(texts)) {
    const pr = proofOf(p);
    if (pr) { used.add(pr); if (proven(p, pr)) continue; }
    bad.push(`${p.tree} ${p.id} ${p.field}: "${p.sentence}" wants ${p.want}, board ${p.got.join('/')}`);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(PROOF.filter(x => !used.has(x)).map(x => x[0]), [], 'proofs no text needs any more');
});

test('a text that says a king cannot castle is right about the right to castle', () => {
  assert.deepEqual(castlingProblems(texts).map(p => `${p.tree} ${p.id} ${p.field}: "${p.sentence}"`), []);
});

test('the check catches the false sentences it was written for', () => {
  const at = (moves, text, side = 'w') => { const path = moves.split(' '), c = new Chess(); for (const m of path) c.move(m); return { id: 'x', field: 'why', text, path, side, fen: c.fen() }; };
  const evans = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Bc5 d4 exd4 O-O d6 cxd4 Bb6';
  // the game position does not matter for the words: each of these was on a board where it was not so
  for (const [moves, text] of [
    [evans, 'Take the last pawn. Material is level and his king can never castle.'],
    [evans, 'You are a pawn up with a strong centre.'],
    ['e4 c6 c4 d5 cxd5 cxd5 exd5 Nf6 Nc3 Nxd5', 'White is a pawn up for a moment.'],
    ['e4 e5 Nf3 Nc6', 'He keeps the extra pawn.'],
  ]) assert.equal(materialProblems([at(moves, text)]).length, 1, text);
  assert.equal(castlingProblems([at('e4 e5 Nf3 Nc6', 'His king can never castle.')]).length, 1);
  assert.equal(castlingProblems([at('e4 e5 Ke2', 'You have lost the right to castle.')]).length, 0);
  assert.equal(materialProblems([at('e4 d5 exd5', 'You are a pawn up.')]).length, 0);
  assert.ok(follow(at(evans, '').fen, ['Nc3']).length);
});
