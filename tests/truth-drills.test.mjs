// The drills tell the truth about their own position (2026-12-17 bug hunt: D3 "Find his reply", D4 the swap play-out).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyGame } from '../js/core.js';
import { explain } from '../js/explain.js';
import { refuteOk } from '../js/truth.js';
import { playoutNew, playoutStop, playoutRight, playoutPlay, playoutMoves } from '../js/swap.js';
import { T as ST } from '../js/swaptext.js';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));

test('D3: no "Find his reply" item is explained by a missed win of the move before (the box is about his reply)', () => {
  let n = 0, missed = 0;
  for (const g of seed) for (const e of classifyGame(g).events) {
    if (e.sev !== 'blunder' || !e.visible) continue;
    if (e.kind === 'missed') { missed++; assert.equal(refuteOk(e), false); continue; }
    assert.equal(refuteOk(e), true);
    const lines = explain(g, e).lines;
    assert.ok(!lines.some(l => /was there for you|punishes it/.test(l)), `${g.id} ply ${e.ply}: ${lines.join(' | ')}`); n++;
  }
  assert.ok(n > 50 && missed > 10, `${n} items, ${missed} missed events kept out`);
});

test('D4: Rxf7 loses 4 points: stopping at once is the best result, so it is right and the text says "The best was even"', () => {
  // White rook takes the pawn on f7, defended by the king: R for P is 4 down
  const fen = '4k3/5p2/8/8/8/8/8/4RK2 w - - 0 1', f7 = '5k2/5p2/8/8/8/8/8/5RK1 w - - 0 1';
  const st = playoutNew(f7, 'f7', -4);
  assert.equal(st.best, 0, 'no target below even: not taking is allowed');
  playoutStop(st);
  assert.equal(st.total, 0); assert.equal(playoutRight(st), true);
  assert.equal(ST.best(st.best), 'The best was even.'); assert.equal(ST.end(st.total), 'You end even.');
  // taking and losing 4 is still not the best result
  const st2 = playoutNew(f7, 'f7', -4);
  assert.ok(playoutMoves(st2).length > 0); playoutPlay(st2, 'f1f7');
  assert.equal(playoutRight(st2), false, `total ${st2.total}`);
  // a start that wins keeps its target
  assert.equal(playoutNew(f7, 'f7', 3).best, 3);
  void fen;
});
