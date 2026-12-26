// A wrong move's cost in the quick look: when the whole loss is not certain, the certain part is still said.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { whyNotText } from '../js/explain.js';
import { mask, unmaskHe, hasHebrew } from '../js/i18n.js';
import { HE } from '../js/i18n-he.js';

// an Accelerated Dragon position in which 9.Nf5 gives the knight away (gxf5), with the engine's line recorded
const c = new Chess();
for (const m of 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 f3'.split(' ').slice(0, 16)) c.move(m);
const args = { fen: c.fen(), uci: 'd4f5', me: 'w', line: { t: 'c', v: -498, pv: ['g6f5', 'g2g4', 'f5g4', 'h2h3', 'd7d5'] } };

test('the knight is lost: the quick look says so, as the full one does', () => {
  assert.match(whyNotText(args), /^Nf5\? He answers gxf5 and wins /);
  const quick = whyNotText({ ...args, quick: true });
  assert.equal(quick, 'Nf5? He answers gxf5 and wins material.');
  const { t, keep } = mask(quick), he = HE[t] && unmaskHe(HE[t], keep);
  assert.ok(he && hasHebrew(he) && he.includes('gxf5'), `${t} -> ${he}`);
});
