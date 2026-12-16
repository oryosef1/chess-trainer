// Drill C builder (js/swap.js): answers equal the swap, chips, keep, ids, skips, the play-out, retired bc items; real data with CT_BACKUP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, classifyGame } from '../js/core.js';
import { swapOf } from '../js/see.js';
import { gameItem, swapChips, swapId, staticId, staticItem, itemAt, swapRating, pickItems, swapPool, agreement, swapCandidates, playoutNew, playoutMoves, playoutPlay, playoutStop, playoutRight, needsTakeKeep, takeKeepAnswer } from '../js/swap.js';
import { bcActive, bcToRetire, bcPool } from '../js/bc.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
// a game from `startFen` with his moves `sans` and the stored lines: lines[i] = [cp white view, pv] for the position before ply i
function game(startFen, sans, lines) {
  const c = new Chess(startFen), uci = [];
  for (const s of sans) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const n = sans.length + 1, ev = [];
  for (let i = 0; i < n; i++) { const l = lines[i]; ev.push(l ? { l: [{ t: 'c', v: l[0], pv: l[1] }] } : { l: [] }); }
  return { id: 'g1', startFen, color: startFen.split(' ')[1], san: sans, uci, clk: [], tc: '600', result: 'loss', ev };
}
const RXC5 = '6k1/pp6/1b6/2B2rpp/3P4/2P5/PP3PPP/R5K1 b - - 0 24';
// Rxc5 dxc5 Bxc5: black ends a pawn down, and the engine knows (chances fall from 50% to 36%)
const rx = () => game(RXC5, ['Rxc5'], [[0, ['b6c5']], [150, ['d4c5', 'b6c5', 'g1f1']]]);
// Qxd5 Qxd5: an even trade, and his chances fall from 75% to 50%
const TR = '3q3k/8/8/3q4/8/8/8/3QK3 w - - 0 1';
const tr = () => game(TR, ['Qxd5'], [[300, ['d1d2']], [0, ['d8d5']]]);

