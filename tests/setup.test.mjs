// The set-up screen's position logic and its paste field (js/setup.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { START_FEN, piecesOf, placementOf, castlingOf, fenOf, readFen, completeFen, problemOf, readPgn, readPaste, seedVars, badMove } from '../js/setup.js';

const at = text => readFen(text);
const why = text => problemOf(at(text));

test('pieces and placement go both ways', () => {
  for (const fen of [START_FEN, 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1'])
    assert.equal(placementOf(piecesOf(fen.split(' ')[0])), fen.split(' ')[0]);
  for (const bad of ['', '8/8/8', '9/8/8/8/8/8/8/8', '7/8/8/8/8/8/8/8', 'ppppppppp/8/8/8/8/8/8/8', '8/8/8/8/8/8/8/44p'])
    assert.equal(piecesOf(bad), null, bad);
});

test('castling is what the kings and rooks allow', () => {
  assert.equal(castlingOf(piecesOf(START_FEN.split(' ')[0])), 'KQkq');
  assert.equal(castlingOf({ e1: 'wk', h1: 'wr', e8: 'bk', a8: 'br' }), 'Kq');
  assert.equal(castlingOf({ e1: 'wk', a1: 'wr', e8: 'bk', h8: 'br' }), 'Qk');
  assert.equal(castlingOf({ d1: 'wk', h1: 'wr', a1: 'wr', e8: 'bk' }), '-');
  assert.equal(castlingOf({ e1: 'wk', h1: 'br' }), '-');
});

test('a short FEN is completed: side to move, castling from the pieces, counters', () => {
  const short = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b';
  assert.equal(completeFen(short), short + ' KQkq - 0 1');
  assert.equal(completeFen(short.split(' ')[0]), short.split(' ')[0] + ' w KQkq - 0 1');
  assert.equal(completeFen('4k3/8/8/8/8/8/8/4K2R w'), '4k3/8/8/8/8/8/8/4K2R w K - 0 1');
  assert.equal(completeFen('  "4k3/8/8/8/8/8/8/4K3 b - -"  '), '4k3/8/8/8/8/8/8/4K3 b - - 0 1');
  assert.equal(completeFen('FEN: 4k3/8/8/8/8/8/8/4K3_b_-_-_4_40'), '4k3/8/8/8/8/8/8/4K3 b - - 4 40');
  for (const fen of [completeFen(short), completeFen(short.split(' ')[0])]) assert.doesNotThrow(() => new Chess(fen));
});

test('castling and en passant the pieces do not allow are dropped', () => {
  assert.equal(completeFen('4k3/8/8/8/8/8/8/4K2R w KQkq - 0 1'), '4k3/8/8/8/8/8/8/4K2R w K - 0 1');
  assert.equal(completeFen('r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1'), 'r3k2r/8/8/8/8/8/8/R3K2R w - - 0 1'); // (rights he gave up stay given up)
  assert.equal(completeFen('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2'), '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 2');
  assert.equal(completeFen('4k3/8/8/4P3/8/8/8/4K3 w - d6 0 2'), '4k3/8/8/4P3/8/8/8/4K3 w - - 0 2');
  assert.equal(completeFen('4k3/8/8/3pP3/8/8/8/4K3 b - d6 0 2'), '4k3/8/8/3pP3/8/8/8/4K3 b - - 0 2');
});

test('not a FEN', () => {
  for (const bad of ['', 'hello', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR white', '4k3/8/8/8/8/8/8/4K3 w x', '4k3/8/8/8/8/8/8/4K3 w - - 0 1 extra'])
    assert.equal(readFen(bad), null, bad);
});

test('every impossible position gets its sentence', () => {
  assert.equal(why('4k3/8/8/8/8/8/8/8 w'), 'White has no king.');
  assert.equal(why('8/8/8/8/8/8/8/4K3 w'), 'Black has no king.');
  assert.equal(why('8/8/8/8/8/8/8/8 w'), 'White has no king.');
  assert.equal(why('4k3/8/8/8/8/8/8/3KK3 w'), 'White has more than one king.');
  assert.equal(why('3kk3/8/8/8/8/8/8/4K3 w'), 'Black has more than one king.');
  assert.equal(why('4k3/8/8/8/8/8/8/P3K3 w'), 'A pawn can\'t stand on the first or last rank.');
  assert.equal(why('p3k3/8/8/8/8/8/8/4K3 w'), 'A pawn can\'t stand on the first or last rank.');
  assert.equal(why('4k3/8/8/8/8/N7/NNNNNNNN/NNNNKNNN w'), 'White has more than 16 pieces.');
  assert.equal(why('4k3/8/8/8/8/P7/PPPPPPPP/4K3 w'), 'White has more than 8 pawns.');
  assert.equal(why('4k3/pppppppp/p7/8/8/8/8/4K3 w'), 'Black has more than 8 pawns.');
  assert.equal(why('8/8/8/8/8/8/3k4/4K3 w'), 'The two kings can\'t stand next to each other.');
  assert.equal(why('4k3/8/8/8/8/8/8/4RK2 w'), 'Black is in check, so it can\'t be White\'s move.');
  assert.equal(why('4kr2/8/8/8/8/8/8/5K2 b'), 'White is in check, so it can\'t be Black\'s move.');
  assert.equal(why('4k2R/8/8/8/8/8/8/r3K3 w'), 'Both kings are in check, which can\'t happen.');
});

test('a possible position has no sentence, the side to move may be in check', () => {
  assert.equal(problemOf(at(START_FEN)), null);
  assert.equal(why('4k3/8/8/8/8/8/8/4RK2 b'), null);
  assert.equal(why('R3k3/8/4K3/8/8/8/8/8 b'), null); // (mate is a position too)
});

test('a pasted game keeps its main line and side lines', () => {
  const g = readPgn(`[Event "Study"]\n[Result "*"]\n\n1. e4 {best by test} e5 (1... c5 2. Nf3 (2. Nc3 $1 Nc6) 2... d6) 2. Nf3!? Nc6 3. Bb5 (3. Bc4 Bc5) a6 *`);
  assert.equal(g.start, START_FEN);
  assert.deepEqual(g.moves, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6']);
  { const c = new Chess(); for (const u of g.moves) c.move(u); assert.equal(g.end, c.fen()); }
  assert.deepEqual(g.vars.map(v => [v.at, v.moves.map(m => m.san).join(' ')]), [[1, 'c5 Nf3 d6'], [1, 'c5 Nc3 Nc6'], [4, 'Bc4 Bc5']]);
  for (const v of g.vars) { const c = new Chess(); for (const u of [...g.moves.slice(0, v.at), ...v.moves.map(m => m.uci)]) c.move(u); assert.equal(c.fen(), v.moves[v.moves.length - 1].fen); }
});

test('a side line can run past the end, repeat another, or break', () => {
  assert.deepEqual(readPgn('1.e4 e5 (1...e5 2.d4) 2.Nf3').vars.map(v => [v.at, v.moves.map(m => m.san)]), [[2, ['d4']]]);
  assert.deepEqual(readPgn('1.e4 e5 (1...c5) (1...c5 2.Nf3) (1...c5)').vars.map(v => v.moves.map(m => m.san)), [['c5', 'Nf3']]);
  const g = readPgn('1.e4 e5 (1...c5 2.Ke3 Nc6 (2...d6)) 2.Nf3'); // (Ke3 cannot be played: the line stops before it, and nothing hangs on it)
  assert.deepEqual(g.moves, ['e2e4', 'e7e5', 'g1f3']);
  assert.deepEqual(g.vars.map(v => v.moves.map(m => m.san)), [['c5']]);
});

test('a game from a set-up position, castling written with zeros, and what is not a game', () => {
  const g = readPgn('[SetUp "1"]\n[FEN "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"]\n\n1. 0-0 0-0-0 1/2-1/2');
  assert.equal(g.start, 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  assert.deepEqual(g.moves, ['e1g1', 'e8c8']);
  assert.deepEqual(readPgn('[FEN "4k3/8/8/8/8/8/8/4K3 w - - 0 1"]\n\n*').moves, []);
  for (const bad of ['hello', 'hello world', '1. e4 e4', '1. Nf9', '[FEN "8/8/8/8/8/8/8/8 w - - 0 1"]\n1. e4', '*']) assert.equal(readPgn(bad), null, bad);
});

test('the paste field tells a FEN from a game', () => {
  assert.equal(readPaste('4k3/8/8/8/8/8/8/4K3 b').kind, 'fen');
  assert.equal(readPaste('e4 e5 Nf3').kind, 'pgn');
  assert.equal(readPaste('   '), null);
  assert.equal(readPaste('not a game'), null);
});

test('pasted side lines join the board\'s kept lines without doubling', () => {
  const g = readPgn('1.e4 e5 (1...c5 2.Nf3) 2.Nf3 (2.Bc4)');
  const rec = { vars: [], seq: 0 };
  seedVars(rec, g.vars); seedVars(rec, g.vars);
  assert.deepEqual(rec.vars.map(v => [v.id, v.at, v.moves.length]), [[1, 1, 2], [2, 2, 1]]);
  assert.equal(rec.seq, 2);
  rec.vars[0].moves.push({ uci: 'd7d6' }); // (his own moves on top of a pasted line stay)
  seedVars(rec, g.vars);
  assert.deepEqual(rec.vars.map(v => v.moves.length), [3, 1]);
});

test('a state written out is read back the same', () => {
  const s = at('r3k2r/8/8/8/8/8/8/R3K2R b Kq - 5 20');
  assert.deepEqual(at(fenOf(s)), s);
});

test('a game with a move that cannot be played says which move', () => {
  const head = '[Event "x"]\n[White "A"]\n[Black "B"]\n\n';
  assert.equal(badMove(`${head}1. e4 e5 2. Nf3 Nc6 3. Bc4 Nxd5 4. O-O 1-0`), '3...Nxd5');
  assert.equal(badMove('1.e4 e5 2.Qxf7+??'), '2.Qxf7+'); // (the marks after the move are not part of it)
  assert.equal(badMove('1. e4 (1. d5) e5 2. Ke3 *'), '2.Ke3'); // (a side line is not the game)
  assert.equal(badMove('[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 30"]\n30. e4 Kd7 31. e6'), '31.e6');
  assert.equal(badMove(`${head}1. e4 e5 1-0\n\n[Event "y"]\n\n1. e4 e5 1-0`), null); // (the first game is whole)
  assert.equal(badMove(`${head}1. e4 e5 2. Nf3 Nc6 1/2-1/2`), null);
  assert.equal(badMove('not a game at all'), null);
  assert.equal(badMove(''), null);
});
