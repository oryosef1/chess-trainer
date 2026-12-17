// The opening trees say what is true (2026-12-17 bug hunt: OP-2 the quiz position of a line page, OP-3 requires, OP-4 one move per position).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { quizPly } = await import('../js/truth.js');
const { PIECES } = await import('../js/caro.js');
const { WPIECES } = await import('../js/white.js');
const { DPIECES } = await import('../js/dtree.js');
const { DRPIECES } = await import('../js/dragon.js');
const { GPIECES } = await import('../js/grunfeld.js');
const TREES = [{ name: 'caro', P: PIECES, side: 'b' }, { name: 'dragon', P: DRPIECES, side: 'b' }, { name: 'dtree', P: DPIECES, side: 'b' }, { name: 'grunfeld', P: GPIECES, side: 'b' }, { name: 'white', P: WPIECES, side: 'w' }];

test('OP-2: the quiz of every line is asked before my own answer, from the line\'s own first new move, with every option playable there', () => {
  let n = 0;
  for (const T of TREES) for (const P of T.P) {
    if (!P.quiz) continue;
    const moves = P.moves.split(' '), mine = T.side === 'w' ? 0 : 1, k = quizPly(moves, P.from, mine, P.quiz), w = `${T.name}/${P.id}`;
    assert.ok(k >= 0, `${w}: no place for the quiz`);
    assert.ok(k >= P.from && k % 2 === mine && moves[k] === P.quiz.before, `${w}: quiz at ${k}`);
    const wrong = P.quiz.options.filter((o, i) => i !== P.quiz.answer && typeof o === 'object');
    for (const o of P.quiz.options) { const c = new Chess(); for (let j = 0; j < k; j++) c.move(moves[j]); assert.ok(c.move(typeof o === 'object' ? o.san : o), `${w}: option ${o.san || o} is not legal at ply ${k}`); }
    void wrong; n++;
  }
  assert.ok(n > 100, 'lines with a quiz: ' + n);
});
test('OP-2: the cases of the report', () => {
  const find = (T, id) => T.P.find(p => p.id === id);
  const at = (T, id) => { const P = find(T, id), moves = P.moves.split(' '); return { P, moves, k: quizPly(moves, P.from, T.side === 'w' ? 0 : 1, P.quiz) }; };
  // locked line: the old search began at 0 (the teaching start) and took Black's earlier ...cxd4
  const a = at(TREES[1], 'ad-bc4-f3'); assert.equal(a.moves[a.k], a.P.quiz.before); assert.ok(a.k >= a.P.from, `ad-bc4-f3 quiz at ${a.k}, line from ${a.P.from}`);
  const b = at(TREES[4], 'w-ml-nxe5'); assert.ok(b.k % 2 === 0 && b.k >= b.P.from, `w-ml-nxe5 at ${b.k}`);
});
