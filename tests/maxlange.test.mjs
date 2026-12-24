// The Max Lange gaps filled on 2026-12-24 (docs/specs/2026-12-24-gambits.md, "The Max Lange beside it"): 5...Be7, 5...d5,
// 6...Ne4 and 6...Ng8 have lines in js/white.js, each checked with Stockfish (tests/fixtures/maxlange-check.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { WPIECES, WORDER } from '../js/white.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/maxlange-check.json', import.meta.url), 'utf8'));
const byId = new Map(WPIECES.map(p => [p.id, p]));
const ids = Object.keys(fx.pieces);
const BASE = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O';

test('max lange: the common replies after 5.O-O and after 5...Bc5 6.e5 have a line', () => {
  for (const next of ['Bc5', 'Nxe4', 'd6', 'Be7', 'Bb4', 'd5']) assert.ok(WPIECES.some(p => p.moves.startsWith(`${BASE} ${next} `)), `5...${next}`);
  for (const next of ['Ng4', 'd5', 'Nxe5', 'Ne4', 'Ng8']) assert.ok(WPIECES.some(p => p.moves.startsWith(`${BASE} Bc5 e5 ${next} `)), `6...${next}`);
});

test('max lange: the new lines are the checked ones, and the check is clean (depth 22, line ends)', () => {
  assert.equal(fx.depth, 22); assert.equal(fx.ends, true); assert.equal(ids.length, 10);
  for (const id of ids) {
    const P = byId.get(id), r = fx.pieces[id];
    assert.ok(P, `${id} is in the tree`);
    assert.equal(r.moves, P.moves, `${id}: checked with its current moves (run tools/check.py js/white.js WPIECES w --sf --depth 22 --ends --only ...)`);
    assert.deepEqual(r.errors, [], `${id}: no errors`);
    assert.ok(r.end >= -0.3, `${id}: the line ends no worse than -0.30 for White (${r.end})`);
    assert.ok(['ok', 'told', 'skip'].includes(r.ends.verdict), `${id}: the line end is quiet or told`);
  }
});

test('max lange: each new line builds on a line learned before it, gives its reasons, and asks a legal quiz', () => {
  for (const id of ids) {
    const P = byId.get(id), m = P.moves.split(' '), Q = byId.get(P.requires[0]);
    assert.deepEqual(m.slice(0, P.from), Q.moves.split(' ').slice(0, P.from), `${id}: the moves before it teaches are its parent's`);
    assert.ok(WORDER.indexOf(Q.id) >= 0 && WORDER.indexOf(Q.id) < WORDER.indexOf(id), `${id}: after its parent in the learning order`);
    const taught = new Set(m.filter((x, i) => i >= P.from && i % 2 === 0));
    assert.deepEqual(Object.keys(P.why).sort(), [...taught].sort(), `${id}: a why for each taught move, and only those`);
    assert.equal(P.quiz.options[P.quiz.answer].san, P.quiz.before, `${id}: the quiz asks a taught move`);
    const at = m.findIndex((x, i) => i >= P.from && i % 2 === 0 && x === P.quiz.before);
    assert.ok(at >= 0, `${id}: the quiz move is in the line`);
    for (const o of P.quiz.options) { const c = new Chess(); for (const x of m.slice(0, at)) c.move(x); assert.ok(c.move(o.san), `${id}: quiz option ${o.san} is legal`); }
    assert.ok(P.plan.text.length > 60 && P.plan.options[P.plan.answer], `${id}: a plan and its question`);
  }
});
