// "Count the swap": the count looks at one square, the question is about the whole board. Every row of the two static files is held to
// tools/swap_check.mjs on its stored Stockfish result (tools/swap_engine.json): a rebuilt file with an unchecked or failing row fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swapFault, lineMaterial, recaptures, onlyDelays, loadStore, key } from '../tools/swap_check.mjs';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));

test('every row of swaps.json and easy-swap.json has a stored engine result and passes it', () => {
  const store = loadStore(), bad = [];
  for (const f of ['swaps', 'easy-swap']) for (const r of read(`../data/${f}.json`).items) {
    const why = swapFault(r.fen, r.uci, r.net, store[key(r.fen, r.uci)]);
    if (why) bad.push(`${f} ${r.n}: ${why}`);
  }
  assert.deepEqual(bad, []);
});

// a rook takes a knight on d5 that a pawn guards: the count says the rook is lost for a knight
const FEN = '4k3/8/2p5/3n4/8/8/8/3RK3 w - - 0 1', UCI = 'd1d5';
const facts = (pv, { t = 'c', v = -200, best = ['d1d2', 'c', 100], next = ['e1e2', 'c', 90], r = [['c', 200, ['c6d5'], 200]] } = {}) => ({ b: [best, next], a: [t, v, pv], r });
test('the checks: material of the line, mates, and what "loses" and "wins" may claim', () => {
  assert.equal(lineMaterial(FEN, UCI, ['c6d5', 'e1e2']), -2);
  assert.equal(swapFault(FEN, UCI, -2, facts(['c6d5', 'e1e2'])), null);
  assert.match(swapFault(FEN, UCI, -2, facts(['e8e7', 'e1e2'])), /material/); // his best reply leaves the square and the count is not what happens
  assert.match(swapFault(FEN, UCI, -2, facts(['c6d5'], { t: 'm', v: 3 })), /mate/);
  assert.match(swapFault(FEN, UCI, -2, facts(['c6d5'], { best: ['d1d2', 'm', 2] })), /mate/);
  assert.match(swapFault(FEN, UCI, -2, facts(['c6d5'], { best: ['d1d5', 'c', -200], next: ['e1e2', 'c', -210] })), /about as good/);
  assert.match(swapFault(FEN, UCI, 3, facts(['e8e7', 'e1e2'], { v: 100, best: ['d1d2', 'c', 600] })), /not good/);
  assert.equal(swapFault(FEN, UCI, 3, facts(['e8e7', 'e1e2'], { v: 300, best: ['d1d5', 'c', 300] })), null);
  assert.match(swapFault(FEN, UCI, -2, facts(['e8e7', 'd5c7', 'e7d7'], { v: -600, best: ['d1d2', 'c', 200] })), /material|elsewhere/);
  assert.match(swapFault(FEN, UCI, -2, null), /no engine result/);
});

test('a recapture of the count must be playable, unless the best move only puts it off', () => {
  assert.deepEqual(recaptures(FEN, UCI).map(x => x.uci), ['c6d5']);
  assert.match(swapFault(FEN, UCI, -2, facts(['c6d5', 'e1e2'], { r: [] })), /no engine result for a recapture/);
  assert.match(swapFault(FEN, UCI, -2, facts(['c6d5', 'e1e2'], { r: [['c', 400, ['e8e7', 'e1e2'], 200]] })), /not playable/);
  assert.equal(swapFault(FEN, UCI, -2, facts(['c6d5', 'e1e2'], { r: [['c', 340, ['e8e7'], 200]] })), null);
  const at = recaptures(FEN, UCI)[0].fen;
  assert.equal(onlyDelays(at, 'c6d5', ['e8e7', 'e1e2', 'c6d5']), true);
  assert.equal(onlyDelays(at, 'c6d5', ['e8e7', 'd5c7', 'e7d7']), false);
});
