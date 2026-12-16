// Drill A builder (js/bc.js): blunder answers, the safe rule, excluded kinds. Real data runs only with CT_BACKUP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, classifyGame } from '../js/core.js';
import { blunderItem, safeItem, bcPool, itemAt, replyLabel, bcId, bcFacts, itemRating, blunderPool, bcConsequence, amountWords } from '../js/bc.js';

const SAN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'O-O', 'd6', 'Bg5', 'h6', 'Bh4', 'g5', 'Nxg5', 'hxg5', 'Bxg5'];
function game() {
  const c = new Chess(), uci = [];
  for (const s of SAN) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const fens = fensOf({ san: SAN });
  // an eval for every position; the lines below are the stored engine lines
  const ev = fens.map(() => ({ l: [{ t: 'c', v: 0, pv: [] }] }));
  const line = (i, v, pv) => { ev[i] = { l: [{ t: 'c', v, pv }] }; };
  line(8, 20, ['e1g1']); line(9, 20, ['d7d6']);               // O-O: quiet, safe (he had Bxf2+)
  line(12, 20, ['g5h4']); line(13, 20, ['g7g5']);               // Bh4 and the stored reply g5: no pv problems
  line(14, 20, ['f3g5']); line(15, -300, ['h6g5', 'c1g5', 'f6e4']); // Nxg5? loses a piece to hxg5
  line(10, 20, ['c1g5']); line(11, 20, ['h7h6']);
  return { id: 'fx', san: SAN, uci, color: 'w', ev, clk: [], tc: '600', result: 'loss' };
}
const ev = (ply, sev, kind, drop = 30) => ({ ply, sev, kind, drop, uci: game().uci[ply], san: SAN[ply] });

