// The PGN reader (js/pgntree.js). Every text here is made up for the test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readPgn, readPgnSync, decodePgn, MAX_PLIES, MAX_GAMES } from '../js/pgntree.js';

// every root-to-leaf line of a game, as movetext
const lines = node => (node.kids.length ? node.kids.flatMap(k => lines(k).map(l => [k.san, ...l])) : [[]]);
const text = g => lines(g.root).map(l => l.join(' '));
const at = (g, moves) => moves.split(' ').reduce((n, s) => n && n.kids.find(k => k.san === s), g.root);
const one = s => { const { games } = readPgnSync(s); assert.equal(games.length, 1, 'one game'); return games[0]; };

test('variations inside variations, numbers and black dots', () => {
  const g = one('1. e4 e5 (1... c5 2. Nf3 (2. Nc3 Nc6 (2... d6)) 2... d6) 2. Nf3 Nc6 (2... d6 3. d4) 3. Bb5 *');
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6 Bb5', 'e4 e5 Nf3 d6 d4', 'e4 c5 Nf3 d6', 'e4 c5 Nc3 Nc6', 'e4 c5 Nc3 d6']);
  assert.equal(g.bad.length, 0);
  assert.equal(g.plies, 13);
});

test('two side lines of one move, and the same move twice is one', () => {
  const g = one('1.e4 (1.d4 d5) (1.c4) 1...e5 (1...c5) 2.Nf3 (2.Nf3 Nc6) *');
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6', 'e4 c5', 'd4 d5', 'c4']);
});

test('several comments in a row, comments after a side line, before a game and before a side line\'s first move', () => {
  const g = one('{About the chapter.} 1. e4 {one} {two} e5 (1... c5 {sharp}) {solid} 2. Nf3 ( {instead} 2. Nc3 ) *');
  assert.equal(g.root.note, 'About the chapter.');
  assert.equal(at(g, 'e4').note, 'one two');
  assert.equal(at(g, 'e4 c5').note, 'sharp');
  assert.equal(at(g, 'e4 e5').note, 'solid');
  assert.equal(at(g, 'e4 e5 Nc3').note, 'instead');
});

test('clock, arrow and engine marks are not notes', () => {
  const g = one('1. e4 { [%eval 0.3] [%clk 0:09:00] } e5 { [%csl Gf7][%cal Gc4f7] The point. [%evp 0,2,1,2] } 2. Nf3 {@@StartBlockQuote@@Quoted@@EndBlockQuote@@} *');
  assert.equal(at(g, 'e4').note, '');
  assert.equal(at(g, 'e4 e5').note, 'The point.');
  assert.equal(at(g, 'e4 e5 Nf3').note, 'Quoted');
});

test('HTML in a comment stays plain text', () => {
  const g = one('1. e4 {<img src=x onerror=alert(1)> <b>bold</b>} e5 *');
  assert.equal(at(g, 'e4').note, '<img src=x onerror=alert(1)> <b>bold</b>');
});

test('NAGs and marks written on the move', () => {
  const g = one('1. e4! e5?? 2. Nf3 $2 Nc6 !? 3. Bb5?! a6 $14 4. Ba4!! $2 Nf6 $146 *');
  const q = m => at(g, m).q;
  assert.equal(q('e4'), 1);
  assert.equal(q('e4 e5'), 4);
  assert.equal(q('e4 e5 Nf3'), 2);
  assert.equal(q('e4 e5 Nf3 Nc6'), 5);
  assert.equal(q('e4 e5 Nf3 Nc6 Bb5'), 6);
  assert.equal(q('e4 e5 Nf3 Nc6 Bb5 a6'), 0);
  assert.equal(q('e4 e5 Nf3 Nc6 Bb5 a6 Ba4'), 3);
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6']);
});

test('moves are rewritten the one way the app writes them', () => {
  const g = one('1. e2e4 e7-e5 2. Ng1f3 Nc6 3. Bf1c4 Bc5 4. 0-0 Ng8f6 5. d3 o-o 6. Nbd2 d6 *');
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 O-O Nbd2 d6']);
  assert.deepEqual(text(one('1.d4 d5 2.c4 dc4 3.e3 b5 4.a4 c6 5.ab5 cxb5 6.Qf3 *')), ['d4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5 Qf3']);
});

test('a move that cannot be played: the line stops before it, the rest of the game is read', () => {
  const g = one('1. e4 e5 (1... c5 2. Nf4 d6 (2... e6) 3. d4) 2. Nf3 Nc6 *');
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6', 'e4 c5']);
  assert.deepEqual(g.bad, [{ ply: 2, san: 'Nf4', kind: 'bad' }]);
});

test('a side line written beside a move that cannot be played is still read', () => {
  const g = one('1. e4 e5 2. Nf4 (2. Nc3 Nc6) (2. Bc4) Nc6 3. d4 *');
  assert.deepEqual(text(g), ['e4 e5 Nc3 Nc6', 'e4 e5 Bc4']);
});

