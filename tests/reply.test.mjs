// "Check his reply" (js/reply.js): the position picker on a fixture game with a known punishing reply, the exclusions, the motifs, the answer check,
// the day's queue and the mode mix; real data: every item of his seed games is legal and has a sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, classifyGame } from '../js/core.js';
import * as R from '../js/reply.js';
import { T, allSamples } from '../js/replytext.js';

// 1.Nf3 Nf6 2.Nc3 Nc6 3.e4 e5 4.Nxe5?? Nxe5: ply 6 is White's knight grab. Lines are the engine's, White's point of view, for the position before each ply.
function game(sans, lines, color = 'w') {
  const c = new Chess(), uci = [];
  for (const s of sans) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = []; for (let i = 0; i <= sans.length; i++) ev.push(lines[i] ? { l: [{ t: 'c', v: lines[i][0], pv: lines[i][1] }] } : { l: [] });
  return { id: 'fx', color, san: sans, uci, clk: [], tc: '600', result: 'loss', ev };
}
const SANS = ['Nf3', 'Nf6', 'Nc3', 'Nc6', 'e4', 'e5', 'Nxe5', 'Nxe5'];
const base = () => ({ 6: [30, ['f1c4', 'f8c5']], 7: [-300, ['c6e5', 'f1c4', 'e5c4']] });
const fx = (over = {}) => game(SANS, { ...base(), ...over });

