// A position of a positional lesson is about its lesson (docs/specs/2026-12-31-lesson-check.md, tests 1 to 4; tools/lesson_concepts.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { CONCEPTS, ideaFails, answers, quietStatic, judge, chains, holeFor, pvNet } from '../tools/lesson_concepts.mjs';
import { LESSONS, gamePick } from '../js/lessons.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const DATA = read('../data/positional.json'), LINES = read('./fixtures/lesson-lines.json');
const failsOnBoard = (concept, fen, uci) => ideaFails(concept, fen, uci) || quietStatic(concept, fen, uci);

// what the old data asked for and must never come back
const BAD = [
  ['openfile', 'Rn1r3r/1N1kn1Rp/4p1bB/3pP3/8/8/5PPP/6K1 b - - 0 28', 'd8g8', 'the rook runs from a knight and hits a rook'],
  ['openfile', 'r3r1k1/3b1pp1/p2b1n1p/1p1p4/7B/P2B1N1P/1qP2PP1/R2QR1K1 w - - 0 18', 'a1b1', 'it just hits the queen'],
  ['openfile', '1r1qkb1r/Q1p2pp1/4pn1p/5b1P/1n1PP3/2N2N2/PP3PP1/R1B1KB1R b KQk - 0 11', 'b8a8', 'it just hits the queen'],
  ['openfile', 'r5r1/PR4p1/3kb1R1/5p1p/3p1P2/6P1/2PK3P/8 b - - 3 42', 'g8e8', 'the file behind your own bishop'],
  ['openfile', 'r5r1/PR4p1/4b1R1/3k1p1p/3p1P2/3K2P1/2P4P/8 b - - 5 43', 'g8e8', 'the same ending'],
  ['openfile', 'r5r1/PR4p1/3kb1R1/5p1p/3p1P2/3K2P1/2P4P/8 b - - 9 45', 'g8e8', 'the same ending'],
  ['openfile', 'r5r1/PR4p1/3kb1R1/5p2/3K1P1p/6P1/2P4P/8 b - - 0 46', 'g8d8', 'the same ending'],
  ['openfile', 'r5r1/PR4p1/3kb1R1/5p2/3K1P2/6P1/2P5/8 b - - 0 47', 'g8d8', 'the same ending'],
  ['break', '7r/8/pp1k4/5p2/1P1P2pp/P3PP2/2R1K2P/8 b - - 0 32', 'g4g3', 'a pawn running'],
  ['break', '4R3/8/p2q1r1p/1pNp1k2/1P1P1p2/8/P1R2PPP/6K1 b - - 0 31', 'f4f3', 'a pawn running'],
  ['isolated', '4Rrk1/8/p2qR2p/1pNp4/1P1P4/5p1P/P4PP1/6K1 b - - 1 36', 'd6f4', 'the queen is hit and the king is the point'],
  ['isolated', 'r1b2r1k/5p1p/p1q1p3/1p2pp2/1P4Q1/P2B4/2P2PPP/R4RK1 w - - 0 18', 'g4h4', 'an attack on the king, the queen moving from a pawn'],
  ['rook7', '8/5k2/4N3/3P1p1r/2b2p2/8/4pK2/2R5 b - - 1 55', 'h5h2', 'a check that only chases'],
];
test('the old positions that were not about their lesson are turned down', () => {
  for (const [concept, fen, uci, what] of BAD) {
    assert.notEqual(failsOnBoard(concept, fen, uci), '', `${concept} ${uci}: ${what}`);
    assert.equal(judge(concept, { fen, uci, top: [{ uci, v: 0, pv: [uci] }], nul: null }).ok, false, `${concept} ${uci}: ${what}`);
    assert.ok(!DATA.some(x => x.fen === fen && x.concept === concept && x.best === uci), `${concept} ${uci} is not shown`);
  }
});

