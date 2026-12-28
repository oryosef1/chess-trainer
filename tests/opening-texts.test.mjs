// What the opening texts say about material and castling is true on the board (tools/check_opening_texts.mjs walks every line's why, quiz,
// plan and trap texts). A sentence about a position a few moves away is listed here with the moves, so it is still proven, not waved through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allTexts, materialProblems, castlingProblems, checkClaim, claims, sentences, follow, markProblems, nameMarkProblems } = await import('../tools/check_opening_texts.mjs');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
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

// [line id, the marked move, the moves from the start that reach it]: a check a few moves off the text's own position
const MARK_PROOF = [
  ['adv5-b4', 'Qxa5+', 'e4 c6 d4 d5 e5 c5 dxc5 e6 b4 a5 bxa5 Qxa5+'],
  ['adv5-bb5', 'Bb5+', 'e4 c6 d4 d5 e5 c5 Bb5+'],
  ['m-h4-bf4', 'Qxb4+', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bf4 Qa5+ Bd2 Bb4 Bxb4 Qxb4+'],
  ['m-ne2-2', 'Qa5+', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 N1e2 Nf6 Nf4 e5 Nxg6 hxg6 dxe5 Qa5+'],
  ['side-d3-nf3', 'Qxd1+', 'e4 c6 d3 d5 Nf3 dxe4 dxe4 Qxd1+'],
  ['w-ml5-qd5', 'Re1+', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Qd6 Re1+'],
  ['w-tk-d5', 'Qh5+', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d5 exd5 Nxd5 O-O Be6 Bb5 exd4 Nxd4 Qd7 Bxc6 bxc6 Nxe6 fxe6 Qh5+'],
  ['w-phil-bg4', 'Qxd8+', 'e4 e5 Nf3 d6 d4 Bg4 dxe5 dxe5 Qxd8+'],
  ['w-petrov-nxe4', 'Nc6+', 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+'],
  ['w-al-e6', 'Bb4+', 'e4 c5 c3 e6 d4 d5 e5 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bb4+'],
  ['w-tk-nxe4-d6', 'Bxf7+', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 Nxe4 dxe5 d6 Bxf7+'],
  ['w-hung', 'Nxe5+', 'e4 e5 Nf3 Nc6 Bc4 Be7 d4 Nxd4 Bxf7+ Kxf7 Nxe5+'],
  ['w-fr-cxd4', 'Qxb2+', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 cxd4 cxd4 Nge7 Nc3 Nf5 h4 Qb6 Na4 Bb4+ Bd2 Bxd2+ Kxd2 Qb4+ Nc3 Qxb2+'],
  ['ad-bb3-a4', 'Nxe7+', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 a4 Ng4 Nxc6 Nxe3 Nxe7+'],
  ['ad-bb3-a4', 'Qh4+', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 a4 Ng4 Nxc6 Nxe3 Nxe7+ Qxe7 fxe3 Qh4+'],
  ['ad-f3-bc4', 'Qxe3+', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Bc4 Qb6 Nb3 Qxe3+'],
  ['adg-c3-e5', 'Bb5+', 'e4 c5 Nf3 g6 c3 d5 e5 Bg4 Bb5+'],
  ['sw-gp-nxe4', 'Qb3+', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7 Qb3+'],
  ['sw-petrov-nxe4', 'Nc6+', 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Nf6 Nc6+'],
  ['sq-albin', 'Bb4+', 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+'],
  ['sk-bc4', 'Bxf7+', 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O O-O Nxe4 Bxf7+'],
  ['ev-bc5-dxc3', 'Bxf7+', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Bc5 d4 exd4 O-O dxc3 Bxf7+'],
  ['s-nc3-dxc3', 'Bxf7+', 'e4 d5 exd5 Nf6 Nc3 Nxd5 Bc4 Nxc3 dxc3 c5 Bxf7+'],
  ['d-jobava-nb5', 'Qa5+', 'd4 Nf6 Nc3 d5 Bf4 c5 Nb5 Qa5+'],
];
const markProven = (p, [, mark, line]) => {
  const c = new Chess(), moves = line.split(' ');
  // (a proof starts the way the text's line does: it is about this opening, not any board with such a check)
  if (moves.slice(0, 4).join(' ') !== p.path.slice(0, 4).join(' ')) return false;
  for (const m of moves) c.move(m);
  return moves[moves.length - 1] === mark && (mark.endsWith('#') ? c.isCheckmate() : c.inCheck());
};

test('a move written with + or #, and an option that says check, is one on the board', () => {
  const bad = [], used = new Set();
  for (const p of markProblems(texts)) {
    const pr = MARK_PROOF.find(([id, mark]) => id === p.id && mark === p.mark);
    if (pr && markProven(p, pr)) { used.add(pr); continue; }
    bad.push(`${p.tree} ${p.id} ${p.field} ${p.mark}: "${p.text}"`);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(MARK_PROOF.filter(x => !used.has(x)).map(x => x[0]), [], 'proofs no text needs any more');
  assert.deepEqual(nameMarkProblems().map(p => `${p.tree} ${p.id} ${p.mark}: ${p.text}`), []);
});

test('the Hebrew of an opening text says check only where the English does', () => {
  const HE_CHECK = /(?<![א-ת])[ובלהשמכד]{0,3}(שח|שחים|מט)(?![א-ת])/;
  const bad = texts.filter(p => !/check|mat(e|ing)|[+#]/i.test(p.text) && HE_CHECK.test(HE[mask(p.text).t] || '')).map(p => `${p.tree} ${p.id} ${p.field}: "${p.text}"`);
  assert.deepEqual(bad, []);
});

test('the check marks catch the sentences that were wrong', () => {
  const at = (moves, field, move, text) => { const path = [...moves.split(' '), move], c = new Chess(); for (const m of path) c.move(m); return { id: 'x', field, move, text, path, side: 'w', fen: c.fen() }; };
  const alapin = 'e4 c5 c3 Nf6 e5 Nd5 d4 e6';
  const caro = 'e4 c6 d4 d5 e5 c5 dxc5 e6 b4';
  for (const t of [
    at(alapin, 'quiz.Bb5.t', 'Bb5', 'Bb5+, a check'),
    at(caro, 'quiz.Qa5.t', 'Qa5', '...Qa5+, a check'),
    at('e4 c5 c3 Nc6 d4 cxd4 cxd4 g6 d5 Nb8 Qd4 Nf6 e5 Ng8 Nf3 Bg7', 'quiz.Qa4.t', 'Qa4', 'Qa4, checking'),
    at(alapin, 'why.Bb5', 'Bb5', 'Check.'),
  ]) assert.ok(markProblems([t]).length >= 1, t.text);
  // and a real one passes: after 1.e4 d5 the d7 square is empty
  assert.deepEqual(markProblems([at('e4 d5', 'quiz.Bb5.t', 'Bb5', 'Bb5+, a check')]), []);
});
