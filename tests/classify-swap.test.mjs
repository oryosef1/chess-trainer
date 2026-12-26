// classifyGame after the swap change (docs/specs/2026-12-16-safe-captures.md, acceptance test 3): the new kinds miscount and trade, hung
// only for a loose piece that is not his own capture, and nothing else about the events changes (sev, ply, drop). Real data: seed games
// always, plus the backup when CT_BACKUP is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { classifyGame, CLSV, KINDS, pvNet, goodMoves } from '../js/core.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;

// a one-move game from `startFen`: his move, the engine lines before and after it
function oneMove(startFen, san, before, after) {
  const c = new Chess(startFen), m = c.move(san);
  return { id: 'x', startFen, color: startFen.split(' ')[1], san: [san], uci: [m.from + m.to + (m.promotion || '')], clk: [], tc: '600', result: 'loss',
    ev: [{ b: before.pv[0], l: [{ t: 'c', ...before }] }, { b: after.pv[0], l: [{ t: 'c', ...after }] }] };
}
const kindOf = g => classifyGame(g).events.map(e => e.kind);

test('an even queen trade that cost his edge is a trade', () => {
  // Qxd5 takes the queen, Qxd5 takes it back: 9 for 9
  const g = oneMove('3q2k1/8/8/3q4/8/8/8/3QK3 w - - 0 1', 'Qxd5', { v: 300, pv: ['d1d2'] }, { v: 0, pv: ['d8d5'] }); // (the engine's own move would be no event: T5)
  assert.deepEqual(kindOf(g), ['trade']);
});
test('a capture that loses a piece to the retake is a miscount', () => {
  // the pawn on d5 is guarded by the queen: Qxd5 Qxd5 gives a queen for a pawn
  const g = oneMove('3q2k1/8/8/3p4/8/8/8/3QK3 w - - 0 1', 'Qxd5', { v: 300, pv: ['d1d2'] }, { v: -800, pv: ['d8d5'] });
  assert.deepEqual(kindOf(g), ['miscount']);
  assert.equal(pvNet('3q2k1/8/8/3p4/8/8/8/3QK3 w - - 0 1', ['d1d5', 'd8d5'], 'w', 7), -8);
});
test('a move that leaves a piece attacked is still hung, and a capture that wins is not a miscount', () => {
  const hung = oneMove('6k1/8/8/4p3/8/8/8/3QK3 w - - 0 1', 'Qd4', { v: 300, pv: ['d1d5'] }, { v: -600, pv: ['e5d4'] });
  assert.deepEqual(kindOf(hung), ['hung']);
  // Qxd5 takes a free queen's worth and nothing retakes: the reply is not a retake, so nothing changes about it
  const free = oneMove('6k1/8/8/3p4/8/8/8/3QK3 w - - 0 1', 'Qxd5', { v: 300, pv: ['d1d5'] }, { v: -600, pv: ['g8h8'] });
  assert.ok(!kindOf(free).includes('miscount') && !kindOf(free).includes('trade'));
});
test('the kinds have names', () => { assert.equal(KINDS.miscount, 'Miscounted capture'); assert.equal(KINDS.trade, 'Even trade, edge gone'); });

const seeds = () => [...read('../data/games-seed.json'), ...read('../data/games-seed-bi-p.json')];
// CLSV 6 (2026-12-17): a loss he sees at once counts (core.js visibleLoss), so 4204c2d6 7.Bxf7+ is a miscount again; seeds reclassified
test('both seed files carry the new classification and clsv 6 (His threats added the thr and prep fields; 6: the visible loss)', () => {
  assert.equal(CLSV, 6);
  for (const g of seeds()) assert.equal(g.clsv, CLSV, g.id);
  for (const g of seeds().filter((_, i) => i % 9 === 0)) assert.deepEqual(g.cls, classifyGame(g), 'stale seed ' + g.id);
});
test('sev, ply and drop of every event of the seed games are what they were', () => {
  const old = read('./fixtures/cls-old.json'); let n = 0;
  for (const g of seeds()) {
    const was = old[g.id + '|' + g.color]; if (!was) continue; const now = classifyGame(g).events;
    // T5: a move that is the engine's own (or an accepted one) is no mistake any more: such events are gone, every other event is as it was
    const byPly = new Map(was.map(w => [w[0], w]));
    for (const e of now) { const w = byPly.get(e.ply); assert.ok(w, g.id + ' new event at ' + e.ply); assert.deepEqual([e.ply, e.sev, e.drop], w.slice(0, 3), g.id); n++; }
    const gone = was.filter(w => !now.some(e => e.ply === w[0]));
    for (const w of gone) { const b = g.ev[w[0]], u = g.uci[w[0]]; assert.ok(b.l[0].pv[0] === u || goodMoves(b, g.color).includes(u), g.id + ' event ' + w[0] + ' vanished although he did not play a best move'); }
  }
  assert.ok(n > 1000, 'events compared: ' + n);
});
test('the kind counts on the owner\'s games: hung 30 or fewer, miscount 15 or more, trade 15 or more', () => {
  const seed = read('../data/games-seed.json'), games = [...seed];
  if (BACKUP) { const have = new Set(seed.map(g => g.id)); games.push(...read(BACKUP).games.filter(g => !have.has(g.id) && g.ev)); }
  const count = {}; for (const g of games) for (const e of classifyGame(g).events) count[e.kind] = (count[e.kind] || 0) + 1;
  console.log(`# ${games.length} games${BACKUP ? ' (seed plus backup)' : ' (seed only)'}: ${JSON.stringify(count)}`);
  assert.ok(count.hung <= 30, 'hung ' + count.hung); assert.ok(count.miscount >= 15, 'miscount ' + count.miscount); assert.ok(count.trade >= 15, 'trade ' + count.trade);
});
test('backup games: sev, ply and drop equal what the backup stored with the old classification', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  let n = 0;
  for (const g of read(BACKUP).games) {
    if (!g.cls || !g.ev || g.clsv === CLSV) continue;
    const now = classifyGame(g).events;
    assert.equal(now.length, g.cls.events.length, g.id);
    now.forEach((e, i) => { const o = g.cls.events[i]; assert.deepEqual([e.ply, e.sev, e.drop], [o.ply, o.sev, o.drop], g.id); n++; });
  }
  console.log('# backup events compared: ' + n);
  assert.ok(n > 0);
});