test('the picker: a knight grab that the engine punishes is an item, with the reply, the better move and the cost', () => {
  const g = fx(), it = R.rcItem(g, 6);
  assert.ok(it, 'an item');
  assert.equal(it.id, 'rc-fx-6'); assert.equal(it.uci, 'f3e5'); assert.equal(it.san, 'Nxe5');
  assert.equal(it.reply, 'c6e5'); assert.equal(it.replySan, 'Nxe5'); assert.equal(it.label, 'capture');
  assert.equal(it.best, 'f1c4'); assert.equal(it.bestSan, 'Bc4'); assert.equal(it.drop, 330); assert.ok(it.cost >= 20);
  assert.deepEqual(R.rcPool([g]).map(x => x.id), ['rc-fx-6']);
});
test('the picker leaves out: a small drop, his own best move, a quiet reply with nothing forcing, a book move, a missed threat, a lost position', () => {
  assert.equal(R.rcItem(fx({ 7: [-100, ['c6e5', 'f1c4', 'e5c4']] }), 6), null, 'only 1.3 pawns');
  assert.equal(R.rcItem(fx({ 6: [30, ['f3e5', 'c6e5']] }), 6), null, 'he played the engine move');
  assert.equal(R.rcItem(fx({ 7: [-300, ['a7a6']] }), 6), null, 'a quiet reply and nothing after it');
  assert.equal(R.rcItem(fx({ 6: [-700, ['f1c4', 'f8c5']] }), 6), null, 'already lost before the move');
  assert.equal(R.rcItem(fx(), 4), null, 'a book move (ply under 6)');
  assert.equal(R.rcItem(fx(), 6, { ply: 6, thr: 'missed' }), null, 'a missed threat belongs to His threats');
  assert.ok(R.rcItem(fx(), 6, { ply: 6, thr: 'parried' }), 'other threat flags stay');
  assert.equal(R.rcItem(fx(), 7), null, 'the opponent moves are not his');
});
test('a quiet reply counts when the engine line follows it with a check or a capture (a threat)', () => {
  // the reply Bc5 is quiet; after any answer the engine line plays Bxf7+
  const g = fx({ 7: [-300, ['f8c5', 'a2a3', 'c5f2']] }), it = R.rcItem(g, 6);
  assert.ok(it); assert.equal(it.label, 'threat');
  assert.equal(R.replyKind(fensOf(g)[7], ['f8c5', 'a2a3', 'c5f2']), 'threat');
  assert.equal(R.replyKind(fensOf(g)[7], ['f8c5', 'a2a3', 'h7h6']), null);
});
test('the motifs: hanging piece, mate, fork, pin, mate threat, discovered', () => {
  const g = fx(), f = fensOf(g);
  const m = R.replyMotif(f[7], ['c6e5', 'f1c4', 'e5c4'], 'w', '');
  assert.equal(m.type, 'hanging'); assert.equal(m.piece, 'n'); assert.equal(m.sq, 'e5'); assert.equal(m.san, 'Nxe5');
  const mate = R.replyMotif('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', ['h5f7'], 'b');
  assert.equal(mate.type, 'mate');
  const fork = R.replyMotif('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', ['d5c7', 'e8d8', 'c7a8'], 'b');
  assert.equal(fork.type, 'fork'); assert.equal(fork.san, 'Nc7+'); assert.deepEqual([fork.p1, fork.p2].sort(), ['k', 'r']);
  assert.deepEqual(R.pinsOn('4k3/8/8/8/1b6/8/3N4/4K3 w - - 0 1', 'w'), [{ sq: 'd2', piece: 'n', by: 'b4', byPiece: 'b' }]);
  const pin = R.replyMotif('4k3/4b3/8/8/8/8/3N4/4K3 b - - 0 1', ['e7b4', 'e1f1'], 'w');
  assert.equal(pin.type, 'pin'); assert.equal(pin.piece, 'n'); assert.equal(pin.sq, 'd2');
});
test('"nothing guards it" only when no man of mine sees the square, and a capture with check says so', () => {
  // the knight on d5 is guarded by the bishop and the rook; they may not take back only because the capture is check
  const nd5 = R.replyMotif('r1b2r2/pp2k3/4ppQp/q1bN4/1nB4P/4P3/PP3PP1/3RK2R b K - 0 18', ['b4d5'], 'w');
  assert.deepEqual([nd5.type, nd5.check, nd5.sq], ['capture', true, 'd5'], JSON.stringify(nd5));
  assert.equal(T.captureCheck(nd5.san, 'knight', nd5.sq), 'Nxd5+ takes your knight on d5 and gives check.');
  // a pinned guard is still a guard
  assert.equal(R.replyMotif('3rk3/8/8/3P4/1b6/2N5/8/4K3 b - - 0 1', ['d8d5'], 'w').type, 'capture');
  // en passant: the pawn taken stood beside, not on the square the capture lands on
  assert.equal(R.replyMotif('4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 1', ['e4d3'], 'w').sq, 'd4');
});
test('a threat is named only when he can carry it out now: never a follow-up that needs my answer first', () => {
  // Bb6, then in the line I take on g5 and he takes back: my bishop is on h4, not g5, so nothing "takes your bishop on g5"
  const fen = 'r2q1rk1/pp3p2/4pn1p/2b3p1/1PBn3B/2N1Q2P/P4PP1/3R1RK1 b - - 0 16';
  const M = R.replyMotif(fen, ['c5b6', 'h4g5', 'h6g5'], 'w', '');
  assert.ok(M.sq !== 'g5', JSON.stringify(M));
  if (M.piece) { const c = new Chess(fen); c.move({ from: 'c5', to: 'b6' }); assert.equal(c.get(M.sq) && c.get(M.sq).type, M.piece, 'the piece named stands there now'); }
  // a capture that wins nothing is no threat either (Nc6 "threatens Nxe4": the knight would be lost for a pawn)
  const N = R.replyMotif('rnbqk2r/pp1pppbp/5np1/6B1/2BQP3/5N2/PPP2PPP/RN2K2R b KQkq - 4 6', ['b8c6', 'd4e3', 'f6e4'], 'w', '');
  assert.ok(!(N.follow === 'Nxe4'), JSON.stringify(N));
});
test('the answer: the engine reply, a line within 5 points, a mate; a different move is wrong; one the game has no line for is undecided', () => {
  const g = fx({ 7: [-300, ['c6e5', 'f1c4']] }), it = R.rcItem(g, 6);
  assert.equal(R.rcAccepts(g, it, 'c6e5'), true);
  assert.equal(R.rcAccepts(g, it, 'a7a6'), null, 'one stored line only: undecided');
  g.ev[7].l.push({ t: 'c', v: -295, pv: ['f6e4', 'c3e4'] });
  assert.equal(R.rcAccepts(g, it, 'f6e4'), true, 'a second line as good');
  assert.equal(R.rcAccepts(g, it, 'a7a6'), null, 'both stored lines are good: a third move may be as well, ask the engine');
  g.ev[7].l.push({ t: 'c', v: 0, pv: ['d7d6', 'e5c6'] });
  assert.equal(R.rcAccepts(g, it, 'a7a6'), false, 'the stored lines already reach below 5 points');
  assert.equal(R.rcAccepts(g, it, 'e1e5'), false, 'not legal there');
});
test('the day: 5 positions, due first; new ones one per game first; modes about half and half', () => {
  assert.deepEqual(R.rcQueue({ due: 2, poolNew: 10, doneToday: 0 }), { due: 2, new: 3 });
  assert.deepEqual(R.rcQueue({ due: 9, poolNew: 10, doneToday: 3 }), { due: 2, new: 0 });
  assert.deepEqual(R.rcQueue({ due: 0, poolNew: 0, doneToday: 0 }), { due: 0, new: 0 });
  assert.deepEqual(R.rcQueue({ due: 0, poolNew: 4, doneToday: 5 }), { due: 0, new: 0 });
  const pool = [{ id: 'a1', gameId: 'a' }, { id: 'a2', gameId: 'a' }, { id: 'b1', gameId: 'b' }, { id: 'c1', gameId: 'c' }];
  assert.deepEqual(R.rcPickNew(pool, 3).map(x => x.id), ['a1', 'b1', 'c1']);
  assert.deepEqual(R.rcPickNew(pool, 3, new Set(['a1'])).map(x => x.id), ['a2', 'b1', 'c1']);
  const items = Array.from({ length: 10 }, (_, i) => ({ id: 'rc-g-' + i * 3, ply: i * 3 })), modes = R.sessionModes(items);
  const safe = modes.filter(m => m === 'safe').length; assert.ok(safe >= 4 && safe <= 6, `safe ${safe} of 10`);
  assert.deepEqual(R.sessionModes(items, () => 0, () => false), Array(10).fill('name'), 'no safe alternative: always name his reply');
  const it = items[0]; assert.notEqual(R.modeOf(it, 0), R.modeOf(it, 1), 'a repeat is asked the other way round');
});
test('the safe alternative: the engine move, with a tempting forcing reply that does not work', () => {
  const g = fx(), it = R.rcItem(g, 6), alt = R.safeAlt(g, it);
  if (alt) { assert.equal(alt.uci, 'f1c4'); assert.ok(alt.tempt.uci && alt.tempt.san); }
  assert.ok(alt === null || alt.san === 'Bc4');
});
test('not a blunder: still winning after it, or it cost little', () => {
  assert.equal(R.rcItem(fx({ 6: [1100, ['f1c4', 'f8c5']], 7: [700, ['c6e5', 'f1c4', 'e5c4']] }), 6), null, 'still winning');
  assert.equal(R.rcItem(fx({ 6: [-200, ['f1c4', 'f8c5']], 7: [-360, ['c6e5', 'f1c4', 'e5c4']] }), 6), null, 'about 11 points');
});
test('only a position where the move really hurt: he was not lost before it (over 25%) and is not still clearly better after it (under 60%)', () => {
  const at = (before, after) => R.rcItem(fx({ 6: [before, ['f1c4', 'f8c5']], 7: [after, ['c6e5', 'f1c4', 'e5c4']] }), 6);
  assert.ok(at(-280, -700), 'about 26% before'); assert.equal(at(-320, -900), null, 'about 23% before');
  assert.ok(at(600, 80), 'about 57% after'); assert.equal(at(600, 150), null, 'about 63% after');
});
test('the safe move is offered only from a position that is not bad for him, and the candidate is a coin', () => {
  const g = fx({ 6: [-250, ['f1c4', 'f8c5']], 7: [-900, ['c6e5', 'f1c4', 'e5c4']] }), it = R.rcItem(g, 6);
  assert.ok(it); assert.equal(R.safeAlt(g, it), null);
  assert.equal(R.candOf(() => 0.2), 'alt'); assert.equal(R.candOf(() => 0.7), 'blunder');
});
test('every sentence is plain English and has no empty slot', () => {
  for (const s of allSamples()) assert.ok(s && !/undefined|NaN|\[object/.test(s), s);
  assert.match(T.rightSafe, /^It is safe/);
});

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')).filter((g, i) => i % 6 === 0 && g.ev && g.color);
test('real games: the pool is not empty, every item is legal with a reply of its kind and a sentence, no missed-threat moment, nothing in the opening', () => {
  const cls = new Map(seed.map(g => [g.id, classifyGame(g).events]));
  const pool = R.rcPool(seed, g => cls.get(g.id));
  assert.ok(pool.length >= 20, `pool ${pool.length}`);
  const by = new Map(seed.map(g => [g.id, g]));
  for (const it of pool) {
    const g = by.get(it.gameId), f = fensOf(g);
    assert.ok(it.ply >= R.RC_MIN_PLY && it.drop >= R.RC_DROP, it.id);
    assert.ok(new Chess(f[it.ply + 1]).moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === it.reply), 'reply legal ' + it.id);
    assert.ok(['check', 'capture', 'threat'].includes(it.label), it.id);
    const ev = cls.get(g.id).find(e => e.ply === it.ply); assert.ok(!ev || ev.thr !== 'missed', 'His threats keeps ' + it.id);
    const M = R.replyMotif(f[it.ply + 1], g.ev[it.ply + 1].l[0].pv, g.color, ''); assert.ok(M.type && M.san, it.id);
  }
  const types = new Set(pool.map(it => { const g = by.get(it.gameId); return R.replyMotif(fensOf(g)[it.ply + 1], g.ev[it.ply + 1].l[0].pv, g.color, '').type; }));
  assert.ok(['hanging', 'fork', 'capture'].every(t => types.has(t)), [...types].join());
});

test('a promotion that only gives check names the new piece', () => {
  const M = R.replyMotif('4k3/8/8/8/8/8/2p5/7K b - - 0 1', ['c2c1q', 'h1g2'], 'w', '');
  assert.deepEqual([M.type, M.san, M.promo], ['check', 'c1=Q+', 'q']);
});

