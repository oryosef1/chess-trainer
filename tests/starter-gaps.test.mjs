// Replies a learner meets that the starter sets had no answer to (docs/specs/2026-12-28-more-openings.md, "The common replies"). For each, the set
// has a move in that exact position, found the way a position is looked up (the first four FEN fields), whatever move order the line was written in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
const { SW_PIECES } = await import('../js/starter-white.js');
const { SB_DPIECES } = await import('../js/starter-black.js');
const { SQ_PIECES } = await import('../js/starter-qg.js');
const { SS_PIECES } = await import('../js/starter-sic.js');
const { SK_PIECES } = await import('../js/starter-kid.js');

const split = s => String(s).trim().split(/\s+/).filter(Boolean);
const place = moves => { const c = new Chess(); for (const m of split(moves)) c.move(m); return c.fen().split(' ').slice(0, 4).join(' '); };
// position -> the set's move there (the player's moves of every line)
function book(P, side) {
  const out = new Map();
  for (const p of P) {
    const c = new Chess();
    split(p.moves).forEach((san, i) => { if ((i % 2 === 0) === (side === 'w')) out.set(c.fen().split(' ').slice(0, 4).join(' '), san); c.move(san); });
  }
  return out;
}

// [set, side, [the opponent's way there, the set's move]]
const GAPS = [
  ['1.e4', SW_PIECES, 'w', [['e4 e5 Nf3 Bc5', 'Nxe5'], ['e4 e5 Nf3 f6', 'Bc4'], ['e4 e5 Nf3 Qe7', 'Bc4'], ['e4 e5 Nf3 Qf6', 'Bc4'], ['e4 e5 Nf3 d5', 'exd5'],
    ['e4 e5 Nf3 Bb4', 'c3'], ['e4 g6', 'd4'], ['e4 g6 d4 Bg7', 'Nc3']]],
  ['Queen\'s Gambit', SQ_PIECES, 'w', [['d4 Nc6', 'Nf3']]],
  ['King\'s Indian set-up', SK_PIECES, 'b', [['e3', 'Nf6'], ['Nc3', 'Nf6'], ['g3', 'Nf6'], ['d3', 'Nf6'], ['f4', 'Nf6'],
    ['d4 Nf6 Bf4 g6 Nc3', 'd6'], ['d4 Nf6 Nf3 g6 Nc3', 'd6'], ['d4 Nf6 c4 g6 Nf3', 'Bg7']]],
  ['Sicilian', SS_PIECES, 'b', [['e4 c5 c4', 'Nc6'], ['e4 c5 Qh5 e6 Nf3', 'Nc6'], ['e4 c5 Qh5 e6 Nf3 Nc6 Ng5', 'g6'], ['e4 c5 Qh5 e6 Nf3 Nc6 Bc4', 'Nf6']]],
  ['Black vs 1.d4', SB_DPIECES, 'b', [['e3', 'd5'], ['Nc3', 'd5'], ['d4 d5 Nc3', 'Nf6']]],
];

for (const [name, P, side, gaps] of GAPS) {
  test(`${name}: the set has an answer to each of these replies`, () => {
    const b = book(P, side);
    for (const [moves, answer] of gaps) assert.equal(b.get(place(moves)), answer, moves);
  });
}

// where a new line, or an old one, answers a reply by another order of moves
test('a reply reached by another order is met by the same line', () => {
  const same = [
    ['e3 Nf6 d4 g6', 'd4 Nf6 e3 g6'], // the line against 1.e3 joins the one against 2.e3
    ['Nc3 Nf6 e4 d6 d4 g6', 'd4 Nf6 Nc3 d6 e4 g6'], // 1.Nc3 and 2.e4 joins 2.Nc3
    ['d4 Nf6 Nf3 g6 Nc3 d6 e4', 'd4 Nf6 Nc3 g6 e4 d6 Nf3'],
    ['d4 Nf6 c4 g6 Nf3 Bg7 Nc3', 'd4 Nf6 c4 g6 Nc3 Bg7 Nf3'],
    ['g3 Nf6 Bg2 g6 d4', 'd4 Nf6 g3 g6 Bg2'],
    ['e4 c5 Qh5 e6 Nf3 Nc6 Bc4', 'e4 c5 Qh5 e6 Bc4 Nc6 Nf3'], // 3.Nf3 and 4.Bc4 is the older line against 3.Bc4
  ];
  for (const [a, b] of same) assert.equal(place(a), place(b), `${a} = ${b}`);
});
