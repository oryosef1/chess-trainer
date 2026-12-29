// The coach and the analysis board say only what is true on the board (2026-12-17 bug hunt: T2, T3, T4, G5, G6; js/truth.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, captureNet, nullMoveFen } from '../js/core.js';
import { dropLine, dangerOf, winningWords, takesMore, directThreat } from '../js/truth.js';
import { atOnce } from '../js/weakbot.js';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const game = id => seed.find(g => g.id.startsWith(id));

test('T2: the blunder check does not say a trade "wins your queen" (24222340 26...Qb2)', () => {
  const g = game('24222340'), fens = fensOf(g), i = g.san.findIndex((s, k) => s === 'Qb2' && fens[k].split(' ')[1] === g.color);
  assert.ok(i > 0);
  assert.equal(dangerOf(fens[i + 1], g.ev[i + 1].l[0], g.color), null);
});
test('T2: a piece that really falls is still named', () => {
  // Black to move can take the undefended knight on c3 with Bxc3+: nothing takes back
  const after = '4k3/8/8/8/1b6/2N5/8/6K1 b - - 0 1';
  const d = dangerOf(after, { t: 'c', v: -300, pv: ['b4c3', 'g1f1', 'c3a1'] }, 'w');
  assert.deepEqual(d && [d.sq, d.piece], ['c3', 'knight']);
});

test('T3 and G6: "winning the queen" only when the capture wins it', () => {
  // r2qkbnr/p2p1ppp/1pB5/2p1PN2/8/8/PPP2PPP/R1BQ1RK1 b kq - 0 12, ...dxc6: Black "threatens Qxd1" but Rxd1 takes back
  const c = new Chess('r2qkbnr/p2p1ppp/1pB5/2p1PN2/8/8/PPP2PPP/R1BQ1RK1 b kq - 0 12'); c.move('dxc6');
  const nf = nullMoveFen(c.fen());
  assert.equal(captureNet(nf, 'd8d1'), 0);
  assert.equal(winningWords(nf, 'd8d1'), '');
  // an undefended knight falls: the words stay (also for a capture that gives check)
  assert.equal(winningWords('4k3/8/8/8/1b6/2N5/8/6K1 b - - 0 1', 'b4c3'), ', winning the knight on c3');
  assert.equal(winningWords('4k3/8/8/8/1b6/2N5/8/4K3 b - - 0 1', 'b4c3'), ', winning the knight on c3');
});

test('T4 and G5: the words for a drop match the numbers', () => {
  assert.equal(dropLine('Qxd8', 95, 84), 'Qxd8: you are still winning, but your winning chances fall from 95% to 84%.');
  assert.equal(dropLine('Ba6', 50, 20), 'Ba6 makes your position worse: from about equal to losing.');
  assert.equal(dropLine('a4', 50, 40), 'a4 makes your position worse: from about equal to a bit worse.');
  assert.equal(dropLine('Nf3', 80, 40), 'Nf3 throws away your advantage: you go from winning to a bit worse.');
  assert.equal(dropLine('Nf3', 76, 62.9), 'Nf3 gives back part of your advantage: you go from winning to a bit better (76% to 63%).'); // still better after it: never "throws away"
  assert.equal(dropLine('Nf3', 70, 56), 'Nf3 gives back part of your advantage: you go from clearly better to a bit better (70% to 56%).');
  for (let a = 55; a <= 100; a += 0.5) for (let b = 55; b < a; b += 0.5) assert.ok(!dropLine('Nf3', a, b).includes('throws away'), `${a} -> ${b}`);
  assert.equal(dropLine('Bc1', 30, 28), 'Bc1 makes your position worse: your chances fall from 30% to 28%.');
  for (let a = 0; a <= 100; a += 3) for (let b = 0; b < a; b += 3) {
    const t = dropLine('Nf3', a, b);
    assert.ok(!/from (\w+( \w+)?) to \1\b/.test(t) || /%/.test(t), t); // never "from winning to winning"
    if (a < 54.6) assert.ok(!/advantage/.test(t), t);
  }
});

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
test('Hebrew: every sentence dropLine can make has a static Hebrew entry with the same placeholders', async () => {
  const { HE } = await import('../js/i18n-he.js'), { mask } = await import('../js/i18n.js');
  const ph = s => (s.match(/⟦\d+⟧/g) || []).sort().join();
  let n = 0;
  for (let a = 0; a <= 100; a += 1.5) for (let b = 0; b < a; b += 1.5) for (const suffix of ['', ' Watch why on the board.']) {
    const { t } = mask(dropLine('Nf3', a, b) + suffix);
    assert.ok(HE[t], `no Hebrew for: ${t}`); assert.equal(ph(HE[t]), ph(t), t); assert.match(HE[t], /[א-ת]/); n++;
  }
  assert.ok(n > 1000);
  // no stale entries
  const { HE_TRUTH } = await import('../js/i18n-he-truth.js');
  const made = new Set();
  for (let a = 0; a <= 100; a += 1.5) for (let b = 0; b < a; b += 1.5) for (const suffix of ['', ' Watch why on the board.']) made.add(mask(dropLine('Nf3', a, b) + suffix).t);
  for (const k of Object.keys(HE_TRUTH).filter(k => k.startsWith('⟦0⟧'))) assert.ok(made.has(k), 'unused key ' + k);
});

