// The opening panel's pure helpers (docs/specs/2026-12-18-opening-panel.md): nameOf, repAt, leftAt, seenIn. Real games run only with CT_BACKUP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { nameOf, repAt, leftAt, seenIn } from '../js/opening.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { DRPIECES, BINI_DRPIECES } = await import('../js/dragon.js');
const { WPIECES, WORDER } = await import('../js/white.js');
const { GPIECES } = await import('../js/grunfeld.js');
const { binifyRep } = await import('../js/rep_bini.js');

const openings = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const split = s => s.split(' ');
const SHOT = split('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7'); // the spec's screenshot position
const dragon = { key: 'dragon', name: 'Accelerated Dragon', side: 'b', P: DRPIECES };
const white = { key: 'white', name: 'White with 1.e4', side: 'w', P: WPIECES };
const gr = { key: 'gr', name: 'Grünfeld', side: 'b', P: GPIECES };
const R = binifyRep({ WPIECES, WORDER });
const biniWhite = { key: 'white', name: R.white.name, side: 'w', P: R.white.P }, biniD = { key: 'd', name: R.d.name, side: 'b', P: R.d.P };
const biniDragon = { ...dragon, P: BINI_DRPIECES }; // his own move order, 2...g6 (js/dragon.js binisDragon)
const OR = [white, dragon, gr], BINI = [biniWhite, biniDragon, biniD];

test('nameOf: the screenshot position is the Accelerated Dragon', () => {
  const n = nameOf(SHOT, openings);
  assert.match(n.name, /^Sicilian Defen[cs]e: Accelerated Dragon/); assert.equal(n.eco, 'B34');
  assert.equal(n.eco[0], 'B'); assert.ok(n.ply >= 8 && n.ply <= 10);
  assert.ok(n.bookPly >= n.ply);
  assert.equal(nameOf([], openings).name, '');
    // from a custom start the line still finds the name
  const c = new Chess(); for (const s of SHOT.slice(0, 6)) c.move(s);
  assert.equal(nameOf(SHOT.slice(6), openings, c.fen()).name, n.name);
});

// The analysis board drew its panel before data/openings.json had loaded when the engine was already up (a warm engine answers at once):
// nameOf(..., null) was null, openingPanel's nm.name threw, and the board said "The engine could not start: Cannot read properties of null (reading 'name')".
test('nameOf: with the book not loaded yet, no name (never null)', () => {
  for (const m of [[], SHOT]) assert.deepEqual(nameOf(m, null), { name: '', eco: '', ply: -1, bookPly: -1 });
});

test('repAt: the owner\'s Dragon at several depths, with the move and the replies', () => {
  const a = repAt(OR, split('e4'), undefined, 'b');
  assert.equal(a.tree.key, 'dragon'); assert.equal(a.mine, true); assert.equal(a.ourMove, 'c5');
  assert.equal(repAt(OR, split('e4'), undefined, 'w').tree.key, 'white');
  const b = repAt(OR, split('e4 c5 Nf3'));
  assert.equal(b.ourMove, 'Nc6'); assert.ok(b.why, 'the why of Nc6');
  const c = repAt(OR, SHOT);
  assert.equal(c.tree.key, 'dragon'); assert.equal(c.mine, false); assert.equal(c.ourMove, null);
  assert.ok(c.replies.length >= 1 && c.replies.length <= 3 && c.replies.includes('Be3'), c.replies.join());
  const d = repAt(OR, split('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4'));
  assert.equal(d.ourMove, 'g6'); assert.equal(d.piece.from <= 6, true);
  assert.equal(repAt(OR, split('a3 a6')), null);
});

test('repAt: never a tree of the other colour (a Black game after 1...c5 shows no White repertoire)', () => {
  // the White tree answers 1.e4 c5; the Black tree here does not have that move
  const other = { key: 'other', name: 'Black', side: 'b', P: [{ id: 'p', name: 'p', moves: 'd4 d5 c4 e6', from: 0 }] };
  assert.equal(repAt([white, other], split('e4 c5')).tree.key, 'white', 'the position is in the White tree');
  assert.equal(repAt([white, other], split('e4 c5'), undefined, 'b'), null);
  assert.equal(repAt([white], split('e4 c5'), undefined, 'b'), null);
});

test('repAt: the second profile sees its own tree where it has one', () => {
  const o = repAt(OR, split('d4 Nf6 c4 g6')), b = repAt(BINI, split('d4 Nf6 c4 g6'));
  assert.equal(o.tree.key, 'gr'); assert.equal(b.tree.key, 'd'); assert.notEqual(o.tree.name, b.tree.name);
  assert.equal(repAt(BINI, SHOT).tree.key, 'dragon');
  // his own order 2...g6 4...Bg7 5...Nc6; the screenshot position (the owner's order) is the same position, so it is his book too
  assert.equal(repAt(BINI, split('e4 c5 Nf3'), undefined, 'b').ourMove, 'g6'); assert.equal(repAt(OR, split('e4 c5 Nf3'), undefined, 'b').ourMove, 'Nc6');
  assert.equal(repAt(BINI, split('e4 c5 Nf3 g6 d4 cxd4 Nxd4'), undefined, 'b').ourMove, 'Bg7');
  assert.equal(repAt(BINI, split('e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nc3'), undefined, 'b').ourMove, 'Nc6');
  assert.equal(repAt(BINI, split('e4 c5 Nf3 g6 d4 cxd4 Qxd4'), undefined, 'b').ourMove, 'Nf6');
  const w = repAt(BINI, split('e4 e5 Nf3 Nc6'));
  assert.equal(w.tree.key, 'white'); assert.equal(w.ourMove, 'Bc4');
});

