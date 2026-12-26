// King and pawn against king, when the lesson "Holding the draw" may stop (js/kpk.js), and which endgame lesson a day of the plan gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { kpk, drawTests, drawHeld } from '../js/kpk.js';
import { ENDGAMES, egAllowed, egRunAfter } from '../js/endgames.js';

const game = (start, sans) => { const c = new Chess(start), fens = [c.fen()]; for (const s of sans.split(' ')) { c.move(s); fens.push(c.fen()); } return fens; };
const drawing = fen => { const c = new Chess(fen); return c.moves({ verbose: true }).filter(m => { c.move(m); const r = kpk(c.fen()); c.undo(); return r !== 'win'; }).map(m => m.san); };

test('king and pawn against king: the known results, from either side and on either wing', () => {
  assert.equal(kpk('4k3/8/4K3/4P3/8/8/8/8 w - - 0 1'), 'win', 'the king in front of its pawn on the sixth rank wins');
  assert.equal(kpk('4k3/8/4K3/4P3/8/8/8/8 b - - 0 1'), 'win');
  assert.equal(kpk('8/8/4k3/8/8/4K3/4P3/8 w - - 0 1'), 'win', 'White to move takes the opposition');
  assert.equal(kpk('8/8/4k3/8/8/4K3/4P3/8 b - - 0 1'), 'draw');
  assert.equal(kpk('k7/8/K7/P7/8/8/8/8 w - - 0 1'), 'draw', 'the rook pawn with the king in the corner');
  // the same position with the colours turned round, and mirrored to the other wing
  assert.equal(kpk('8/4p3/4k3/8/8/4K3/8/8 b - - 0 1'), 'win');
  assert.equal(kpk('8/8/3k4/8/8/3K4/3P4/8 w - - 0 1'), 'win');
  assert.equal(kpk('4k3/8/8/8/8/8/8/4K3 w - - 0 1'), null);
  assert.equal(kpk('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1'), null);
});

test('Holding the draw: in each of its positions one move draws, and the lesson can end before its twelfth move', () => {
  const L = ENDGAMES.find(e => e.id === 'hold');
  assert.deepEqual(L.positions.map(p => drawing(p.fen)), [['Ke7'], ['Kd6'], ['Ke8']]);
  for (const p of L.positions) {
    assert.equal(p.goal.tests, 4);
    assert.ok(!p.task.includes('12'), `the task does not promise 12 moves: ${p.task}`);
  }
});

test('the draw is shown after four moves a wrong one would have lost, not before', () => {
  const start = ENDGAMES.find(e => e.id === 'hold').positions[0].fen, sans = 'Ke7 Kf5 Kf7 e6+ Ke7 Ke5 Ke8';
  const fens = game(start, sans);
  assert.equal(drawTests(fens, 'b'), 4);
  assert.equal(drawHeld(fens, 'b', 4), 'tests');
  assert.equal(drawHeld(fens.slice(0, -2), 'b', 4), null, 'three are not enough');
  // a move that loses is not a passed test, and a lost position is never "held"
  const lost = game(start, 'Kf8');
  assert.equal(drawTests(lost, 'b'), 0);
  assert.equal(drawHeld(lost, 'b', 0), null);
});

test('the same position three times ends it, when he has nothing new to try', () => {
  const start = ENDGAMES.find(e => e.id === 'hold').positions[2].fen, fens = game(start, 'Ke8 Ke5 Ke7 Kd5 Ke8 Ke5 Ke7 Kd5 Ke8 Ke5');
  assert.ok(drawTests(fens, 'b') < 4);
  assert.equal(drawHeld(fens, 'b', 4), 'repeat');
});

test('one day of the plan: never a third lesson of one kind in a row', () => {
  const by = id => ENDGAMES.find(e => e.id === id), pick = (run, done) => ENDGAMES.find(L => !done.includes(L.id) && egAllowed(L, run));
  let run; const done = ['qmate', 'rmate'], given = [];
  for (let i = 0; i < 4; i++) { const L = pick(run, done); given.push(L.track); done.push(L.id); run = egRunAfter(run, L); }
  assert.deepEqual(given, ['King and pawn', 'King and pawn', 'Rook endings', 'King and pawn'], 'another kind comes between, and the run starts again');
  run = egRunAfter(egRunAfter(undefined, by('keysq')), by('opposition'));
  assert.equal(egAllowed(by('hold'), run), false);
  assert.equal(egAllowed(by('lucena'), run), true);
  assert.equal(egAllowed(by('hold'), undefined), true, 'another day');
});
