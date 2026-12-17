// "Analyze from here" (js/anahere.js): the analysis board's move list for the position a screen shows, from move 1 when there is one;
// the A key (js/keys.js); the new file in sw.js SHELL; the Hebrew of the button.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { anaArgs, lineShown, prefixTo, gameLineTo, sanToUci, posOf, START } from '../js/anahere.js';
import { keyOf } from '../js/keys.js';
import { Chess } from '../lib/chess.js';

const fenAfter = (sans, start) => { const c = new Chess(start); for (const m of sans) c.move(m); return c.fen(); };
// an Accelerated Dragon line (he plays Black): 1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7 6.Be3 Nf6 7.Bc4 O-O 8.Bb3 d6 9.f3 Bd7 10.Qd2 Nxd4 11.Bxd4 b5
const DRAGON = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 f3 Bd7 Qd2 Nxd4 Bxd4 b5'.split(' ');

test('a line screen: the moves from move 1 up to the live position, or the browsed one', () => {
  const ucis = sanToUci(START, ['e4', 'c5', 'Nf3', 'Nc6', 'd4']);
  assert.deepEqual(ucis, ['e2e4', 'c7c5', 'g1f3', 'b8c6', 'd2d4']);
  assert.deepEqual(lineShown({ ucis, k: 3 }), ['e2e4', 'c7c5', 'g1f3'], 'k moves played: the board waits for move k+1');
  assert.deepEqual(lineShown({ ucis, k: 3, at: 1 }), ['e2e4'], 'browsing back to move 1: that position');
  assert.deepEqual(lineShown({ ucis, k: 3, at: 0 }), [], 'the start position');
  assert.deepEqual(lineShown({ ucis, k: 3, at: 9 }), ['e2e4', 'c7c5', 'g1f3'], 'never past the live position');
  assert.deepEqual(lineShown({ ucis, k: 0 }), []);
});

test('the analysis arguments: legal moves from the start, the ply shown, the position they reach', () => {
  const ucis = sanToUci(START, ['e4', 'c5', 'Nf3']);
  const a = anaArgs({ moves: ucis, color: 'b' });
  assert.equal(a.fen, START); assert.deepEqual(a.moves, ucis); assert.equal(a.ply, 3); assert.equal(a.color, 'b');
  assert.equal(posOf(a.end), posOf(fenAfter(['e4', 'c5', 'Nf3'])));
  const bad = anaArgs({ moves: [...ucis, 'e1e8', 'b8c6'] });
  assert.deepEqual(bad.moves, ucis, 'a move that does not play ends the list (nothing after it)');
  assert.equal(anaArgs({ moves: ['e2e4', null] }).ply, 1, 'a missing move ends it too');
  assert.equal(anaArgs({}).ply, 0); assert.equal(anaArgs({}).fen, START); assert.equal(anaArgs({ color: 'x' }).color, 'w');
  // a promotion keeps its piece
  const pf = '8/P7/8/8/8/8/k7/7K w - - 0 1', p = anaArgs({ start: pf, moves: ['a7a8n'] });
  assert.deepEqual(p.moves, ['a7a8n']); assert.equal(p.fen, pf); assert.ok(p.end.startsWith('N7/'));
  // a bad start position falls back to the start
  assert.equal(anaArgs({ start: 'not a fen', moves: ['e2e4'] }).fen, START);
});

test('a line mid-round: the moves from move 1 up to the move he is asked for, Black to move', () => {
  const ucis = sanToUci(START, DRAGON);
  assert.equal(ucis.length, DRAGON.length);
  const a = anaArgs({ moves: lineShown({ ucis, k: 19 }), color: 'b' });
  assert.equal(a.ply, 19); assert.equal(a.fen, START); assert.equal(a.color, 'b');
  assert.equal(posOf(a.end), posOf(fenAfter(DRAGON.slice(0, 19))));
  assert.equal(a.end.split(' ')[1], 'b', 'after 10.Qd2 he is to play 10...Nxd4');
  const v = anaArgs({ moves: lineShown({ ucis, k: 19, at: 8 }), color: 'b' });
  assert.equal(v.ply, 8, 'browsed back to 4...g6: that position');
});

test('a position from one of his games: the game from move 1 up to it, else the position alone', () => {
  const sans = ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'];
  const g = { uci: sanToUci(START, sans) };
  const f4 = fenAfter(sans.slice(0, 4));
  assert.equal(prefixTo(START, g.uci, f4), 4);
  assert.equal(prefixTo(START, g.uci, START), 0, 'the start position itself');
  assert.equal(prefixTo(START, g.uci, fenAfter(['e4'])), -1, 'not in this game');
  assert.equal(prefixTo(START, g.uci, f4.replace(/ \d+ \d+$/, ' 7 30')), 4, 'the move counters do not matter');
  assert.deepEqual(gameLineTo(g, f4), { start: START, moves: g.uci.slice(0, 4) });
  assert.deepEqual(gameLineTo(g, fenAfter(['e4'])), { start: fenAfter(['e4']), moves: [] });
  assert.deepEqual(gameLineTo(null, f4), { start: f4, moves: [] });
  // a game from a set-up position
  const sf = fenAfter(['e4', 'e5']), g2 = { startFen: sf, uci: sanToUci(sf, ['Nf3', 'Nc6']) };
  assert.deepEqual(gameLineTo(g2, fenAfter(['e4', 'e5', 'Nf3'])), { start: sf, moves: ['g1f3'] });
});

test('A opens the analysis board (A on a Hebrew layout too); never while typing or with a modifier', () => {
  assert.equal(keyOf({ key: 'a' }), 'analyze'); assert.equal(keyOf({ key: 'A' }), 'analyze');
  assert.equal(keyOf({ key: 'ש', code: 'KeyA' }), 'analyze', 'the A key on a Hebrew layout');
  assert.equal(keyOf({ key: 'a' }, { typing: true }), null);
  assert.equal(keyOf({ key: 'a', repeat: true }), null);
  for (const m of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(keyOf({ key: 'a', [m]: true }), null, m);
});

test('F flips the board (F on a Hebrew layout too); never while typing, with a modifier or held down', () => {
  assert.equal(keyOf({ key: 'f' }), 'flip'); assert.equal(keyOf({ key: 'F' }), 'flip');
  assert.equal(keyOf({ key: 'כ', code: 'KeyF' }), 'flip', 'the F key on a Hebrew layout');
  assert.equal(keyOf({ key: 'f' }, { typing: true }), null); assert.equal(keyOf({ key: 'f', repeat: true }), null);
  for (const m of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(keyOf({ key: 'f', [m]: true }), null, m);
});

test('sw.js SHELL has js/anahere.js; the button has its Hebrew', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  assert.ok(shell.includes('./js/anahere.js'));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("'Analyze from here'") && app.includes("'נתח מכאן'"), 'the title and aria-label in English and Hebrew');
  assert.ok(app.includes("'Flip board'") && app.includes("'הפוך לוח'"), 'Flip board in English and Hebrew');
});
