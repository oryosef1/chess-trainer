// One verdict for a move (js/openfair.js): a move a line's own question calls fine is in its quiz.fine, at the board and in the question alike.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { namedFine, alsoGood } from '../js/openfair.js';
import { askMarks } from '../js/truth.js';

const MODS = ['caro', 'dragon', 'dtree', 'evans', 'najdorf', 'rep_bini', 'grunfeld', 'vienna', 'white', 'starter-black', 'starter-white', 'starter-qg', 'starter-sic', 'starter-kid'];
const pieces = [];
for (const m of MODS) {
  const M = await import(`../js/${m}.js`);
  for (const v of Object.values(M)) for (const L of Array.isArray(v) ? [v] : v && typeof v === 'object' ? Object.values(v) : [])
    if (Array.isArray(L)) pieces.push(...L.filter(p => p && p.moves && p.quiz));
}
const at = P => { const c = new Chess(); for (const m of P.moves.split(' ')) { if (m === P.quiz.before) return c; c.move(m); } return null; };
const SAYS_FINE = /\balso (fine|good|playable)\b|\b(fine|good) too\b|\ba good move too\b/i;
const OPENS_FINE = /^(also (good|fine|playable)|good too|a good move too)\b/i;

test('a question that calls another move fine names it in quiz.fine', () => {
  const bad = [];
  for (const P of pieces) {
    const Q = P.quiz, fine = Q.fine || [];
    Q.options.forEach((o, i) => {
      if (typeof o !== 'object') return;
      if (i === Q.answer && SAYS_FINE.test(o.why || '') && !fine.length) bad.push(`${P.id}: ${o.why}`);
      if (i !== Q.answer && OPENS_FINE.test(o.why || '') && !fine.includes(o.san)) bad.push(`${P.id} ${o.san}: ${o.why}`);
    });
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('every move named fine can be played where the question is asked, and is not its answer', () => {
  for (const P of pieces.filter(p => p.quiz.fine)) {
    const c = at(P); assert.ok(c, P.id);
    for (const san of P.quiz.fine) {
      assert.notEqual(san, P.quiz.before, P.id);
      assert.doesNotThrow(() => new Chess(c.fen()).move(san), `${P.id}: ${san}`);
      assert.equal(namedFine(pieces, c.fen(), san), true, `${P.id}: ${san}`);
    }
  }
});

const line = id => pieces.find(p => p.id === id);
const ask = (id, san) => { const P = line(id), moves = P.moves.split(' '); return alsoGood({ lines: [], pieces, side: 'w', moves, ply: moves.indexOf(P.quiz.before), san }); };

test('fine without an engine: Grunfeld 7...O-O, Najdorf f3, 3...g6; a bad move is not', async () => {
  assert.equal(await ask('gd-gr-bc4', 'O-O'), true);
  assert.equal(await ask('nj-acc', 'f3'), true);
  assert.equal(await ask('ad-3bc4', 'g6'), true);
  assert.equal(await ask('gd-gr-bc4', 'b5'), null); // not named fine, and no engine here to tell
});

test('the same position in a longer line of the tree, asked at the board', async () => {
  const P = line('gd-gr-bc4'), moves = P.moves.split(' ').slice(0, 14);
  assert.equal(await alsoGood({ lines: [], pieces, side: 'b', moves, ply: 13, san: 'O-O' }), true);
  assert.equal(namedFine(pieces, new Chess().fen(), 'O-O'), false);
});

test('before an answer the board marks only squares the question names', () => {
  assert.deepEqual(askMarks({ q: 'Where does the bishop go?', mark: ['d5', 'f7'] }), []);
  assert.deepEqual(askMarks({ q: 'What guards d5 now?', mark: ['d5', 'f7'] }), ['d5']);
  let givingAway = 0;
  for (const P of pieces) {
    const shown = askMarks(P.quiz);
    for (const sq of shown) assert.ok(P.quiz.q.includes(sq), `${P.id}: ${sq} is not in the question`);
    if ((P.quiz.mark || []).length > shown.length) givingAway++;
  }
  assert.ok(givingAway > 0);
});
