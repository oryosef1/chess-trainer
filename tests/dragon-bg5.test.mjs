// 6.Nxc6 bxc6 7.Be3 Nf6 8.Bc4 e6 9.Bg5: ...h6 is right and 9...d5? loses a piece to 10.e5! (his game 190173261512).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
const { DRPIECES, DRORDER, BINI_DRPIECES } = await import('../js/dragon.js');
const P = DRPIECES.find(x => x.id === 'ad-6nxc6-bg5');
test('the 9.Bg5 piece: in the learning order, right group, quiz answer ...h6, from 6.Nxc6', () => {
  assert.ok(P && DRORDER.includes(P.id) && P.requires[0] === 'ad-6nxc6');
  assert.equal(P.group, DRPIECES.find(x => x.id === 'ad-6nxc6').group);
  assert.ok(P.moves.startsWith('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nxc6 bxc6 Be3 Nf6 Bc4 e6 Bg5 h6 '));
  assert.equal(P.quiz.options[P.quiz.answer].san, 'h6');
  assert.ok(P.quiz.options.some(o => o.san === 'd5') && P.quiz.options.some(o => o.san === 'O-O'));
  assert.ok(BINI_DRPIECES.some(x => x.id === P.id), 'Bini reaches it through 5.Nc3 Nc6 too');
});
test('the game note: 9...d5? then 10.e5!, the pattern in words, the game id, all legal', () => {
  assert.equal(P.trap.start.split(' ').slice(-1)[0], 'Bg5');
  assert.deepEqual(P.trap.moves.split(' ').slice(0, 2), ['d5', 'e5']);
  for (const w of ['190173261512', '9...d5?', '10.e5!', '9...h6!', 'check e4-e5 before ...d5']) assert.ok(P.trap.text.includes(w), w);
  const c = new Chess(); for (const m of [...P.trap.start.split(' '), ...P.trap.moves.split(' ')]) assert.ok(c.move(m), m);
});