test('a game item: the answer is the swap, the id is swap-<game>-<ply>, the rating is 1300 plus the hard parts', () => {
  const g = rx(), r = gameItem(g, 0, 'trouble', { kind: 'miscount' }), it = r.item;
  assert.ok(it, JSON.stringify(r));
  assert.equal(it.id, swapId('g1', 0)); assert.equal(it.net, swapOf(RXC5, 'f5c5').net); assert.equal(it.net, -1); assert.equal(it.naive, 3);
  assert.equal(it.keep, null); assert.equal(it.src, 'game');
  assert.equal(swapRating(it), 1300 + 100 + 150); // 3 captures, a bishop taken but the swap loses
  assert.equal(staticId(7), 'swap-p7');
});
test('chips: five, unique, sorted, with the right answer, the naive count and 0', () => {
  const it = gameItem(rx(), 0, 'trouble', { kind: 'miscount' }).item, chips = swapChips(it);
  assert.equal(chips.length, 5); assert.equal(new Set(chips).size, 5);
  for (const v of [it.net, it.naive, 0]) assert.ok(chips.includes(v), 'chip ' + v);
  assert.deepEqual(chips, [...chips].sort((a, b) => a - b));
  // a free capture still gets five unique chips
  const free = swapChips({ net: 3, naive: 3, taken: [3] }); assert.equal(new Set(free).size, 5); assert.ok(free.includes(3) && free.includes(0));
});
test('an even trade that gave up his edge has keep and a second question; the right answer is keep', () => {
  const it = gameItem(tr(), 0, 'trouble', { kind: 'trade' }).item;
  assert.ok(it, 'trade item'); assert.equal(it.net, 0);
  assert.ok(it.keep && it.keep.best === 'd1d2' && it.keep.wb > it.keep.wa);
  assert.ok(needsTakeKeep(it)); assert.equal(takeKeepAnswer(it), 'keep');
  assert.equal(needsTakeKeep(gameItem(rx(), 0, 'trouble', { kind: 'miscount' }).item), false);
  // without keep: a deterministic sample of about 1 in 4, never on a static item, answer take
  const ids = Array.from({ length: 400 }, (_, i) => ({ id: `swap-g${i}-12`, src: 'game', net: 1, keep: null })), asked = ids.filter(needsTakeKeep);
  assert.ok(asked.length > 70 && asked.length < 130, 'about a quarter: ' + asked.length); assert.deepEqual(asked, ids.filter(needsTakeKeep));
  assert.ok(asked.every(x => takeKeepAnswer(x) === 'take')); assert.equal(needsTakeKeep({ id: 'swap-p1', src: 'static', net: 1, keep: null }), false);
});
test('skipped cases give no item: a first capture with check, a promotion, a missing line, a missing game, no capture', () => {
  assert.deepEqual(gameItem(game('3rk3/8/8/8/8/8/8/3RK3 w - - 0 1', ['Rxd8+'], [[0, ['e8d8']], [0, ['e8d8']]]), 0, 'trouble').skip, 'noswap');
  assert.equal(gameItem(game('r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1', ['bxa8=Q+'], [[0, ['a8b8']], [0, ['e8d7']]]), 0, 'trouble').skip, 'noswap');
  const gone = rx(); gone.ev[1] = { l: [] }; assert.equal(gameItem(gone, 0, 'trouble').skip, 'skip');
  assert.equal(gameItem({ ...rx(), ev: null }, 0, 'trouble').skip, 'nocapture');
  assert.equal(gameItem(game('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', ['Ra8+'], [[0, ['e8d7']], [0, ['e8d7']]]), 0, 'trouble').skip, 'nocapture');
  assert.equal(itemAt('swap-g1-0', { game: null, events: [] }), null, 'a game that has vanished');
});
test('the stored line must agree: a line that does not take back, or a gap that is too small, drops the item', () => {
  const noRetake = rx(); noRetake.ev[1].l[0].pv = ['g1f1', 'g8f8'];
  assert.equal(gameItem(noRetake, 0, 'trouble').skip, 'fail', 'the engine line takes nothing back: it shows +3, the count says -1');
  const small = rx(); small.ev[1].l[0].v = 20; // chances barely move: a pawn down needs a drop of 6 points
  assert.equal(gameItem(small, 0, 'trouble').skip, 'fail');
  const grey = rx(); grey.ev[1].l[0].v = 60; // a drop of about 5.5 points
  const gap = 50 * (2 / (1 + Math.exp(-0.00368208 * 60)) - 1);
  assert.ok(gap > 5 && gap < 6, 'gap ' + gap); assert.equal(gameItem(grey, 0, 'trouble').skip, 'grey');
});
test('static items: the same answer from fen and uci, ids swap-p<n>', () => {
  const it = staticItem({ n: 12, fen: RXC5, uci: 'f5c5' });
  assert.equal(it.id, 'swap-p12'); assert.equal(it.net, -1); assert.equal(it.src, 'static'); assert.equal(it.kind, 'trouble');
  assert.equal(itemAt('swap-p12', { rows: [{ n: 12, fen: RXC5, uci: 'f5c5' }] }).net, -1);
  assert.equal(itemAt('swap-p13', { rows: [{ n: 12, fen: RXC5, uci: 'f5c5' }] }), null);
});
test('pickItems: half and half, free items at most a quarter, what exists', () => {
  const mk = (id, kind, free = false) => ({ id, kind, free });
  const pools = { trouble: Array.from({ length: 8 }, (_, i) => mk('t' + i, 'trouble', i < 4)), fine: Array.from({ length: 8 }, (_, i) => mk('f' + i, 'fine')) };
  const p = pickItems(pools, 8);
  assert.equal(p.length, 8); assert.equal(p.filter(x => x.kind === 'trouble').length, 4); assert.ok(p.filter(x => x.free).length <= 2);
  assert.equal(pickItems({ trouble: [mk('a', 'trouble')], fine: [] }, 8).length, 1, 'no padding');
  assert.equal(pickItems(pools, 8, { taken: new Set(['t4', 't5', 't6', 't7', 'f0']) }).filter(x => ['t4', 't5', 't6', 't7', 'f0'].includes(x.id)).length, 0);
});
test('play-out: he takes, the app takes back or stops; right when his total equals the best start', () => {
  const S = swapOf(RXC5, 'f5c5'), best = S.bestStart.net; // +1: Bxc5 first
  let st = playoutNew(RXC5, 'c5', best);
  assert.deepEqual(playoutMoves(st).map(m => m.from + m.to).sort(), ['b6c5', 'f5c5']);
  const r = playoutPlay(st, 'b6c5'); // Bxc5: the app takes with dxc5, then Rxc5 wins a pawn
  assert.equal(r.reply.san, 'dxc5'); assert.ok(!r.over);
  const r2 = playoutPlay(st, 'f5c5'); assert.ok(r2 && r2.over); assert.equal(st.total, 1); assert.ok(playoutRight(st));
  st = playoutNew(RXC5, 'c5', best); playoutPlay(st, 'f5c5'); // Rxc5 dxc5: then Bxc5 or stop
  assert.ok(st.total <= 0); playoutStop(st); assert.equal(playoutRight(st), false);
  assert.equal(playoutPlay(playoutNew(RXC5, 'c5', best), 'a7a6'), null, 'not a capture on the square');
});
test('bc items whose event is now a miscount or trade are retired and not counted', () => {
  const deck = [{ id: 'bc-a-10', kind: 'bc', gameId: 'a', ply: 10 }, { id: 'bc-a-20', kind: 'bc', gameId: 'a', ply: 20 }, { id: 'bc-b-4', kind: 'bc', gameId: 'b', ply: 4 }, { id: 'l-x', kind: 'lesson' }];
  const cls = { a: { events: [{ ply: 10, kind: 'miscount' }, { ply: 20, kind: 'hung' }] }, b: { events: [{ ply: 4, kind: 'trade' }] } };
  const gone = bcToRetire(deck, id => cls[id]);
  assert.deepEqual(gone.map(d => d.id), ['bc-a-10', 'bc-b-4']);
  for (const d of gone) d.retired = true;
  assert.deepEqual(deck.filter(d => d.kind === 'bc' && bcActive(d)).map(d => d.id), ['bc-a-20']);
  assert.deepEqual(bcToRetire(deck, id => cls[id]), [], 'only once');
});

