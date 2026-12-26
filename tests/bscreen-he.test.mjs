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

test('a solved line that wins material does not stop at "gives check"', () => {
  const after = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); return c.fen(); };
  // 1.dxe5 Bb4+ 2.c3 Qxb2: the line stops with the rook still to be dealt with, so the win is said without a name
  const fen = after('r1b2qk1/pp1n1ppp/2p2n2/3pp3/3P4/4PQ2/PPP2PPP/R3KBNR w KQ - 0 13', 'd4e5');
  const s = solveSay(fen, ['f8b4', 'c2c3', 'b4b2'], 'p');
  assert.equal(s, 'Qb4+ gives check and wins material.');
  assert.ok(hasHebrew(s));
  // a check that wins nothing stays a check, and so does one that only takes back what the move before took
  assert.equal(solveSay('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', ['d1d8']), 'Rd8# is checkmate.');
  assert.equal(solveSay('6k1/8/8/8/8/8/8/3R2K1 w - - 0 1', ['d1d8']), 'Rd8+ gives check.');
  assert.doesNotMatch(solveSay(fen, ['f8b4', 'c2c3', 'b4b2'], 'q'), /wins|won/);
});
