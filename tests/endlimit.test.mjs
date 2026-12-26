// The endgame trainer (js/app.js): when the moves run out, no move of his was the mistake, so every such loss is flagged as the limit
// (nothing is taken back, explained or judged "doesn't work").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('every loss by the move limit is flagged as one', () => {
  const lost = app.split('\n').filter(l => /finish\(false, /.test(l) && /CT\.holdLimit|moves and (?:his pawn|no |still not)/.test(l));
  assert.equal(lost.length, 4);
  for (const l of lost) assert.match(l, /finish\(false, (?:CT\.holdLimit|'[^']*'|`[^`]*`), true\)/, l.trim());
});
test('a flagged loss takes nothing back and explains nothing', () => {
  assert.match(app, /if \(!won && !limit && lastPair && \$\('#undo'\)\)/);
  assert.match(app, /if \(!won && !limit && goal && goal\.type === 'hold'\) holdWhy\(\)/);
  assert.ok(!app.includes('drained away'));
});