test('real data: 30 or more trouble and 100 or more fine items, agreement 85% or more, drill A still has 20 blunder items', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const seed = read('../data/games-seed.json'), have = new Set(seed.map(g => g.id)), games = [...seed, ...read(BACKUP).games.filter(g => !have.has(g.id) && g.ev)];
  const cls = new Map(games.map(g => [g.id, classifyGame(g)])), eventsOf = g => cls.get(g.id).events;
  const P = swapPool(games, eventsOf), ag = agreement(P.stats);
  const C = swapCandidates(games, eventsOf);
  console.log(`# drill C on ${games.length} games: ${P.trouble.length} trouble, ${P.fine.length} fine items (${C.trouble.length} trouble and ${C.fine.length} fine candidates); agreement ${(ag * 100).toFixed(1)}% (${P.stats.ok} of ${P.stats.ok + P.stats.fail}, grey ${P.stats.grey}, skipped ${P.stats.skip})`);
  assert.ok(P.trouble.length >= 30, 'trouble ' + P.trouble.length); assert.ok(P.fine.length >= 100, 'fine ' + P.fine.length); assert.ok(ag >= 0.85, 'agreement ' + ag);
  for (const it of [...P.trouble, ...P.fine]) { const S = swapOf(it.fen, it.uci); assert.equal(S.net, it.net, it.id); }
  const B = bcPool(games, eventsOf); assert.ok(B.blunders.length >= 20, 'drill A blunders ' + B.blunders.length);
});
const STATIC = new URL('../data/swaps.json', import.meta.url);
test('static pool: 150 or more items, every uci legal, the answer is the swap, free at most 25%', { skip: !existsSync(STATIC) && 'data/swaps.json not made yet' }, () => {
  const rows = read('../data/swaps.json').items;
  assert.ok(rows.length >= 150, 'items ' + rows.length);
  let free = 0;
  for (const r of rows) {
    const c = new Chess(r.fen); assert.ok(c.moves({ verbose: true }).some(m => m.from + m.to === r.uci.slice(0, 4)), 'legal ' + r.n);
    const it = staticItem(r); assert.ok(it, 'valued ' + r.n); assert.equal(it.net, r.net, 'net ' + r.n); if (it.free) free++;
  }
  assert.ok(free <= rows.length * 0.25, `free ${free} of ${rows.length}`);
  assert.equal(new Set(rows.map(r => r.n)).size, rows.length);
});
void fensOf;
