// The Smith-Morra section of the Accelerated Dragon (1.e4 c5 2.d4 cxd4 3.c3): one group, accepted with 3...dxc3, and the game note of his game of 20 December 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
const { DRPIECES, DRORDER } = await import('../js/dragon.js');
const morra = DRPIECES.filter(P => P.id.startsWith('ad-morra'));
const GROUP = 'Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3';

test('Smith-Morra: seven pieces in one group, all in the learning order, all through 3.c3 dxc3', () => {
  assert.equal(morra.length, 7);
  for (const P of morra) {
    assert.equal(P.group, GROUP, P.id);
    assert.ok(DRORDER.includes(P.id), `${P.id} is in DRORDER`);
    assert.ok(P.moves.startsWith('e4 c5 d4 cxd4 c3 dxc3 '), `${P.id}: ${P.moves}`);
  }
  assert.deepEqual(DRPIECES.filter(P => P.group === GROUP).map(P => P.id).sort(), morra.map(P => P.id).sort());
});
test('Smith-Morra: the game note names his mistake and the better move, and its board is his game', () => {
  const P = DRPIECES.find(x => x.id === 'ad-morra');
  assert.equal(P.trap.start, 'e4 c5 d4 cxd4 c3 e5 Nf3 Nc6 Bc4 Be7 O-O Nf6 Re1', 'his game up to 7.Re1');
  assert.ok(P.trap.moves.startsWith('h6 '), '7...h6');
  assert.ok(P.trap.text.includes('7...h6?') && P.trap.text.includes('7...dxc3!') && P.trap.text.includes('3...dxc3'));
  const c = new Chess(); for (const m of [...P.trap.start.split(' '), ...P.trap.moves.split(' ')]) assert.ok(c.move(m), m);
  // the better move is legal in the game position
  const d = new Chess(); for (const m of P.trap.start.split(' ')) d.move(m); assert.ok(d.move('dxc3'));
});
