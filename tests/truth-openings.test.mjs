// The opening trees say what is true (2026-12-17 bug hunt: OP-2 the quiz position of a line page, OP-3 requires, OP-4 one move per position).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { quizPly } = await import('../js/truth.js');
const { PIECES } = await import('../js/caro.js');
const { WPIECES } = await import('../js/white.js');
const { DPIECES } = await import('../js/dtree.js');
const { DRPIECES, BINI_DRPIECES } = await import('../js/dragon.js');
const { GPIECES } = await import('../js/grunfeld.js');
const TREES = [{ name: 'caro', P: PIECES, side: 'b' }, { name: 'dragon', P: DRPIECES, side: 'b' }, { name: 'dragon (second profile, 2...g6)', P: BINI_DRPIECES, side: 'b' }, { name: 'dtree', P: DPIECES, side: 'b' }, { name: 'grunfeld', P: GPIECES, side: 'b' }, { name: 'white', P: WPIECES, side: 'w' }];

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
  const a = at(TREES[1], 'ad-bb3-oo'); assert.equal(a.moves[a.k], a.P.quiz.before); assert.ok(a.k >= a.P.from, `ad-bb3-oo quiz at ${a.k}, line from ${a.P.from}`);
  const b = at(TREES.find(T => T.name === 'white'), 'w-ml-nxe5'); assert.ok(b.k % 2 === 0 && b.k >= b.P.from, `w-ml-nxe5 at ${b.k}`);
});

const key = fen => fen.split(' ').slice(0, 4).join(' ');
// every position of a tree where I move has one move, whatever the move order that reached it (OP-4)
function conflicts(T) {
  // (one case per position and other move, however many lines go on through it)
  const seen = new Map(), told = new Set(), out = [];
  const mine = T.side === 'w' ? 0 : 1;
  for (const P of T.P) {
    const moves = P.moves.split(' '), c = new Chess();
    for (let i = 0; i < moves.length; i++) {
      const k = key(c.fen());
      if (i % 2 === mine) {
        const was = seen.get(k);
        if (!was) seen.set(k, { san: moves[i], id: P.id, ply: i });
        else if (was.san !== moves[i] && !told.has(k + moves[i])) { told.add(k + moves[i]); out.push(`${T.name}: ${was.id} plays ${was.san} but ${P.id} plays ${moves[i]} (ply ${i}) in ${k}`); }
      }
      c.move(moves[i]);
    }
  }
  return out;
}
// Known and not decided yet (not in the OP-4 report: another line recommends another move in a transposition); the test stops new ones from coming in.
const KNOWN = {
  caro: 5, // the Caro-Kann tree is switched off in both legacy profiles: c-main-nf3/m-nf3-e6, panov/panov-bb4, panov/panov-nc6, two-knights/tk-dxe4, exch-nf3/c-nf3-x
  white: 3, // w-bc5-h6/w-bc5-d6-h6, w-tk-4d6/w-tk-d6, w-tk-4d6/w-hung
};
for (const T of TREES) test(`OP-4: ${T.name}: one move of mine per position`, () => assert.equal(conflicts(T).length, KNOWN[T.name] || 0, conflicts(T).join('\n')));

// OP-3: every move of mine before a line's `from` is taught by a line it requires (directly or through the lines they require)
for (const T of TREES) test(`OP-3: ${T.name}: the requires of a line teach every move of mine before its from`, () => {
  const by = new Map(T.P.map(p => [p.id, p])), mine = T.side === 'w' ? 0 : 1, bad = [];
  const closure = p => { const out = new Set(), st = [...(p.requires || [])]; while (st.length) { const id = st.pop(); if (out.has(id)) continue; out.add(id); const q = by.get(id); if (q) st.push(...(q.requires || [])); } return [...out].map(i => by.get(i)).filter(Boolean); };
  for (const p of T.P) {
    const mv = p.moves.split(' '), C = closure(p), miss = [];
    for (let i = 0; i < Math.min(p.from, mv.length); i++) {
      if (i % 2 !== mine) continue;
      const pre = mv.slice(0, i + 1).join(' ');
      if (!C.some(x => x.moves.split(' ').slice(0, i + 1).join(' ') === pre && x.from <= i)) miss.push(i);
    }
    if (miss.length) bad.push(`${p.id} (from ${p.from}): my moves at ply ${miss.join(', ')} are taught by no required line`);
  }
  assert.deepEqual(bad, []);
});

test('OP-4: another line\'s move from the same position is found, so learning does not count it as a slip', async () => {
  const { otherLineWith } = await import('../js/truth.js');
  const P0 = WPIECES.find(p => p.id === 'w-tk-4d6'), fen = (() => { const c = new Chess(); P0.moves.split(' ').slice(0, 14).forEach(m => c.move(m)); return c.fen(); })();
  const other = otherLineWith(WPIECES, P0, fen, 'Bf4', 0);
  assert.equal(other && other.id, 'w-tk-d6');          // 4.d4 exd4 5.O-O d6 6.Nxd4 ... reaches the same position
  assert.equal(otherLineWith(WPIECES, P0, fen, 'Qd2', 0), null);
});