test('an ambiguous move stops the line', () => {
  const g = one('1. d4 d5 2. Nf3 Nf6 3. Nd2 e6 *');
  assert.deepEqual(text(g), ['d4 d5 Nf3 Nf6']);
  assert.deepEqual(g.bad, [{ ply: 4, san: 'Nd2', kind: 'bad' }]);
});

test('a word that is no move stops the line (never skipped)', () => {
  const g = one('1. e4 e5 2. Sf3 Sc6 3. Lb5 a6 *');
  assert.deepEqual(text(g), ['e4 e5']);
  assert.equal(g.bad.length, 1);
});

test('"--", Z0 and <> stop the line', () => {
  for (const nul of ['--', 'Z0', '<>', '0000']) {
    const g = one(`1. e4 e5 2. ${nul} Nc6 3. d4 *`);
    assert.deepEqual(text(g), ['e4 e5'], nul);
    assert.equal(g.bad[0].kind, 'null', nul);
  }
});

test('a set-up position is left out and counted; the start position written out is not', () => {
  const { games } = readPgnSync(`[Event "A"]
[SetUp "1"]
[FEN "4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"]

1. e4 *

[Event "B"]
[FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"]

1. d4 *

[Event "C"]
[Variant "Antichess"]

1. e3 *`);
  assert.deepEqual(games.map(g => g.skip), ['setup', null, 'variant']);
  assert.deepEqual(games.map(g => g.plies), [0, 1, 0]);
});

test('";" comments, "%" lines, a BOM, CRLF and Windows letters', () => {
  const g = one('﻿% made by a program\r\n[Event "x"]\r\n\r\n1. e4 ; to the end of the line 2. d4\r\n1... e5\r\n% another\r\n2. Nf3 *\r\n');
  assert.deepEqual(text(g), ['e4 e5 Nf3']);
  assert.equal(at(g, 'e4').note, 'to the end of the line 2. d4');
  assert.equal(decodePgn(new Uint8Array([0x7b, 0xe9, 0x7d])), '{é}');
  assert.equal(decodePgn(new TextEncoder().encode('{é}')), '{é}');
  assert.equal(decodePgn(new Uint8Array([0xff, 0xfe, 0x31, 0, 0x2e, 0])), '1.');
});

test('results in odd places do not split a game', () => {
  const g = one('[Event "x"]\n1. e4 1-0 e5 (1... c5 0-1) 1/2-1/2 2. Nf3 * {after} (2. Nc3) ½-½');
  assert.deepEqual(text(g), ['e4 e5 Nf3', 'e4 e5 Nc3', 'e4 c5']);
});

test('several games: by headers, and by a second "1." without them', () => {
  const two = readPgnSync('[Event "Study: One"]\n\n1. e4 e5 *\n\n\n[Event "Study: Two"]\n\n{only words} *\n[Event "Three"]\n1. d4 *');
  assert.deepEqual(two.games.map(g => g.tags.Event), ['Study: One', 'Study: Two', 'Three']);
  assert.deepEqual(two.games.map(g => g.plies), [2, 0, 1]);
  const bare = readPgnSync('1. e4 e5 2. Nf3\n\n1. d4 d5 1-0\n1. c4');
  assert.deepEqual(bare.games.map(g => text(g)[0]), ['e4 e5 Nf3', 'd4 d5', 'c4']);
});

test('headers: quotes inside a value, several on one line', () => {
  const g = one('[Event "The \\"best\\" line"] [White "A"]\n[Site "he said "go" twice"]\n1. e4 *');
  assert.equal(g.tags.Event, 'The "best" line');
  assert.equal(g.tags.White, 'A');
  assert.equal(g.tags.Site, 'he said "go" twice');
  const p = one('[__proto__ "x"]\n[constructor "y"]\n1. e4 *');
  assert.equal(p.tags.constructor, 'y');
  assert.equal({}.x, undefined);
});

