// The review's Retry (js/retry.js): his tried move graded by its own value, right within 5 win % of the best (the rule of goodMoves);
// where the value comes from (stored lines, his game move, the search of his move alone, a mate); the retry moments and Next mistake.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gradeTry, sameMove, retryPlies, nextPly, nearestPly, TOL } from '../js/retry.js';
import { winFor, goodMoves } from '../js/core.js';

const L = (v, pv) => ({ t: 'cp', v, pv }); // a line in White's view (centipawns)
// White to move: the best line +50, then +30, then -150
const lines = [L(50, ['e2e4', 'e7e5']), L(30, ['d2d4', 'd7d5']), L(-150, ['f2f3', 'e7e5'])];

test('a stored line: right within 5 % of the best, wrong beyond', () => {
  const a = gradeTry({ uci: 'd2d4', me: 'w', lines });
  assert.equal(a.from, 'stored'); assert.equal(a.right, winFor(lines[0], 'w') - winFor(lines[1], 'w') <= TOL);
  assert.equal(a.right, goodMoves({ l: lines }, 'w').includes('d2d4'), 'the same rule as goodMoves');
  const b = gradeTry({ uci: 'f2f3', me: 'w', lines });
  assert.equal(b.right, false); assert.deepEqual(b.after.pv, ['e7e5'], 'the line after his move starts with the reply');
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines }).right, true, 'the best move');
});

test('a move outside the stored lines needs a search of that move alone; within 5 % it is right (not only the top 3)', () => {
  const a = gradeTry({ uci: 'g1f3', me: 'w', lines });
  assert.equal(a.right, null, 'not known yet: the caller searches g1f3 alone');
  const near = gradeTry({ uci: 'g1f3', me: 'w', lines, focus: L(45, ['g1f3', 'b8c6', 'f1c4']) });
  assert.equal(near.right, true); assert.equal(near.from, 'search'); assert.deepEqual(near.after.pv, ['b8c6', 'f1c4']);
  const far = gradeTry({ uci: 'g1f3', me: 'w', lines, focus: L(-120, ['g1f3', 'e7e5']) });
  assert.equal(far.right, false);
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', lines, focus: L(45, ['b1c3', 'e7e5']) }).right, null, 'a line for another move is not his');
  assert.equal(gradeTry({ uci: 'g1f3', me: 'w', lines, focus: L(90, ['g1f3', 'e7e5']) }).right, true, 'better than the stored best: right');
});

test('his game move again: the line after it from the game, no search', () => {
  const g = gradeTry({ uci: 'f1c4', me: 'w', lines, gameMove: 'f1c4', gameAfter: L(-300, ['d8h4']) });
  assert.equal(g.from, 'game'); assert.equal(g.right, false); assert.deepEqual(g.after.pv, ['d8h4']);
});

test('Black: the win % is his side\'s', () => {
  const bl = [L(-60, ['c7c5']), L(-20, ['e7e6']), L(80, ['g7g5'])]; // Black to move: -60 best for Black
  assert.equal(gradeTry({ uci: 'c7c5', me: 'b', lines: bl }).right, true);
  assert.equal(gradeTry({ uci: 'g7g5', me: 'b', lines: bl }).right, false);
  assert.equal(gradeTry({ uci: 'e7e6', me: 'b', lines: bl }).right, winFor(bl[0], 'b') - winFor(bl[1], 'b') <= 5);
});

test('a mate is right, a stalemate is a draw; promotions; no lines at all', () => {
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines, end: 'mate' }).right, true);
  assert.equal(gradeTry({ uci: 'd1h5', me: 'w', lines: [L(900, ['a1a8'])], end: 'draw' }).right, false, 'a stalemate when winning');
  assert.ok(sameMove('a7a8', 'a7a8q') && sameMove('a7a8q', 'a7a8q') && !sameMove('a7a8n', 'a7a8q') && !sameMove('e2e4', 'e2e3'));
  assert.equal(gradeTry({ uci: 'e2e4', me: 'w', lines: [], focus: L(10, ['e2e4']) }).right, true, 'no stored lines: his own value is the best known');
});

test('the retry moments: his inaccuracies and worse; the next one; the nearest from the move shown', () => {
  const LB = [{ color: 'w', label: 'best' }, { color: 'b', label: 'blunder' }, { color: 'w', label: 'mistake' }, null, { color: 'w', label: 'inaccuracy' }, { color: 'w', label: 'good' }, { color: 'w', label: 'miss' }];
  const ps = retryPlies(LB, 'w');
  assert.deepEqual(ps, [2, 4, 6], 'his own only, inaccuracy or worse');
  assert.equal(nextPly(ps, 2), 4); assert.equal(nextPly(ps, 6), null);
  assert.equal(nearestPly(ps, 1), 2, 'from move 1: the first one ahead'); assert.equal(nearestPly(ps, 5), 4, 'the move shown is ply 4: that one');
  assert.equal(nearestPly(ps, 7), 6); assert.equal(nearestPly(ps, 20), 6, 'past the last: the last'); assert.equal(nearestPly([], 3), null);
});

test('the sentence why has its Hebrew (whyNotText, the forms without "Try again.")', async () => {
  globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
  globalThis.document ||= { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
  const { hasHebrew } = await import('../js/i18n.js');
  const S = ['Close to the best, but Nf3 is better.', 'Be3 is not the best: he answers Bxe3, and your chances fall from 52% to 47%.', 'Be3 is not the best: he answers Bxe3.',
    ...['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'].map(w => `Be3 is an even trade after Bxe3, but it leaves you ${w}.`)];
  for (const t of S) assert.ok(hasHebrew(t), t);
});
