// js/see.js against tests/fixtures/see.json (tools/make_see_fixture.py: an independent SEE in python-chess, each row confirmed by Stockfish
// depth 18), and the seeGain wrapper. docs/specs/2026-12-16-safe-captures.md, acceptance tests 1 and 2.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { swapOf, seeGainSwap } from '../js/see.js';
import { seeGain, seeGainPseudo } from '../js/core.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/see.json', import.meta.url), 'utf8')).rows;
const RXC5 = '6k1/pp6/1b6/2B2rpp/3P4/2P5/PP3PPP/R5K1 b';

test('the fixture has the 40 rows of the spec', () => {
  const by = {}; for (const r of fx) by[r.class] = (by[r.class] || 0) + 1;
  assert.equal(fx.length, 40);
  assert.deepEqual(by, { plain: 10, xray: 8, 'pin-abs': 4, 'pin-along': 2, 'pin-rel': 2, stop: 6, king: 4, old: 4 });
  assert.ok(fx.some(r => r.fen.startsWith(RXC5)), 'the Rxc5 item');
});
test('swapOf equals the fixture on all 40 positions: net, seq, flags, bestStart, stopAt, naive', () => {
  for (const r of fx) {
    const s = swapOf(r.fen, r.uci);
    assert.ok(s, r.id + ' ' + r.fen);
    assert.equal(s.net, r.net, `${r.id} net`); assert.equal(s.stopAt, r.stopAt, `${r.id} stopAt`); assert.equal(s.naive, r.naive, `${r.id} naive`);
    assert.deepEqual(s.seq, r.seq, `${r.id} seq`); assert.deepEqual(s.flags, r.flags, `${r.id} flags`); assert.deepEqual(s.bestStart, r.bestStart, `${r.id} bestStart`);
  }
});
test('the old lesson\'s Rxc5 item: Rxc5 is -1, Bxc5 first is +1', () => {
  const f = RXC5 + ' - - 0 24', s = swapOf(f, 'f5c5');
  assert.equal(s.net, -1); assert.deepEqual(s.bestStart, { uci: 'b6c5', net: 1 });
  assert.equal(swapOf(f, 'b6c5').net, 1);
});
test('seeGain wrapper: at least 0, equals the best start, same in either turn, falls back when it cannot play it', () => {
  for (const r of fx) {
    const c = new Chess(r.fen), to = r.uci.slice(2, 4), target = c.get(to);
    const g = seeGain(r.fen, to);
    assert.ok(g >= 0, r.id);
    assert.equal(g, Math.max(0, r.bestStart.net), r.id + ' = best start');
    assert.equal(seeGainSwap(r.fen, to), g);
    // the same square asked with the target's owner to move gives the same answer
    const flip = r.fen.split(' '); flip[1] = flip[1] === 'w' ? 'b' : 'w'; flip[3] = '-';
    let other = null; try { const cc = new Chess(flip.join(' ')); if (!cc.inCheck()) other = flip.join(' '); } catch (e) { other = null; }
    if (other) assert.equal(seeGain(other, to), g, r.id + ' other turn');
    void target;
  }
  assert.equal(seeGain('4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'e4'), 0, 'an empty square');
  // the owner of the target is in check: no pass, the old count is the answer
  const inCheck = 'k7/8/8/8/4R3/8/4r3/4K3 w - - 0 1';
  assert.equal(seeGainSwap(inCheck, 'e4'), null);
  assert.equal(seeGain(inCheck, 'e4'), seeGainPseudo(inCheck, 'e4'));
});
test('a promotion, en passant, a first capture with check and a non-capture are skipped; an illegal pinned capture gives nothing', () => {
  assert.equal(swapOf('r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1', 'b7a8q'), null, 'promotion');
  assert.equal(swapOf('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', 'e5d6'), null, 'en passant');
  assert.equal(swapOf('4k3/8/8/8/8/8/1q6/R3K3 w - - 0 1', 'a1a8'), null, 'not a capture');
  assert.equal(swapOf('3rk3/8/8/8/8/8/8/3RK3 w - - 0 1', 'd1d8'), null, 'a capture that gives check');
  assert.equal(swapOf('3rk3/8/4p3/8/3N4/8/8/3K4 w - - 0 1', 'd4e6'), null, 'the knight is pinned to the king and cannot take');
});
