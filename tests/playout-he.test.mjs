// How a played-out position ends (js/app.js playOut: each finish() message) has its Hebrew: the release v43 Hebrew sweep (e2e/fixb.mjs)
// left "The win is gone (45% winning chances). Undo and find a better plan." in English after an endgame session went wrong.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');

// every wording, as the app writes it (numbers, pieces and both sides of each choice filled in)
const ENDS = [
  'Checkmate. Boss beaten!', 'Checkmate!', 'He checkmated you.', 'Draw! You held it.',
  'Stalemate: a draw, and the win is gone. Before every move, check that his king still has a legal move.', 'The game ended in a draw. The win is gone.',
  'His pawn is gone and the win is safe. Well played!', 'The win is gone (45% winning chances). Undo and try again.',
  '30 moves and his pawn is still there. Restart and look for a faster way.',
  'He gave up his rook for your pawn. King and rook against a bare king is a win, so this counts as solved.',
  'He gave up his pieces for your pawn. King and queen against a bare king is a win, so this counts as solved.',
  'The win is gone (45% winning chances). Undo and find a better plan.',
  '30 moves and no mate yet. Restart and look for a faster plan.', '30 moves and no queen yet. Restart and look for a faster plan.',
  'This is now lost (12% for you). Undo and try again.', 'You held it for 30 moves.',
  'You reached a clearly won position (+6.2). Well played!', 'You reached a clearly won position (+6.2). Boss beaten!',
  'You reached a clearly won position (forced mate). Well played!', 'You reached a clearly won position (forced mate). Boss beaten!',
  'The advantage is gone (45% winning chances).', '40 moves and still not won. Retry, or start over.',
  // what it says on the way: the mate after he gave up his pieces, and the engine's failures
  'Mate him within 30 moves. Wall with the rook, bring your king, check when the kings face each other.',
  'The engine did not answer. Try your move again.', 'The engine did not answer.', 'The engine is not running.',
];

test('every way a played-out position ends, and what it says on the way, has Hebrew, with its placeholders', () => {
  const miss = ENDS.map(s => mask(s).t).filter(t => !HE[t]);
  assert.deepEqual(miss, []);
  for (const s of ENDS) {
    const t = mask(s).t, he = HE[t], a = (t.match(/⟦\d+⟧/g) || []).sort().join(), b = (he.match(/⟦\d+⟧/g) || []).sort().join();
    assert.equal(b, a, t); assert.match(he, /[֐-׿]/, t); assert.ok(!/[A-Za-z]{3}/.test(he), he);
  }
});

test('the list follows js/app.js: each wording is still written there', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const part of ['Checkmate. Boss beaten!', "'Checkmate!'", 'Draw! You held it.', 'check that his king still has a legal move.', 'The game ended in a draw. The win is gone.',
    'His pawn is gone and the win is safe. Well played!', 'winning chances). Undo and try again.', 'moves and his pawn is still there. Restart and look for a faster way.',
    'against a bare king is a win, so this counts as solved.', 'winning chances). Undo and find a better plan.', 'yet. Restart and look for a faster plan.',
    'for you). Undo and try again.', 'moves.`); return true; }', 'You reached a clearly won position (', 'The advantage is gone (', '40 moves and still not won. Retry, or start over.',
    'Mate him within 30 moves. Wall with the rook, bring your king, check when the kings face each other.', 'The engine did not answer. Try your move again.',
    "engFail('The engine is not running.', begin)", "engFail('The engine did not answer.', resume)"])
    assert.ok(app.includes(part), part);
});

test('holding for the move limit is not called a draw: the position is only not lost', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(!app.includes('moves. Draw!'));
});