// the good one: ...Rad1 takes the open d-file (lines: Stockfish, 2 million nodes, tools/lesson_mine.mjs)
const RAD1 = '2r2rk1/p3p1bp/1pq3p1/4p3/6Q1/2N4P/PPP3P1/R3R1K1 w - - 2 19';
const rad1 = () => structuredClone({ fen: RAD1, uci: 'a1d1',
  top: [{ uci: 'a1d1', v: -0.54, pv: ['a1d1', 'a7a6', 'g4d7', 'g7f6', 'e1e2', 'c6c4', 'd7d5', 'c4d5', 'd1d5'] }, { uci: 'g4b4', v: -0.88, pv: ['g4b4', 'c6c5'] }],
  nul: { v: -1.93, pv: ['f8f4', 'g4e2', 'e5e4', 'c3e4', 'c6c2', 'a1b1'] }, threat: null });
test('a rook to an open file passes', () => {
  const r = judge('openfile', rad1());
  assert.equal(r.why, ''); assert.ok(r.ok); assert.deepEqual(r.accept, ['a1d1']);
});
test('the question names the idea: another quiet move nearly as good is fine, another answer as good is accepted, a capture as good is not', () => {
  const quiet = rad1(); quiet.top[1] = { uci: 'g4e2', v: -0.56, pv: ['g4e2'] };
  assert.equal(judge('openfile', quiet).why, ''); assert.deepEqual(judge('openfile', quiet).accept, ['a1d1']);
  const twin = rad1(); twin.more = [{ uci: 'e1d1', v: -0.6, pv: ['e1d1'] }];
  assert.ok(answers('openfile', RAD1, 'e1d1'));
  assert.deepEqual(judge('openfile', twin).accept, ['a1d1', 'e1d1']);
  const taking = rad1(); taking.more = [{ uci: 'g4c8', v: -0.8, pv: ['g4c8', 'f8c8'] }];
  assert.match(judge('openfile', taking).why, /tactics/);
});
test('each engine test can fail it', () => {
  const only = rad1(); only.top[1].v = -4;
  assert.match(judge('openfile', only).why, /tactics decide/);
  const lost = rad1(); lost.top[0].v = -4; lost.top[1].v = -4.3;
  assert.match(judge('openfile', lost).why, /decided/);
  const second = rad1(); second.top = [{ uci: 'g4b4', v: 0, pv: ['g4b4'] }, second.top[0]];
  assert.match(judge('openfile', second).why, /not the best/);
  const mate = rad1(); mate.nul = { mate: -2, pv: [] };
  assert.match(judge('openfile', mate).why, /mate/);
  const sharp = rad1(); sharp.threat = { mate: 2, pv: [] };
  assert.match(judge('openfile', sharp).why, /threatens mate/);
  const unused = rad1(); unused.top[0].pv = ['a1d1', 'a7a6', 'g4e2', 'b6b5'];
  assert.match(judge('openfile', unused).why, /never uses the file/);
});
test('what the board says on its own', () => {
  assert.match(ideaFails('rook7', RAD1, 'a1d1'), /7th/);
  assert.match(ideaFails('develop', RAD1, 'a1d1'), /after move 14/);
  // the d4 knight can be chased by ...c5, the d5 one cannot once the c- and e-pawns are past it
  const c = new Chess('r4rk1/pp3ppp/8/4p3/2p5/2N5/PPP2PPP/R4RK1 w - - 0 1');
  assert.equal(holeFor(c, 'd5', 'w'), true); assert.equal(holeFor(c, 'b4', 'w'), false, 'the a7 pawn can come to a5');
  assert.equal(holeFor(new Chess('r4rk1/pp3ppp/2p5/8/8/2N5/PPP2PPP/R4RK1 w - - 0 1'), 'd5', 'w'), false);
  // White's d4-e5 chain against d5-e6: the base is d4
  assert.deepEqual(chains(new Chess('rnbqkbnr/pp3ppp/4p3/2ppP3/3P4/8/PPP2PPP/RNBQKBNR b KQkq - 0 4'), 'b'), [{ base: 'd4', head: 'e5' }]);
  assert.equal(pvNet(RAD1, ['g4c8', 'f8c8'], 'w', 6).net, -4);
});