test('the shapes study sites and database programs export', () => {
  const study = `[Event "My study: A chapter"]
[Site "https://example.org/study/abc"]
[Result "*"]
[Variant "Standard"]
[ECO "C50"]
[Orientation "black"]
[ChapterName "A chapter"]

{ Intro text. } 1. e4 e5 2. Nf3 Nc6 3. Bc4 { [%cal Gc4f7] } 3... Bc5 (3... Nf6 $5 { Two knights. } 4. d3) 4. c3 Nf6 *`;
  const g = one(study);
  assert.deepEqual(text(g), ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3']);
  assert.equal(g.tags.Orientation, 'black');
  const db = one('[Event "?"]\n[White "Chapter 1"]\n[Black "Line 2"]\n\n1.e4 c6 2.d4 d5 3.e5 Bf5 {[%tqu "En","","","",""]} 4.h4 h5N ⩲ 5.c4 +- e6 = *');
  assert.deepEqual(text(db), ['e4 c6 d4 d5 e5 Bf5 h4 h5 c4 e6']);
  assert.equal(db.bad.length, 0);
});

test('a very long line is cut at the limit', () => {
  const g = one('1. ' + 'Nf3 Nf6 Ng1 Ng8 '.repeat(100) + '*');
  assert.equal(g.plies, MAX_PLIES);
});

test('never throws, on anything', () => {
  const junk = ['', null, undefined, '(((((', ')))))', '{never closed', '[', '[%', '[%['.repeat(2000), '1.', '1. ( e4', '$', '$999999', '*', '<', '>', 'just some words to read',
    '1. e4 (1. ) ) ( e5', '[Event "x"', 'e4'.repeat(5000), '!'.repeat(20000) + 'x', ';', '%', '\u0000\u0001\u0002', '😀 1. e4 😀', '1. e4 e5 2. Ke2 Ke7 3. Ke3 Ke6 --'];
  for (const s of junk) assert.doesNotThrow(() => readPgnSync(s), String(s).slice(0, 20));
  let seed = 7; const rnd = k => (seed = (seed * 48271) % 2147483647) % k;
  const bits = ['(', ')', '{', '}', '[', ']', '"', ' ', '\n', '1.', '2...', 'e4', 'e5', 'Nf3', 'O-O', '--', '$1', '!', '?', '*', '1-0', ';', '%', 'x', '<>', '[Event "', 'FEN'];
  for (let t = 0; t < 400; t++) {
    let s = ''; for (let i = rnd(120); i > 0; i--) s += bits[rnd(bits.length)];
    assert.doesNotThrow(() => readPgnSync(s), s);
  }
  assert.equal(readPgnSync('just some words to read').games.length, 0);
});

test('read in slices: the same result, progress, and it can be cancelled', async () => {
  const s = '[Event "x"]\n1. e4 e5 2. Nf3 Nc6 *\n\n'.repeat(300);
  const seen = [];
  const r = await readPgn(s, { slice: 0, onProgress: p => seen.push(p) });
  assert.deepEqual(r.games.map(text), readPgnSync(s).games.map(text));
  assert.equal(r.games.length, 300);
  assert.ok(seen.length > 3 && seen.every((p, i) => p >= 0 && p <= 1 && (!i || p >= seen[i - 1])));
  let pauses = 0;
  assert.equal(await readPgn(s, { slice: 0, cancelled: () => pauses > 1, pause: async () => { pauses++; } }), null);
  assert.equal(pauses, 2);
});

test('an unclosed comment ends at the next game, and that chapter is marked', () => {
  const { games } = readPgnSync('[Event "A"]\n\n1. e4 {oops e5 2. Nf3 *\n\n[Event "B"]\n\n1. d4 {fine} d5 *\n\n[Event "C"]\r\n\r\n1. c4 {also open\r\n\r\n[Site "s"]\r\n[Event "D"]\r\n\r\n1. b3 *');
  assert.deepEqual(games.map(text), [['e4'], ['d4 d5'], ['c4'], ['b3']]);
  assert.deepEqual(games.map(g => g.bad.map(b => b.kind)), [['open'], [], ['open'], []]);
  assert.deepEqual(one('1. e4 e5 {never closed').bad.map(b => b.kind), ['open']);
  // a blank line inside a comment is not the end of it, and neither is a bracket
  const long = one('1. e4 { first\n\nsecond [sic] } e5 *');
  assert.deepEqual([text(long), long.bad], [['e4 e5'], []]);
});

test('braces inside a comment stay in it', () => {
  for (const s of ['1. e4 { a {b} c } e5 2. Nf3 *', '1. e4 { {b} } e5 2. Nf3 *', '1. e4 { a {b {c} d} e } e5 2. Nf3 *']) {
    const g = one(s);
    assert.deepEqual([text(g), g.bad], [['e4 e5 Nf3'], []], s);
  }
  // one stray "{" inside a comment takes nothing with it
  const g = one('1. e4 { a smile :{ } e5 2. Nf3 { x } Nc6 *');
  assert.deepEqual([text(g), g.bad], [['e4 e5 Nf3 Nc6'], []]);
});

test('other ways of writing a move, and engine numbers outside comments', () => {
  assert.deepEqual(text(one('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O–O Nf6 *')), ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6']);
  assert.deepEqual(text(one('1. f3 e5 2. g4 Qh4++ 0-1')), ['f3 e5 g4 Qh4#']);
  assert.deepEqual(text(one('1. e4 d5 2. exd5 c6 3. dxc6 Nf6 4. cxb7 Nfd7 5. bxa8(Q) Nb6 *')), ['e4 d5 exd5 c6 dxc6 Nf6 cxb7 Nfd7 bxa8=Q Nb6']);
  const g = one('1. e4 +0.35 e5 0.35/12 2. Nf3 -1.20/24 Nc6 (+0.10) 3. Bb5 1.00 a6 *');
  assert.deepEqual([text(g), g.bad], [['e4 e5 Nf3 Nc6 Bb5 a6'], []]);
  assert.deepEqual(text(one('1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.0-0 Nf6 *')), ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6']);
});

test('more games than are read: said', () => {
  const s = '[Event "x"]\n\n1. e4 *\n\n';
  const all = readPgnSync(s.repeat(MAX_GAMES)), more = readPgnSync(s.repeat(MAX_GAMES + 3));
  assert.deepEqual([all.games.length, all.cut, more.games.length, more.cut], [MAX_GAMES, false, MAX_GAMES, true]);
});
