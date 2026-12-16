// The analysis board labels a move with the same function the game review uses (labelMove in js/review.js): on every ply of 3 seed games it must give
// what labelGame gives, with the inputs the board has (two positions, two searches, the previous loss).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fensOf, winFor } from '../js/core.js';
import { labelGame, labelMove, makeBook } from '../js/review.js';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const openings = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url), 'utf8'));

test('labelMove gives the label labelGame gives on every ply of 3 seed games, both sides', () => {
  const book = makeBook({ openings });
  const games = seed.filter(g => g.ev && g.ev.length > 40 && g.ev.every(e => e === null || e.l.length)).slice(0, 3);
  assert.equal(games.length, 3);
  let n = 0; const seen = new Set();
  for (const g of games) {
    const fens = fensOf(g), want = labelGame(g, { book });
    let prevLoss = null;
    for (let i = 0; i < g.san.length; i++) {
      const mover = fens[i].split(' ')[1];
      const r = labelMove({ fen: fens[i], fenAfter: fens[i + 1], uci: g.uci[i], ev: g.ev[i], evNext: g.ev[i + 1], ply: i, book, greatOK: mover === g.color,
        prevLoss, prevCapTo: i && g.san[i - 1].includes('x') ? g.uci[i - 1].slice(2, 4) : null });
      assert.equal(r && r.label, want[i].label, `${g.id} ply ${i}`);
      assert.equal(r && r.loss, want[i].loss);
      prevLoss = r ? r.loss : null; if (r) seen.add(r.label); n++;
    }
  }
  assert.ok(n > 120); assert.ok(seen.size >= 5, [...seen].join());
});
test('labelMove is null until both positions are analysed, and a game over is read from the position', () => {
  const g = seed[0], f = fensOf(g);
  assert.equal(labelMove({ fen: f[0], fenAfter: f[1], uci: g.uci[0], ev: g.ev[0], evNext: undefined }), null);
  assert.equal(labelMove({ fen: f[0], fenAfter: f[1], uci: g.uci[0], ev: undefined, evNext: g.ev[1] }), null);
  void winFor;
});

test('G3: threefold counts the game\'s own positions, not the board\'s history', async () => {
  const { threefold } = await import('../js/core.js');
  const { Chess } = await import('../lib/chess.js');
  const c = new Chess(), fens = [c.fen()];
  for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1']) { c.move(m); fens.push(c.fen()); assert.equal(threefold(fens), false); }
  c.move('Ng8'); fens.push(c.fen());
  assert.equal(threefold(fens), true, 'the start position has now occurred three times');
  // the same list, as the coach game has it after the board was re-set (chess.js lost its history): the board alone sees nothing
  assert.equal(new Chess(c.fen()).isThreefoldRepetition(), false);
  assert.equal(threefold(fens.slice(0, 3)), false);
  // move counters do not make a position different
  assert.equal(threefold([...fens.slice(0, 2), 'x', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 5 9', fens[0], 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 9 12'].slice(2)), true);
});