test('leftAt: finds the first deviation; null when the game stays in book', () => {
  // synthetic: a taught line, then a move that is not in any piece
  const line = split(DRPIECES[2].moves);
  assert.equal(leftAt([dragon], line, 'b'), null, 'a whole piece is book to the end');
  assert.equal(leftAt([dragon], line.slice(0, 5), 'b'), null, 'a game that ends inside the tree is book');
  const mine = leftAt([dragon], [...split('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4'), 'Nf6'], 'b');
  assert.equal(mine.ply, 7); assert.equal(mine.mine, true); assert.equal(mine.book[0], 'g6'); assert.equal(mine.played, 'Nf6');
  const his = leftAt([dragon], split('e4 c5 h4'), 'b');
  assert.equal(his.ply, 2); assert.equal(his.mine, false); assert.ok(his.book.length >= 1);
  assert.equal(leftAt([dragon], split('d4 d5'), 'b').ply, 0, 'his 1.d4 is not in a tree that answers 1.e4');
  // 1.d4 against a White tree that has only 1.e4 leaves the prep at move 1; a Black-only profile says nothing about White's moves
  const e4only = { key: 'w', name: 'W', side: 'w', P: [{ id: 'x', moves: 'e4 c5', from: 0 }] };
  const d4 = leftAt([e4only], split('d4 d5'), 'w');
  assert.deepEqual([d4.ply, d4.mine, d4.book[0], d4.played], [0, true, 'e4', 'd4']);
  assert.equal(leftAt([e4only], split('d4 d5')), null, 'without a colour ply 0 is ignored');
  assert.equal(leftAt([dragon], split('e4 e5'), 'w'), null, 'no White tree: nothing to leave');
  assert.equal(leftAt([dragon], split('e4 e5'), 'b').ply, 1);
  if (!BACKUP) return;
  const games = JSON.parse(readFileSync(BACKUP, 'utf8')).games;
  const rows = games.map(g => leftAt(OR, g.san, g.color));
  const left = rows.filter(Boolean);
  assert.ok(left.length >= 1, 'at least one backup game leaves the tree');
  for (const r of left) { assert.ok(r.ply >= 1 && r.played && r.book.length); assert.notEqual(r.book.includes(r.played), true); }
  // hand-checked games of the backup of 2026-12-15: White's Italian game 0 leaves on move 8 (8.h3, the tree plays Nc3)
  const g0 = games[0], r0 = leftAt(OR, g0.san, g0.color);
  assert.deepEqual([r0.ply, r0.tree.key, r0.played, r0.book[0], r0.mine], [14, 'white', 'h3', 'Nc3', true]);
  // the 4...Nf6 5.d4 exd4 games that stay in the Max Lange tree to the end of the game
  const stay = games.filter((g, k) => rows[k] === null);
  assert.ok(stay.length >= 1 && stay.every(g => g.san.slice(0, 8).join(' ') === 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4'), 'a game that stayed in book is null');
});

test('seenIn counts games through a position', () => {
  const mk = (id, san, result, extra = {}) => ({ id, san: split(san), result, ...extra });
  const games = [
    mk('a', 'e4 e5 Nf3 Nc6 Bb5', 'win'), mk('b', 'e4 e5 Nf3 Nc6 d4 exd4', 'loss'), mk('c', 'Nf3 Nc6 e4 e5', 'agreed'), // a transposition
    mk('d', 'd4 d5', 'win'), mk('e', 'e4 e5 Nf3 Nf6', 'win'),
    mk('f', [...Array(40)].map((_, i) => i % 4 < 2 ? 'Nf3' : 'Ng1').join(' ').replace(/Nf3 Nf3/g, 'Nf3 Nf6'), 'win'), // never legal: no crash
  ];
  const c = new Chess(); for (const s of split('e4 e5 Nf3 Nc6')) c.move(s);
  const r = seenIn(games, c.fen());
  assert.deepEqual({ n: r.n, w: r.w, d: r.d, l: r.l }, { n: 3, w: 1, d: 1, l: 1 }); assert.deepEqual(r.ids, ['a', 'b', 'c']);
  // the counters of the FEN do not matter; only the first 30 plies count
  assert.equal(seenIn(games, c.fen().replace(/ \d+ \d+$/, ' 0 99')).n, 3);
  const late = mk('z', [...split('e4 e5 Nf3 Nc6'), ...[...Array(13)].flatMap(() => ['Ng1', 'Ng8', 'Nf3', 'Nc6'])].join(' ').replace(/(Ng1 Ng8 Nf3 Nc6 ?)+/, m => m), 'win');
  assert.equal(seenIn([late], c.fen()).n, 1);
  assert.equal(seenIn([mk('y', [...Array(30)].map((_, i) => ['Nf3', 'Nc6', 'Ng1', 'Nb8'][i % 4]).concat(split('e4 e5 Nf3 Nc6')).join(' '), 'win')], c.fen()).n, 0);
});