test('every position of data/positional.json passes: on the board and with its engine lines', () => {
  const bad = [];
  for (const x of DATA) {
    const l = LINES[`${x.concept}:${x.id}`];
    if (!l) { bad.push(`${x.concept} ${x.id}: no engine lines`); continue; }
    const r = judge(x.concept, { fen: x.fen, uci: x.best, lastUci: l.lastUci, prevFen: l.prevFen, top: l.top, more: l.more, nul: l.nul, threat: l.threat });
    if (!r.ok) bad.push(`${x.concept} ${x.id} ${x.bestSan}: ${r.why}`);
    else if ([...x.accept].sort().join() !== [...r.accept].sort().join()) bad.push(`${x.concept} ${x.id}: accepts ${x.accept}, the lines say ${r.accept}`);
  }
  assert.deepEqual(bad, []);
});
test('each lesson set: one position a game, both colours, easy to hard, no more than 24', () => {
  for (const concept of CONCEPTS) {
    const set = DATA.filter(x => x.concept === concept);
    assert.ok(set.length <= 24, `${concept}: ${set.length}`);
    const games = set.map(x => x.title || x.game?.end || x.id.replace(/-\d+$/, ''));
    assert.equal(new Set(games).size, games.length, `${concept}: two positions of one game`);
    assert.equal(new Set(set.map(x => x.fen.split(' ')[0])).size, set.length, `${concept}: a position twice`);
    if (set.length >= 8) assert.ok(set.some(x => x.color === 'w') && set.some(x => x.color === 'b'), `${concept}: one colour only`);
    assert.deepEqual(set.map(x => x.level), set.map(x => x.level).sort(), `${concept}: easy to hard`);
    for (const x of set) assert.ok([1, 2, 3].includes(x.level) && x.color === x.fen.split(' ')[1], `${concept} ${x.id}`);
  }
  for (const L of LESSONS.filter(L => L.source === 'games')) assert.ok(DATA.some(x => x.concept === L.concept), `${L.id} has positions`);
});
test('every move a position\'s words name is on the board: the answer or a move of the engine\'s line', () => {
  const bad = [];
  for (const x of DATA) {
    const line = LINES[`${x.concept}:${x.id}`].top.find(t => t.uci === x.best), c = new Chess(x.fen), said = [];
    for (const u of line.pv) { try { said.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san.replace(/[+#]/, '')); } catch (e) { break; } }
    // a move is named with a piece letter, a capture or castling; a bare square ("his d6 pawn") is a square
    for (const m of x.why.match(/\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8])/g) || []) if (!said.includes(m)) bad.push(`${x.concept} ${x.id}: ${m} is not in ${said.join(' ')}`);
  }
  assert.deepEqual(bad, []);
});

test('the pick: his own misses among them, the easiest as the example, the rest easy to hard', () => {
  const all = Array.from({ length: 20 }, (_, i) => ({ id: i, level: 1 + (i % 3), game: { lost: i === 2 || i === 5 || i === 8 || i === 11 ? 100 + i : 0 } }));
  const { example, list } = gamePick(all, { own: () => true });
  assert.equal(list.length, 8); assert.equal(example.level, 1); assert.equal(example.game.lost, 0);
  assert.deepEqual(list.map(x => x.level), list.map(x => x.level).sort());
  for (const id of [5, 8, 11]) assert.ok(list.some(x => x.id === id), 'the three costliest are always asked');
  const none = gamePick(all, {});
  assert.ok(none.list.every(x => x.id < 9));
  const one = gamePick(all.slice(0, 1), {}); assert.equal(one.list.length, 1); assert.equal(one.example.id, 0);
});