test('a capture that also goes after more is not described by what it takes', () => {
  // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.Ng5, White to move again: Nxf7 takes a pawn and forks the queen and the rook
  assert.equal(winningWords('r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5', 'g5f7'), ', winning material');
  assert.ok(takesMore('r1bqkb1r/pppp1ppp/2n2n2/4p1N1/2B1P3/8/PPPP1PPP/RNBQK2R w KQkq - 0 5', 'g5f7'));
  // the queen is taken and a rook attacked besides: the queen is still the news
  assert.ok(!takesMore('6k1/8/5r2/3q4/8/2N5/8/6K1 w - - 0 1', 'c3d5'));
});

test('"What is he threatening?": a piece he can take is a threat also in a lost game, and "Nothing" is said only when nothing is there', () => {
  const at = (moves, line, drop, o = {}) => { const c = new Chess(); for (const s of moves.split(' ')) c.move(s); const nf = nullMoveFen(c.fen()); return directThreat({ nf, line, color: c.turn(), drop, now: atOnce(nf), king: 'g8', ...o }); };
  const G = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Bc4 Bg7 O-O d6 Nc3 Nf6 e5 Ng4 exd6 O-O Bf4 e5 Bg3 Qg5 d7';
  // the pawn on d7 takes the bishop on c8: Black is losing anyway, so it changes the win chance by 2 only
  // (more: the new queen also hits the knight on g4, so the words are "winning material")
  assert.deepEqual(at(G, { t: 'c', v: 761, pv: ['d7c8r', 'a8c8'] }, 2.1).threat, { uci: 'd7c8q', san: 'dxc8=Q', sq: 'c8', piece: 'b', more: true });
  // the engine prefers something else, but the bishop still hangs: no question, never "Nothing"
  assert.deepEqual(at(G, { t: 'c', v: 761, pv: ['c3e4'] }, 2.1), { skip: true });
  assert.equal(at(G, { t: 'c', v: 761, pv: ['c3e4'] }, 2.1, { low: true }).threat.sq, 'c8');
  // a quiet move that would hurt: no question
  assert.deepEqual(at('e4 e5 Nf3 Nc6', { t: 'c', v: -300, pv: ['g8f6'] }, 20), { skip: true });
  // nothing at all
  assert.deepEqual(at('e4 e5 Nf3 Nc6', { t: 'c', v: 0, pv: ['g8f6'] }, 3), { threat: null });
  // a mate in one, whatever the win chance says
  const m = at('f3 e5 g4 a6 a3 a5', { t: 'c', v: -900, pv: ['d8h4'] }, 1); assert.equal(m.threat.san, 'Qh4#'); assert.ok(m.threat.mate);
});
