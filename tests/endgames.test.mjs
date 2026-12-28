// Endgame lessons (fixes B1): legal positions, the taught moves in tools/check_endgames.py are legal, texts match the positions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
const { ENDGAMES, egOutcome } = await import('../js/endgames.js');
const { COURSES } = await import('../js/courses.js');

test('every endgame position is legal, has the right side to move and is not over', () => {
  for (const L of ENDGAMES) for (const [i, P] of L.positions.entries()) {
    const where = `${L.id} position ${i + 1}`;
    const c = new Chess(P.fen);
    assert.equal(c.turn(), P.color || 'w', `${where}: side to move is not the side you play`);
    assert.ok(!c.isGameOver(), `${where}: the game is already over`);
    assert.ok(P.task && P.goal && P.goal.type, `${where}: task and goal`);
  }
});

test('every demo line is legal', () => {
  for (const L of ENDGAMES) {
    const c = new Chess(L.demo.fen);
    for (const u of L.demo.moves.split(' ')) assert.ok(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }), `${L.id}: illegal demo move ${u}`);
  }
});

// the proofs in tools/check_endgames.py: the position they name is the one in the app, and the taught move is legal there
const PROOFS = [...readFileSync(new URL('../tools/check_endgames.py', import.meta.url), 'utf8').matchAll(/dict\(src='(\w+)', id='(\w+)', idx=(\d+), kind='(\w+)', taught=\[([^\]]*)\]/g)]
  .map(m => ({ src: m[1], id: m[2], idx: +m[3], kind: m[4], taught: [...m[5].matchAll(/'([^']+)'/g)].map(x => x[1]) }));

test('tools/check_endgames.py proves the positions that were replaced', () => {
  const want = ['hold:0', 'hold:1', 'hold:2', 'philidor:0', 'philidor:1', 'ctriangle:0'];
  assert.deepEqual(PROOFS.map(p => `${p.id}:${p.idx}`).sort(), want.sort());
  for (const p of PROOFS) {
    const fen = p.src === 'endgames' ? ENDGAMES.find(L => L.id === p.id).positions[p.idx].fen : COURSES.find(c => c.id === p.id).steps.filter(s => s.t === 'find')[p.idx].fen;
    const c = new Chess(fen);
    for (const san of p.taught) assert.ok(c.moves().includes(san), `${p.id}:${p.idx}: ${san} is not legal in ${fen}`);
    if (p.src === 'course') {
      const step = COURSES.find(c => c.id === p.id).steps.filter(s => s.t === 'find')[p.idx];
      assert.deepEqual([...step.accept].sort(), [...p.taught].sort(), 'the lesson accepts exactly the moves the proof says win');
    }
    if (p.kind === 'hold') assert.equal(c.turn(), 'b', 'the hold positions are played with Black');
  }
});

test('the old contradicting positions are gone', () => {
  const fens = ENDGAMES.flatMap(L => L.positions.map(P => P.fen));
  for (const old of ['8/8/8/3k4/8/3PK3/8/8 b - - 0 1', '4k3/R7/8/3KP3/8/8/8/5r2 b - - 0 1', '4k3/8/8/8/4P3/4K3/8/8 b - - 0 1', '8/8/8/4k3/8/8/4P3/4K3 b - - 0 1'])
    assert.ok(!fens.includes(old), old);
  const tri = COURSES.find(c => c.id === 'ctriangle');
  assert.ok(!JSON.stringify(tri).includes('8/1p1k4/1P6/2PK4'), 'the old triangulation position');
});

test('a lesson with a position left out is never a clean pass', () => {
  assert.deepEqual(egOutcome([true, true]), { played: 2, wins: 2, grade: true });
  assert.deepEqual(egOutcome([true, 'skip']), { played: 1, wins: 1, grade: null });
  assert.deepEqual(egOutcome([false, 'skip']), { played: 1, wins: 0, grade: false });
  assert.deepEqual(egOutcome([true, false]), { played: 2, wins: 1, grade: false });
  assert.deepEqual(egOutcome(['skip', 'skip']), { played: 0, wins: 0, grade: null });
});
