// The two lessons' "show" step plays an engine line: its title must not say it is what happened in the game, and the move really played
// is said when it is known (never the threat in its place).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T } from '../js/bctext.js';
import { T as TT } from '../js/thrtext.js';

test('the engine line is not titled as the game', () => {
  for (const s of [T.exAfter, TT.exAfter]) assert.doesNotMatch(s, /happened|in the game/i);
});

test('the reply played is said from the game, and the threat is never put in its place', () => {
  assert.equal(T.gameReply('Qxd5'), 'In the game he answered Qxd5.');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /T\.gameReply\(g\.san\[it\.ply \+ 1\]\)/);
  assert.doesNotMatch(app, /gameMissed\([^)]*\|\| F\.threatSan\)/);
});