test('blunder item: the answer is the stored line\'s first move and is legal', () => {
  const g = game(), it = blunderItem(g, ev(14, 'blunder', 'hung'));
  assert.equal(it.answer, g.ev[15].l[0].pv[0]); assert.equal(it.answer, 'h6g5');
  assert.equal(it.id, bcId('fx', 14)); assert.equal(it.label, 'capture');
  assert.ok(new Chess(fensOf(g)[15]).moves({ verbose: true }).some(m => m.from + m.to === it.answer));
  assert.equal(bcFacts(g, it).replySan, 'hxg5');
});
test('missed, slip, deep, endgame events and mistakes are excluded', () => {
  const g = game();
  for (const k of ['missed', 'slip', 'deep', 'endgame']) assert.equal(blunderItem(g, ev(14, 'blunder', k)), null, k);
  assert.equal(blunderItem(g, ev(14, 'mistake', 'hung')), null);
  assert.ok(blunderItem(g, ev(14, 'blunder', 'tactic')) && blunderItem(g, ev(14, 'blunder', 'ignored')));
});
test('a missing or illegal stored line gives no item', () => {
  const g = game(); g.ev[15] = { l: [] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  g.ev[15] = { l: [{ t: 'c', v: -300, pv: ['a1a8'] }] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  g.ev[15] = { l: [{ t: 'c', v: -300, pv: [] }] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  assert.equal(blunderItem({ ...game(), ev: null }, ev(14, 'blunder', 'hung')), null);
});
test('safe item: within 5 points, a real temptation, a legal stored reply', () => {
  const g = game(), it = safeItem(g, 8);
  assert.ok(it && it.kind === 'safe' && it.answer === null);
  assert.ok(new Chess(fensOf(g)[9]).moves({ verbose: true }).some(m => m.from + m.to === it.tempt));
  assert.equal(bcFacts(g, it).temptSan, 'Bxf2+');
  assert.equal(safeItem(g, 14), null, 'a blunder is never safe');
  assert.equal(safeItem(g, 2), null, 'book moves are skipped');
  assert.equal(safeItem(g, 9), null, 'not his turn');
  g.ev[9].l[0].v = -60; assert.equal(safeItem(g, 8), null, 'the win chance dropped by more than 5');
  const g2 = game(); g2.ev[9].l[0].pv = []; assert.equal(safeItem(g2, 8), null, 'no stored line');
});
test('pool: blunders and safes never overlap, ids are bc-<game>-<ply>, itemAt rebuilds them', () => {
  const g = game(), events = [ev(14, 'blunder', 'hung'), ev(12, 'blunder', 'missed')];
  const P = bcPool([g], () => events);
  assert.deepEqual(P.blunders.map(x => x.ply), [14]);
  assert.ok(P.safes.length >= 1 && P.safes.every(x => x.ply !== 14 && x.ply !== 12 && x.id === bcId('fx', x.ply)));
  assert.equal(itemAt(g, events, 14).kind, 'blunder'); assert.equal(itemAt(g, events, 8).kind, 'safe'); assert.equal(itemAt(g, events, 12), null);
  assert.ok(itemRating(P.blunders[0]) > 1000);
});
test('labels: check, capture, quiet', () => {
  const f = fensOf({ san: SAN });
  assert.equal(replyLabel(f[15], 'h6g5'), 'capture'); assert.equal(replyLabel(f[9], 'c5f2'), 'check'); assert.equal(replyLabel(f[9], 'd7d6'), 'quiet'); assert.equal(replyLabel(f[9], 'a1a8'), null);
});

const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
test('real data: at least 20 blunder items from Or\'s games', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const bk = JSON.parse(readFileSync(BACKUP, 'utf8')).games, have = new Set(seed.map(g => g.id));
  const games = [...seed, ...bk.filter(g => !have.has(g.id))];
  const P = bcPool(games, g => (g.cls && g.cls.events) || classifyGame(g).events);
  console.log(`# drill A on ${games.length} games (${seed.length} seed + ${games.length - seed.length} backup only): ${P.blunders.length} blunder items, ${P.safes.length} safe items`);
  assert.ok(P.blunders.length >= 20);
  for (const it of P.blunders) { const g = games.find(x => x.id === it.gameId); assert.ok(new Chess(fensOf(g)[it.ply + 1]).moves({ verbose: true }).some(m => m.from + m.to === it.answer.slice(0, 4))); }
});

test('itemRating never gives NaN', () => {
  assert.ok(Number.isFinite(itemRating({ kind: 'blunder' })) && Number.isFinite(itemRating({ kind: 'blunder', swing: 30 })) && Number.isFinite(itemRating({ kind: 'safe' })));
});

const seedGames = () => JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
test('safe items: the tempting reply is never the engine\'s top reply nor a recapture on his to-square (seed games)', async () => {
  const { safeCandidates } = await import('../js/bc.js');
  const games = seedGames(), c = safeCandidates(games, g => g.cls.events);
  let n = 0;
  for (const { g, ply } of c.slice(0, 600)) {
    const it = safeItem(g, ply); if (!it) continue; n++;
    const pv0 = g.ev[ply + 1].l[0].pv[0].slice(0, 4), fenAfter = fensOf(g)[ply + 1];
    assert.notEqual(it.tempt.slice(0, 4), pv0, it.id);
    const m = new Chess(fenAfter).moves({ verbose: true }).find(x => x.from + x.to === it.tempt.slice(0, 4));
    assert.ok(m, it.id); assert.ok(!(m.captured && m.to === g.uci[ply].slice(2, 4)), 'recapture ' + it.id);
  }
  assert.ok(n > 100, 'enough safe items tested: ' + n);
});
test('first pool build is fast once the positions exist (the app has them from classifying the games)', () => {
  const games = seedGames(); for (const g of games) fensOf(g);
  const t = performance.now(), b = blunderPool(games, g => g.cls.events), ms = performance.now() - t;
  console.log(`# first blunder pool build: ${Math.round(ms)} ms for ${b.length} items (positions already cached)`);
  assert.ok(ms < 100, `the first pool build took ${Math.round(ms)} ms`);
});
test('the quiet label claims nothing more; the consequence comes from the stored line', () => {
  const g = game(), it = blunderItem(g, ev(14, 'blunder', 'hung'));
  const c = bcConsequence(g, it); assert.ok(c === null || c.mate || c.loss >= 1);
  const mate = game(); mate.ev[15].l[0] = { t: 'm', v: -3, pv: ['h6g5'] };
  assert.deepEqual(bcConsequence(mate, blunderItem(mate, ev(14, 'blunder', 'hung'))), { mate: true });
  assert.equal(amountWords(3), 'a piece');
});
