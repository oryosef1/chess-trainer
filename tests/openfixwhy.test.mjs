// Why the wrong move is wrong and the right one better, in the opening fixer's lesson (js/openfixwhy.js), on made-up positions and lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as F from '../js/openfix.js';
import { whyWrong, whyRight, stopsText, keepsText, STANDING } from '../js/openfixwhy.js';

const chessAt = moves => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); return c; };
const ucis = (fen, line) => { const c = new Chess(fen); return line.split(' ').map(san => { const m = c.move(san); return m.from + m.to + (m.promotion || ''); }); };
// the position after `moves` and its check: for each move (SAN) the centipawns for the player and the engine's line after it. The first is best
function at(moves, lines, { color = 'w' } = {}) {
  const fen = chessAt(moves).fen(), rec = { at: 1, d: 18, b: null, w: {}, pv: {} };
  for (const [first, [cp, rest]] of Object.entries(lines)) {
    const [u, ...pv] = ucis(fen, rest ? `${first} ${rest}` : first);
    rec.b ||= u; rec.w[u] = cp; rec.pv[u] = pv.join(' ');
  }
  const [right] = Object.keys(lines);
  const f = { fen, color, ply: chessAt(moves).history().length, right: { uci: ucis(fen, right)[0], san: right } };
  return { f, rec, u: san => ucis(fen, san)[0] };
}
const sans = (fen, list) => { const c = new Chess(fen); return list.map(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san); };

const HUNG = () => at('e4 e5 Nf3 Nc6', { Bc4: [30, 'Bc5 c3 Nf6 d3 d6'], Nxe5: [-250, 'Nxe5 d4 Ng6 Nc3 Nf6 Be3 Bb4'] });

test('a piece given away: the lesson shows the answer and says what it wins', () => {
  const { f, rec, u } = HUNG();
  const w = whyWrong(f, rec, u('Nxe5'));
  assert.equal(sans(f.fen, w.moves)[0], 'Nxe5');
  assert.equal(sans(f.fen, w.moves)[1], 'Nxe5');
  assert.ok(w.moves.length >= 3 && w.moves.length <= 8, 'two to seven moves of the answer');
  assert.ok(w.proved);
  assert.match(w.says.join(' '), /knight|piece/);
});

test('where no reason can be proved the line is shown, and the sentence says how the game stands in plain words', () => {
  const { f, rec, u } = at('e4 e5 Nf3 Nc6', { Bc4: [40, 'Bc5 c3 Nf6 d3 d6'], a3: [-25, 'Nf6 Nc3 Bc5 d3 d6'] });
  const w = whyWrong(f, rec, u('a3'));
  assert.ok(!w.proved);
  assert.equal(w.says.length, 1);
  assert.ok(Object.values(STANDING).includes(w.says[0]), w.says[0]);
  assert.doesNotMatch(w.says[0], /you are (a bit |clearly )?worse|\bhe\b/i);
});

test('no line kept for a move: no lesson about it', () => {
  const { f, rec, u } = HUNG();
  delete rec.pv[u('Nxe5')];
  assert.equal(whyWrong(f, rec, u('Nxe5')), null);
});

test('the better move is said to stop the very answer that punished the other one', () => {
  // 1.e4 e5 2.Bc4 Nc6 3.Qh5: 3...Nf6 walks into mate on f7, 3...g6 shuts the queen out, 3...Qe7 guards the pawn
  const threat = right => at('e4 e5 Bc4 Nc6 Qh5', { [right]: [0, 'Qf3 Nf6'], Nf6: [-9000, 'Qxf7#'] }, { color: 'b' });
  for (const right of ['g6', 'Qe7']) {
    const { f, rec, u } = threat(right);
    assert.equal(whyRight(f, rec, u('Nf6'), 'Some words of the line.'), stopsText(right, 'Qxf7#'));
  }
});

test('with no words of a line, the better move is said to keep what the other one loses', () => {
  const { f, rec, u } = HUNG();
  assert.equal(whyRight(f, rec, u('Nxe5')), keepsText('Bc4', 'knight'));
});

test('the line\'s own words are used when they say something', () => {
  const { f, rec } = at('e4 e5 Nf3 Nc6', { Bc4: [30, 'Bc5 c3'], a3: [-25, 'Nf6 Nc3'] });
  assert.equal(whyRight(f, rec, null, 'Point the bishop at f7, the weak square.'), 'Point the bishop at f7, the weak square.');
  assert.notEqual(whyRight(f, rec, null, 'Develop.'), 'Develop.');
});
