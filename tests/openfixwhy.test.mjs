// Why the wrong move is wrong and the right one better, in the opening fixer's lesson (js/openfixwhy.js), on made-up positions and lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as F from '../js/openfix.js';
import { whyWrong, whyRight, SAY, RIGHT, STANDING, RULES } from '../js/openfixwhy.js';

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

// no sentence of a step names a move or a square
const NOTATION = /\b(?:O-O|[KQRBN]?[a-h]?x?[a-h][1-8])\b/;
const clean = w => { for (const t of w.steps) { assert.ok(t.say, 'a sentence a step'); assert.doesNotMatch(t.say, NOTATION); assert.doesNotMatch(t.say, /\bhe\b|\bhis\b/i); assert.equal(t.say.match(/[.!?](\s|$)/g).length, 1, `one sentence: ${t.say}`); } };

test('a piece given away: a sentence a step, the last one says what is lost, with the rule of that mistake', () => {
  const { f, rec, u } = HUNG();
  const w = whyWrong(f, rec, u('Nxe5'));
  assert.equal(sans(f.fen, w.moves)[1], 'Nxe5');
  assert.ok(w.moves.length >= 3 && w.moves.length <= 8, 'two to seven moves of the answer');
  assert.equal(w.steps.length, w.moves.length);
  clean(w);
  assert.equal(w.steps[0].say, SAY.hung('knight'));
  assert.deepEqual(w.steps[0].marks, ['e5']);
  assert.equal(w.steps[1].say, SAY.back(false));
  assert.match(w.steps[w.steps.length - 1].say, /knight|pawn/);
  assert.ok(w.proved);
  assert.equal(w.rule, RULES.hung);
});

test('a guard that left: the sentence names the two pieces and marks the square', () => {
  // the knight on c3 holds the pawn on e4; after it leaves, the knight on f6 takes it
  const { f, rec, u } = at('e4 e5 Nf3 Nc6 Nc3 Nf6', { Bb5: [30, 'Bb4 O-O O-O d3 d6'], Nd5: [-120, 'Nxe4 d3 Nf6 Nxf6+ Qxf6'] });
  const w = whyWrong(f, rec, u('Nd5'));
  clean(w);
  assert.equal(w.steps[0].say, SAY.guard('knight', 'pawn'));
  assert.deepEqual(w.steps[0].marks, ['e4']);
  assert.equal(w.rule, RULES.guard);
});

test('material is claimed only when every reply was tried: a line where I could have got it back says how the game stands instead', () => {
  // the shown line loses the e5 pawn only because of a weak second move of mine inside it; with a4 the pawn is not surely lost
  const { f, rec, u } = at('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6', { Nc3: [30, 'Bb4 Nxc6 bxc6'], a3: [-25, 'Nxe4 Be2 d5 O-O Be7'] });
  const w = whyWrong(f, rec, u('a3'));
  clean(w);
  assert.match(w.steps[w.steps.length - 1].say, /pawn/);
  const loose = at('e4 e5 Nf3 Nc6', { Bc4: [40, 'Bc5 c3 Nf6 d3 d6'], a3: [-25, 'Nf6 d3 Nxe4 dxe4'] }); // (3...Nxe4 here is no win: 4.dxe4)
  const v = whyWrong(loose.f, loose.rec, loose.u('a3'));
  assert.ok(!v.steps.some(t => /You are .* down|You have lost/.test(t.say)), v.steps.map(t => t.say).join(' '));
});

test('where no reason can be proved the moves are said for what they are, and the last step how the game stands', () => {
  const { f, rec, u } = at('e4 e5 Nf3 Nc6', { Bc4: [40, 'Bc5 c3 Nf6 d3 d6'], a3: [-25, 'Nf6 Nc3 Bc5 d3 d6'] });
  const w = whyWrong(f, rec, u('a3'));
  assert.ok(!w.proved);
  assert.equal(w.rule, '');
  clean(w);
  assert.equal(w.steps[0].say, SAY.pushes(true));
  assert.equal(w.steps[1].say, SAY.attacked('pawn'));
  assert.ok(Object.values(STANDING).includes(w.steps[w.steps.length - 1].say));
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
    assert.equal(whyRight(f, rec, u('Nf6'), 'Some words of the line.').say, RIGHT.stops);
    const w = whyWrong(f, rec, u('Nf6'));
    assert.equal(w.steps[w.steps.length - 1].say, SAY.mate);
    assert.equal(w.rule, RULES.mate);
  }
});

test('the better move is said to keep what the other one loses', () => {
  const { f, rec, u } = HUNG();
  assert.equal(whyRight(f, rec, u('Nxe5')).say, RIGHT.keeps('knight'));
});

test('the line\'s own words are used when their first sentence says something and names no move', () => {
  const { f, rec } = at('e4 e5 Nf3 Nc6', { Bc4: [30, 'Bc5 c3'], a3: [-25, 'Nf6 Nc3'] });
  assert.equal(whyRight(f, rec, null, 'Point the bishop at the weak pawn. Then castle.').say, 'Point the bishop at the weak pawn.');
  for (const words of ['Develop.', 'Point the bishop at f7, the weak square.']) assert.equal(whyRight(f, rec, null, words).say, RIGHT.out('bishop'), words);
});
