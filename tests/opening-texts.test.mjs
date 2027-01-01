// What the opening texts say about material, castling and where things stand is true on the board (tools/check_opening_texts.mjs walks every line's why, quiz,
// plan and trap texts). A sentence about a position a few moves away is listed here with the moves, so it is still proven, not waved through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { allTexts, TREES, materialProblems, boardProblems, castlingProblems, checkClaim, claims, sentences, follow, markProblems, nameMarkProblems, aimProblems, aimSeen } = await import('../tools/check_opening_texts.mjs');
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

test('what an opening text says about castling, the squares of the pieces, and the pawns is so on the board', () => {
  const found = boardProblems(texts);
  assert.ok(found.read > 900, 'claims read: ' + found.read);
  assert.deepEqual(found.map(p => `${p.tree} ${p.id} ${p.field} (${p.kind}): "${p.sentence}"`), []);
});

test('the board check catches the false sentences it was written for', () => {
  const at = (moves, text, side = 'w', field = 'plan.q') => { const path = moves.split(' '), c = new Chess(); for (const m of path) c.move(m); return { id: 'x', field, text, path, side, fen: c.fen() }; };
  const qg = 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 e3 O-O Bd3', it = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O';
  for (const [moves, text, side] of [
    [qg, 'You have castled and the moves you know have ended.', 'w'], // only Black has
    [it, 'You have the centre and Black has not castled.', 'w'],
    ['e4 c5 d4 cxd4 Qxd4 Nc6 Qd1 g6', 'The queen stands on d4.', 'b'],
    ['e4 e5 Bc4', 'Your bishop on f1 is still at home.', 'w'],
    ['e4 e5 Nf3 Nc6', 'Your queen and knight both guard h7.', 'w'],
    ['e4 e5 Nf3 Nc6', 'White has doubled pawns.', 'w'],
    ['e4 e5 Nf3 Nc6', 'Your knight on c3 is strong.', 'w'],
  ]) assert.ok(boardProblems([at(moves, text, side)]).length >= 1, text);
  for (const [moves, text, side] of [
    [qg, 'Black has castled, and you castle next.', 'w'], [qg, 'Castle before you push e4: once you have castled, e4 is safe.', 'w'],
    [it, 'Both sides have castled.', 'w'], ['e4 c5 d4 cxd4 Qxd4', 'The queen stands on d4.', 'b'],
    ['e4 e5 Nf3', 'Your bishop will go to the square c4, and your knight on f3 hits e5.', 'w'],
  ]) assert.deepEqual(boardProblems([at(moves, text, side)]).map(p => p.words), [], text);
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
  ['sq-b5', 'Qxa4+', 'd4 d5 c4 dxc4 e3 b5 a4 bxa4 Qxa4+'],
  ['sk-bg5', 'Qh5+', 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bg5 O-O Bc4 h6 Bh4 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 g5 Bg3 f5 Bd3 f4 Bc4+ Kh8 Nxg5 hxg5 Qh5+'],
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

// [line id, words of the sentence, plies to take back, the moves to play from there, the square of the man that attacks or guards]
const AIM_PROOF = [
  ['sw-gp-d4', 'his rook guards f7', 0, 'O-O', 'f8'],
  ['sw-al-nf6', 'your bishop looks at f7', 0, 'Nb6', 'c4'],
  ['sw-fr-bd7', 'where it supports d4', 0, 'Ng6 Nc2', 'c2'],
  ['sw-fr-bd7', 'where it guards d4 and e3', 0, 'Ng6 Nc2', 'c2'],
  ['sq-ind', 'his bishop attacks your pawn on e5', 0, 'dxe5 dxe5 Qxd1+ Kxd1 Nfd7', 'g7'],
  ['sq-b5bd7', 'your bishop on f1 joins the attack on b5', 0, 'cxb3', 'f1'],
  ['sq-dxc', 'If the knight goes to a5', 0, 'Na5', 'a5'],
  ['sq-slav', 'castle first, guard e4', 1, '', 'd3'],
  ['ss-nc3', 'attacks your rook on h8', 0, 'Nxd4 cxd4 Qxd4', 'd4'],
  ['sw-bb4', 'the queen then looks at e4', 0, 'Bb6 Nf3', 'e7'],
  ['sk-bf4nc3', 'attacks the bishop on f4', 0, 'e5 Nh5', 'h5'],
];
const smallSets = allTexts(TREES.filter(t => /^starter-(white|qg|sic|kid)$/.test(t[0])));

test('what a small opening set says a piece attacks or guards, it does', () => {
  const bad = [], used = new Set(), found = aimProblems(smallSets);
  assert.ok(found.read > 300, 'clauses read: ' + found.read);
  for (const p of found) {
    const pr = AIM_PROOF.find(([id, words]) => id === p.id && p.sentence.includes(words));
    if (pr) {
      const c = new Chess();
      for (const m of [...p.path.slice(0, p.path.length - pr[2]), ...pr[3].split(' ').filter(Boolean)]) c.move(m);
      if (aimSeen(p, c.fen(), pr[4])) { used.add(pr); continue; }
    }
    bad.push(`${p.tree} ${p.id} ${p.field} "${p.words}": ${p.sentence}`);
  }
  assert.deepEqual(bad, []);
  assert.deepEqual(AIM_PROOF.filter(x => !used.has(x)).map(x => x[0]), [], 'proofs no text needs any more');
});

test('the attack check catches the false sentences it was written for', () => {
  const at = (moves, text) => { const path = moves.split(' '), c = new Chess(); let move; for (const m of path) move = c.move(m); return { id: 'x', field: 'why', text, path, move: path[path.length - 1], side: move.color, fen: c.fen() }; };
  for (const [moves, text] of [
    ['d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Be6 Bg2', 'Put the bishop on the long diagonal. It looks at b7.'], // the knight on f3 is in between
    ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Bc4 Bg7 O-O Nf6 Nc3 O-O Re1 d6 h3 Nd7', 'It attacks e4.'],
    ['e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Be7 O-O Nc6 Bg5', 'The bishop on g5 is not protected.'], // the knight on f3 guards it
    ['e4 e5 Nf3', 'Nothing guards e5, and your bishop on f1 attacks f7.'],
  ]) assert.ok(aimProblems([at(moves, text)]).length >= 1, text);
  for (const [moves, text] of [
    ['e4 e5 Nf3', 'Attack the pawn on e5.'], ['e4 e5 Nf3 Nc6', 'It guards e5.'], ['e4 e5 Bc4', 'Your bishop looks at f7, and only the king guards f7.'],
  ]) assert.deepEqual(aimProblems([at(moves, text)]).map(p => p.words), [], text);
});

// After the last move of a line: castling or the plan's first move costs a pawn or more against this reply and leaves less than +0.5
// (tools/plan_ends.py). [line id, the reply, words of the plan that help]
const PLAN_SAYS = [
  ['sq-past', 'Qa5', 'play Bd2 first'], ['sq-b5bd7', 'a6', 'take on d7 with check'], ['sq-dxc', 'Na5', 'first move the bishop to d3'],
  ['sq-nc6', 'Qc8', 'If Black attacks your queen'], ['sq-nc6', 'Rc8', 'If Black attacks your queen'], ['sq-qgd', 'Na5', 'first move it back to a2'],
  ['sq-e6', 'Na5', 'move the bishop back to d3 when it is attacked'], ['sq-c5', 'a6', 'play a4'], ['ss-bc4', 'Be3', 'push ...d5 at once'],
  ['ss-nc3bc4', 'Ng5', 'castle first'], ['ss-nc3bc4', 'Ne4', 'you win the other one'], ['ss-qf3d5', 'h3', 'back to h5'],
  ['ss-c3', 'Nb5', 'go back to d8'], ['ss-c3', 'Bg5', 'Castle, play ...b6'], ['ss-c3', 'Re1', 'Castle, play ...b6'],
  ['ss-c3', 'Bb5', 'Castle, play ...b6'], ['ss-c3', 'g3', 'Castle, play ...b6'], ['sk-bf4', 'dxc5', 'take back with ...dxc5'],
  ['sk-c4', 'Bg5', 'chase the bishop first'], ['sk-e5', 'Ng5', 'If the knight on f3 moves away'], ['sk-e5', 'Nd2', 'If the knight on f3 moves away'],
  ['sk-e5', 'Nh4', 'If the knight on f3 moves away'], ['sk-e5', 'e6', 'take that pawn with the bishop'], ['sk-bd3', 'd5', 'jump to b4'],
  ['sk-bd3', 'c3', 'take with ...exd4'], ['sk-eng', 'Bg5', 'play ...Nf6'], ['sw-trunk', 'Na5', 'take the pawn on e5'],
  ['sw-it-h6', 'Bc5', 'take on c6'], ['sw-it-h6', 'Ne5', 'move it back to b3'], ['sw-gp', '', 'Now take on d5 with exd5'],
  ['sw-gp-nxe4', 'Nd6', 'take the other one with Qxb4'], ['sw-gp-nxe4', 'Ng5', 'take the other one with Qxb4'],
  ['sw-gp-nxe4', 'Nc5', 'take the other one with Qxb4'], ['sw-gp-nxe4', 'Nf2', 'take it there first'], ['sw-gp-nxe4', 'Ng3', 'take it there first'],
  ['sw-tk-d3', 'Ng4', 'guard it first with Re2'], ['sw-phil-nxd4', 'd5', 'take it with exd5'],
  ['sw-phil-bg4', 'Bc5', 'Bxf7+ wins that pawn'], ['sw-al-d6', 'd5', 'push past him with e5'], ['sw-al-nf6', '', 'do not castle yet'],
  ['sw-fr', 'Ne7', 'do not push b4'], ['sw-fr', 'Be7', 'do not push b4'], ['sw-sc', 'Nd5', 'take that knight'],
  ['sw-sc-nf6', 'Na5', 'guard it with b3'], ['sw-sc-nf6', 'e5', 'play d5'], ['sw-sc-nf6', 'f5', 'play d5'], ['sw-sc-nf6', 'Re8', 'Castle next'],
  ['sw-sc-nf6', 'Nd7', 'Castle next'], ['sw-d6-nf6', 'Nc6', 'Castle, and keep'], ['sw-d6-nf6', 'd5', 'go past it with e5'],
  ['sw-f6', 'd5', 'take the pawn: Bxd5'], ['sw-qe7-nc3', 'Na5', 'pull it back to e2'],
  ['sq-d6-be3', 'Nb4', 'move the queen to b1 first'], ['sq-d6-be3', 'c6', 'castle on the king'],
  ['sw-qf6', 'Ne7', 'open the centre with d4'], ['sw-qf6', 'Qd8', 'open the centre with d4'], ['sw-qf6', 'c6', 'open the centre with d4'],
  ['sw-d5', 'Nf6', 'then castle'], ['sw-d5', 'Bd6', 'then castle'],
  ['sk-nf3nc3', 'Bg5', 'push ...c5 instead'], ['sk-nf3nc3', 'Bf4', 'push ...c5 instead'], ['sk-1nc3', 'Bg5', 'push ...c5 instead'],
  ['sk-1nc3', 'Bf4', 'push ...c5 instead'], ['sk-c4nf3', 'Bg5', 'chase it with ...h6'], ['sk-1g3', 'd4', 'push ...c5'],
];
// the same, where the plan leaves it out: [line id, the reply, why]
const PLAN_LEAVES = [
  ['ss-morra', 'Qa3', 'rare, and Black is still equal'],
  ['sk-london', 'Nb3', '...Bg4 is for another case in the plan; here the queens face each other, and Black takes a whole queen'],
  ['sk-bg5', 'c3', '...Qxd4 is only for Bc4+ and Nxg5; here Black takes the bishop on g3, as the plan starts'],
  ['sk-bg5', 'Qe2', 'the same'],
  ['sw-nf6-nd5', 'e5', 'rare, and White is still equal'],
  ['sw-g6', 'Nc6', 'the e5 in the plan answers ...d5 only; the plan says to castle, which is good here'],
];

test('a plan warns when castling or its own first move loses something at the end of the line', async () => {
  const { readFileSync } = await import('node:fs');
  const fx = JSON.parse(readFileSync(new URL('./fixtures/plan-ends.json', import.meta.url), 'utf8'));
  const bad = [], used = new Set();
  for (const [tree, , pieces] of TREES.filter(t => /^starter-(white|qg|sic|kid)$/.test(t[0]))) for (const P of pieces) {
    const r = fx[P.id];
    if (!r || r.depth !== 18 || r.moves !== P.moves || r.plan !== P.plan.text) { bad.push(`${tree} ${P.id}: run tools/plan_ends.py for it (the moves or the plan changed)`); continue; }
    for (const [reply, move, value, best] of r.rows.filter(x => x[2] < 50)) {
      const row = [...PLAN_SAYS, ...PLAN_LEAVES].find(x => x[0] === P.id && x[1] === reply);
      if (row && (PLAN_LEAVES.includes(row) || P.plan.text.includes(row[2]))) { used.add(row); continue; }
      bad.push(`${tree} ${P.id}: after ${reply || 'the last move'}, ${move} is ${value / 100} and ${best} is better; the plan does not say so`);
    }
  }
  assert.deepEqual(bad, []);
  assert.deepEqual([...PLAN_SAYS, ...PLAN_LEAVES].filter(x => !used.has(x)).map(x => `${x[0]} ${x[1]}`), [], 'rows no line needs any more');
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
