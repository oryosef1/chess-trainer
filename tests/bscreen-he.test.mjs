// Every sentence of moveSay and solveSay (js/bscreen.js) over the app's own puzzles has Hebrew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
const { hasHebrew } = await import('../js/i18n.js');
const { moveSay, solveSay, bsHtml } = await import('../js/bscreen.js');
const { Chess } = await import('../lib/chess.js');

const rows = JSON.parse(readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8')).filter((_, i) => i % 25 === 0);
test('the sentence of every move, his and yours, and of every solved line has Hebrew', () => {
  const miss = new Set(); let said = 0, two = 0;
  for (const [, fen, moves] of rows) {
    const c = new Chess(fen), ucis = moves.split(' '); let start = '';
    ucis.forEach((u, i) => {
      const before = c.fen(); if (i === 1) start = before;
      for (const mine of [false, true]) { const s = moveSay(before, u, mine); if (!s) continue; said++; if (/attacks your .* on .. and /.test(s)) two++; if (!hasHebrew(s)) miss.add(s); }
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    });
    const s = start && solveSay(start, ucis.slice(1)); if (s && !hasHebrew(s)) miss.add(s);
  }
  assert.ok(said > 300 && two > 10, `said ${said}, two targets ${two}`);
  assert.deepEqual([...miss], []);
});

test('the board screen: the question (#prompt) stands above the instruction (#msg)', () => {
  const h = bsHtml('');
  assert.ok(h.indexOf('id="prompt"') > 0 && h.indexOf('id="prompt"') < h.indexOf('id="msg"'), h);
});
