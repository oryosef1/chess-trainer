// Why the wrong move is wrong and the right one better, in the opening fixer's lesson (js/openfixwhy.js), on made-up positions and lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as F from '../js/openfix.js';
import { whyWrong, whyRight, rightLine, SAY, RIGHT, STANDING, RULES, STOPS } from '../js/openfixwhy.js';
import * as UI from '../js/fixui.js';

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

// no sentence of a stop names a move or a square
const NOTATION = /\b(?:O-O|[KQRBN]?[a-h]?x?[a-h][1-8])\b/;
const clean = w => {
  assert.ok(w.stops.length >= 2 && w.stops.length <= STOPS, `2 to ${STOPS} stops, got ${w.stops.length}`);
  assert.equal(w.stops[0].at, 0);
  assert.equal(w.stops[w.stops.length - 1].at, w.moves.length, 'the last stop is the end');
  for (const [i, t] of w.stops.entries()) {
    if (!i) continue;
    assert.ok(t.at > w.stops[i - 1].at, 'in order');
    assert.ok(t.say, 'a stop has something to say');
    assert.doesNotMatch(t.say, NOTATION); assert.doesNotMatch(t.say, /\bhe\b|\bhis\b/i);
    assert.equal(t.say.match(/[.!?](\s|$)/g).length, 1, `one sentence: ${t.say}`);
  }
};
const says = w => w.stops.slice(1).map(t => t.say);
const end = w => w.stops[w.stops.length - 1].say;

test('a piece given away: the reason, then what is lost, with the rule of that mistake', () => {
  const { f, rec, u } = HUNG();
  const w = whyWrong(f, rec, u('Nxe5'));
  assert.equal(sans(f.fen, w.moves)[1], 'Nxe5');
  clean(w);
  assert.equal(w.stops[1].say, SAY.hung('knight'));
  assert.deepEqual(w.stops[1].marks, ['e5']);
  assert.match(end(w), /knight/);
  assert.ok(w.proved);
  assert.ok(!w.missed);
  assert.equal(w.rule, RULES.hung);
});

test('a guard that left: the sentence names the two pieces and marks the square', () => {
  // the knight on c3 holds the pawn on e4; after it leaves, the knight on f6 takes it
  const { f, rec, u } = at('e4 e5 Nf3 Nc6 Nc3 Nf6', { Bb5: [30, 'Bb4 O-O O-O d3 d6'], Nd5: [-80, 'Nxe4 d3 Nf6 Nxf6+ Qxf6'] });
  const w = whyWrong(f, rec, u('Nd5'));
  clean(w);
  assert.equal(w.stops[1].say, SAY.guard('knight', 'pawn'));
  assert.deepEqual(w.stops[1].marks, ['e4']);
  assert.equal(w.rule, RULES.guard);
});

test('moves the eye can see are not stops: the board only plays them', () => {
  const { f, rec, u } = at('e4 e5 Nf3 Nc6', { Bc4: [40, 'Bc5 c3 Nf6 d3 d6'], a3: [-60, 'Bc5 d3 d6 c3 Nf6'] });
  const w = whyWrong(f, rec, u('a3'));
  clean(w);
  assert.equal(w.stops.length, 2, says(w).join(' | '));
  assert.ok(Object.values(STANDING).includes(end(w)), end(w));
  assert.equal(w.rule, '');
  assert.ok(!w.proved);
});

test('material is no reason when it is not most of what the move gives up', () => {
  // a pawn goes (about 9 points), the move gives up far more: how the game stands is said, and no rule
  const { f, rec, u } = at('e4 e5 Nf3 Nc6 Nc3 Nf6', { Bb5: [30, 'Bb4 O-O O-O d3 d6'], Nd5: [-600, 'Nxe4 d3 Nf6 Nxf6+ Qxf6'] });
  const w = whyWrong(f, rec, u('Nd5'));
  clean(w);
  assert.ok(Object.values(STANDING).includes(end(w)), end(w));
  assert.equal(w.rule, '');
});

test('a move that loses nothing is not played: there was only something better', () => {
  // 1.e4 e5 2.Nf3 d6 3.Bc4 h6: the quiet 4.a3 keeps White well placed, 4.d4 was stronger
  const { f, rec, u } = at('e4 e5 Nf3 d6 Bc4 h6', { d4: [160, 'Nf6 dxe5 Nxe4'], a3: [40, 'Nf6 d3 Be7'] });
  const w = whyWrong(f, rec, u('a3'));
  assert.ok(w.missed);
  assert.deepEqual(w.stops, []);
  assert.equal(UI.missedText(false), 'You played this. There was something better.');
});

test('the line of the right move stops at what it threatens and at what it wins', () => {
  // 1.e4 e5 2.Nf3 f6?: 3.Nxe5 wins a pawn
  const { f, rec } = at('e4 e5 Nf3 f6', { Nxe5: [200, 'Qe7 Nf3 d5 d3 dxe4 dxe4 Qxe4+ Be2'], a3: [10, 'Nc6 d3'] });
  const l = rightLine(f, rec);
  assert.equal(l.stops[0].at, 0);
  assert.equal(l.stops[l.stops.length - 1].at, l.moves.length);
  for (const t of l.stops.slice(1)) { assert.ok(t.say); assert.doesNotMatch(t.say, NOTATION); }
});

test('a right move that hits a piece and threatens mate says both', () => {
  // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5 ... a made-up shape: Qb3 looks at f7 with the bishop and at b7
  const { f, rec } = at('e4 e5 Bc4 Nc6', { Qf3: [40, 'Nf6 d3 d6'], a3: [0, 'Nf6'] });
  const l = rightLine(f, rec);
  assert.equal(l.stops[1].say, RIGHT.threatens);
  assert.deepEqual(l.stops[1].marks, ['f7']);
  assert.ok(!l.wins);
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
    assert.equal(end(w), SAY.mate);
    assert.equal(w.rule, RULES.mate);
  }
});

test('the better move is said to keep what the other one loses', () => {
  const { f, rec, u } = HUNG();
  assert.equal(whyRight(f, rec, u('Nxe5')).say, RIGHT.keeps('knight'));
});

test('a move that only brings a piece out says nothing more than right', () => {
  const { f, rec } = at('e4 e5 Nf3 Nc6', { Nc3: [30, 'Nf6 d3'], a3: [-25, 'Nf6 d3'] });
  assert.equal(whyRight(f, rec, null).say, '');
});

test('the line\'s own words are used when their first sentence says something and names no move', () => {
  const { f, rec } = at('e4 e5 Nf3 Nc6', { Nc3: [30, 'Bc5 d3'], a3: [-25, 'Nf6 d3'] });
  assert.equal(whyRight(f, rec, null, 'Bring the knight to the middle first. Then castle.').say, 'Bring the knight to the middle first.');
  for (const words of ['Develop.', 'Point the bishop at f7, the weak square.']) assert.equal(whyRight(f, rec, null, words).say, '', words);
});

test('one move made once is counted as once', () => {
  assert.equal(UI.usualText({ n: 8, usual: { n: 1 } }), 'You played this here once.');
  assert.equal(UI.usualText({ n: 5, usual: { n: 4 } }), 'You play this here: 4 of 5 games.');
  assert.equal(UI.usualText({ n: 1, usual: { n: 1 } }), 'You played this the one time you were here.');
});
