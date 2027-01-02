// Lane 0 of docs/specs/2026-12-16-game-review.md: labels for every move (labelGame), accuracy, label counts, the book and the opening
// name (js/review.js); tests 1 to 3 of the spec. Real data runs only with CT_BACKUP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { classifyGame, winW } from '../js/core.js';
import { posKey, fnv } from '../js/cards.js';
import { labelGame, labelCounts, accuracy, makeBook, readableEco, openingName, LABV } from '../js/review.js';
import { T as RT } from '../js/reviewtext.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;

// centipawns (white's view) for a white win% (the inverse of winW)
const cp = w => w <= 0 ? -1000 : w >= 100 ? 1000 : Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50) * 1e6) / 1e6;
// A game from `san` with white's win% at every position (wps[i] before ply i; null = the game ended, as the app stores it).
// best[i]: the engine's move at ply i when it is not the played one (uci). second[i]: white win% of a second line there. pv[i]: the first line's
// moves at position i (default: its best move). q[i]: the quick search's move at position i (js/review.js QUICK_DEPTH).
function mk({ san, wps, color = 'w', startFen, best = {}, second = {}, pv = {}, q = {}, deep2 = true }) {
  const c = new Chess(startFen), uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = wps.map((w, i) => {
    if (w === null) return null;
    const b = best[i] || uci[i] || (pv[i] && pv[i][0]);
    const l = [{ t: 'c', v: cp(w), pv: pv[i] || [b] }];
    if (second[i] != null) l.push({ t: 'c', v: cp(second[i]), pv: ['h2h3'] });
    // the deep second line (ev.s2, LABV 4): by default the deep search confirms the stored two lines; deep2: false = not searched yet
    return { b, l, ...(q[i] ? { q: q[i] } : {}), ...(deep2 && l[1] ? { s2: { b, t: { t: 'c', v: l[0].v }, l: { ...l[1] } } } : {}) };
  });
  return { id: 'x', startFen, color, san, uci, clk: [], tc: '600', result: 'loss', ev };
}
// a one-ply game from the start position: a3 (never the engine's move unless `isBest`), white at 60%, losing `L`
const one = (L, o = {}) => mk({ san: ['a3'], wps: [60, 60 - L], best: o.isBest ? {} : { 0: 'h2h3' }, ...o });
const label = (g, o) => labelGame(g, o).map(x => x.label);
const K = fen => posKey(fen);

test('every band at its edges', () => {
  // the played move is not the engine's, so only the loss counts; edges are tried one hair on each side
  const e = 1e-6;
  const cases = [[0.99, 'best'], [1 + e, 'excellent'], [1.99, 'excellent'], [2 + e, 'good'], [4.99, 'good'], [5 + e, 'inaccuracy'],
    [9.99, 'inaccuracy'], [10 + e, 'mistake'], [19.99, 'mistake'], [20 + e, 'blunder']];
  for (const [L, want] of cases) {
    const g = one(L), x = labelGame(g)[0];
    assert.equal(x.label, want, `loss ${L}`);
    assert.ok(Math.abs(x.loss - L) < 1e-3);
  }
  assert.equal(label(one(0, { isBest: true }))[0], 'best'); // the engine's own move
  assert.equal(label(one(7, { isBest: true }))[0], 'best'); // the engine's move is Best even when the line after it is worse than the first guess
  // a move that gains is a loss of 0
  assert.equal(labelGame(mk({ san: ['a3'], wps: [60, 70], best: { 0: 'h2h3' } }))[0].loss, 0);
});

test('Book beats Best, and Book works in the middle of a line', () => {
  const san = ['e4', 'e5', 'Nf3', 'Nc6'], c = new Chess(), fens = [c.fen()];
  for (const s of san) { c.move(s); fens.push(c.fen()); }
  const book = new Set(fens.slice(0, 3).map(K)); // the line is known to the position after 1.e4 e5
  const g = mk({ san, wps: [50, 50, 50, 50, 50] });
  assert.deepEqual(label(g), ['best', 'best', 'best', 'best']); // no book given
  assert.deepEqual(label(g, { book }), ['book', 'book', 'best', 'best']); // Nf3 leaves the book: the position after it is unknown
  // the position before is not enough: both ends must be known
  const g2 = mk({ san, wps: [50, 50, 50, 50, 50] });
  assert.deepEqual(label(g2, { book: new Set([K(fens[0]), K(fens[2])]) }), ['best', 'best', 'best', 'best']);
  // Book needs a loss of 5 or less
  const bad = mk({ san: ['e4'], wps: [50, 43], best: { 0: 'd2d4' } });
  assert.equal(label(bad, { book: new Set([K(fens[0]), K(fens[1])]) })[0], 'inaccuracy');
  const ok = mk({ san: ['e4'], wps: [50, 45.5], best: { 0: 'd2d4' } });
  assert.equal(label(ok, { book: new Set([K(fens[0]), K(fens[1])]) })[0], 'book');
  // and only before ply 30
  const long = mk({ san: Array.from({ length: 32 }, (_, i) => (i % 4 < 2 ? ['Nf3', 'Nf6', 'Ng1', 'Ng8'][i % 4] : ['Nf3', 'Nf6', 'Ng1', 'Ng8'][i % 4])), wps: Array(33).fill(50) });
  const all = { has: () => true };
  const ls = label(long, { book: all });
  assert.equal(ls[29], 'book'); assert.equal(ls[30], 'best');
  // makeBook: his trees' registries and the openings file
  const hash = fnv(K(fens[1]));
  const b = makeBook({ openings: { h: `zzz ${hash}` }, regs: [{ known: new Set([K(fens[2])]) }] });
  assert.ok(b.has(K(fens[1])) && b.has(K(fens[2])) && !b.has(K(fens[3])));
});

test('Forced: the only legal move', () => {
  const startFen = 'R6k/6pp/8/8/8/8/4K3/r7 b - - 0 1';
  assert.equal(new Chess(startFen).moves().length, 1);
  const g = mk({ san: ['Rxa8'], wps: [20, 90], startFen, color: 'b' }); // a loss of 70 for black, but nothing else was possible
  assert.equal(label(g)[0], 'forced');
  const free = mk({ san: ['Rxa8'], wps: [20, 90], startFen: 'R6k/6p1/8/8/8/8/4K3/r7 b - - 0 1', color: 'b' });
  assert.notEqual(label(free)[0], 'forced');
});

test('Miss: only after the opponent lost 10 or more, and with a loss of 10 or more of your own', () => {
  const san = ['e4', 'e5'];
  // white lost 12 (50 to 38), black (the player) then loses 17 (62 to 45): Miss
  const g = mk({ san, wps: [50, 38, 55], color: 'b', best: { 0: 'd2d4', 1: 'd7d5' } });
  assert.deepEqual(label(g), ['mistake', 'miss']); // white's own 12 is a Mistake; the player's 17 is a Miss
  // the opponent lost only 9: an ordinary Mistake
  const g2 = mk({ san, wps: [50, 41, 55], color: 'b', best: { 0: 'd2d4', 1: 'd7d5' } });
  assert.equal(label(g2)[1], 'mistake');
  // his previous move was fine: no Miss
  assert.equal(label(mk({ san, wps: [50, 50, 69], color: 'b', best: { 1: 'd7d5' } }))[1], 'mistake'); // black 50 -> 31 is a loss of 19
  assert.equal(label(mk({ san, wps: [50, 50, 70.5], color: 'b', best: { 1: 'd7d5' } }))[1], 'blunder'); // and 50 -> 29.5 a Blunder, not a Miss
  // a Miss with a loss of 20 or more counts as a blunder, a smaller one does not
  const big = mk({ san, wps: [50, 20, 55], color: 'b', best: { 0: 'd2d4', 1: 'd7d5' } }); // black 80 -> 45 (it had 50 before the gift): loss 35
  assert.equal(label(big)[1], 'miss');
  const c = labelCounts(big);
  assert.equal(c.miss, 1); assert.equal(c.blunders, 1); assert.equal(c.blunder, 0);
  assert.equal(labelCounts(g).blunders, 0);
});

test('Miss is not for a move that throws the game away or drops material', () => {
  // black had 50, was given 62, ends with 20: worse than before the gift, so its own loss says what it is
  assert.equal(label(mk({ san: ['e4', 'e5'], wps: [50, 38, 80], color: 'b', best: { 0: 'd2d4', 1: 'd7d5' } }))[1], 'blunder');
  // white's move gives 25 away (black 50 to 75); black's knight move drops the knight to the pawn, though it leaves black about where it was
  const startFen = '4k3/4n3/8/8/4P3/8/8/4K3 w - - 0 1', san = ['Kd2', 'Nf5'];
  const gift = mk({ san, startFen, wps: [50, 25, 55], color: 'b', best: { 0: 'e4e5', 1: 'e7c6' }, pv: { 2: ['e4f5', 'e8d7'] } });
  assert.equal(label(gift)[1], 'blunder'); // black had 50, was given 75, plays to 45 and loses the knight
  const quiet = mk({ san, startFen, wps: [50, 25, 55], color: 'b', best: { 0: 'e4e5', 1: 'e7c6' }, pv: { 2: ['e1e2', 'e8d7'] } });
  assert.equal(label(quiet)[1], 'miss'); // the same numbers, nothing dropped
});

test('Great: the player\'s moves only, 2 lines with a gap of 20, the engine move, not a check, a winning capture or a recapture', () => {
  const g = (o = {}) => mk({ san: ['e4'], wps: [60, 60], second: { 0: 39.9 }, pv: { 1: ['e7e5', 'g1f3', 'b8c6'] }, ...o });
  assert.equal(label(g())[0], 'great');
  // the line after it is 1 ply: it could still be a Brilliant, so it stays Best and waits for a longer line
  const short = labelGame(g({ pv: { 1: ['e7e5'] } }))[0];
  assert.equal(short.label, 'best'); assert.equal(short.retry, 'line');
  assert.equal(label(g({ q: { 0: 'e2e4' } }))[0], 'great'); // the quick search plays it too: no matter for a Great
  assert.equal(labelGame(g())[0].quick, undefined); // and a Great never waits on it
  assert.equal(label(g({ second: { 0: 46 } }))[0], 'best'); // the second line is only 14 worse
  assert.equal(label(g({ second: { 0: 40.1 } }))[0], 'best'); // 19.9 is not enough
  assert.equal(label(g({ second: {} }))[0], 'best'); // one line
  // LABV 3: "already winning" is the second line's. The best line above 95 does not matter when without the move he has 39.9: Great (before: Best)
  assert.equal(label(g({ wps: [96, 96] }))[0], 'great');
  assert.equal(label(g({ wps: [96, 96], second: { 0: 80 } }))[0], 'best'); // the second line is only 16 worse: no gap of 20 (and he was winning anyway)
  assert.equal(label(g({ color: 'b' }))[0], 'best'); // his move: never Great
  assert.equal(label(g({ wps: [60, 59.5] }))[0], 'great'); // the engine's move with a loss under 2
  assert.equal(label(g({ wps: [60, 57.5] }))[0], 'best'); // the engine's move, but a loss of 2.5: Best, not Great
  assert.equal(label(g({ wps: [60, 59.2], best: { 0: 'd2d4' } }))[0], 'best'); // a loss under 1 but not the engine's move: another move is as good, so not the only one
  // a recapture on the square just taken: Qxd5 after exd5
  const rec = mk({ san: ['e4', 'd5', 'exd5', 'Qxd5'], wps: [50, 50, 50, 50, 50], color: 'b', second: { 3: 71 }, pv: { 4: ['b1c3', 'd5a5', 'd2d4'] } }); // his second line is 21 worse (white 71 = black 29)
  assert.equal(label(rec)[3], 'best');
  // the same second-line gap on a move that is not a recapture is Great
  const notRec = mk({ san: ['e4', 'd5', 'exd5', 'Nf6'], wps: [50, 50, 50, 50, 50], color: 'b', second: { 3: 71 }, pv: { 4: ['f1b5', 'c7c6', 'd5c6'] } });
  assert.equal(label(notRec)[3], 'great');
  // a check evasion with only 2 legal moves is not a Great (the queen on c3 checks the king on a1)
  const two = 'k7/8/8/8/8/2q5/8/K7 w - - 0 1';
  assert.deepEqual(new Chess(two).moves(), ['Ka2', 'Kb1']);
  assert.equal(label(mk({ san: ['Ka2'], wps: [60, 60], startFen: two, second: { 0: 39 }, pv: { 1: ['c3c4', 'a2b1'] } }))[0], 'best');
  // 2 legal moves without a check can be Great (the a-pawn is blocked, the rook on g8 keeps the king off g1 and g2)
  const boxed = 'k5r1/8/8/8/4P3/p7/P7/7K w - - 0 1';
  assert.deepEqual(new Chess(boxed).moves().sort(), ['Kh2', 'e5']);
  assert.equal(label(mk({ san: ['e5'], wps: [60, 60], startFen: boxed, second: { 0: 39 }, pv: { 1: ['a8b7', 'e5e6', 'b7c7'] } }))[0], 'great');
});

test('Brilliant: a real sacrifice, the only good move, missed by the quick search; never a plain trade', () => {
  // Ne4 puts a knight on a square the d5 pawn takes, and nothing takes back: a gift of 3 (the line after it: dxe4, then a king move)
  const startFen = '4k3/8/8/3p4/8/2N5/8/4K3 w - - 0 1';
  const B = (o = {}) => mk({ san: ['Ne4'], wps: [60, 62], startFen, second: { 0: 45 }, q: { 0: 'c3b5' }, pv: { 1: ['d5e4', 'e1d2', 'e8d7'] }, ...o });
  assert.equal(label(B())[0], 'brilliant');
  assert.equal(label(B({ q: { 0: 'c3e4' } }))[0], 'best'); // the quick search plays it: not hard to find (and only 15 better: not Great)
  assert.equal(label(B({ second: { 0: 55 } }))[0], 'best'); // the next best only 5 worse: not the only good move
  // LABV 3: a knight offered where the pawn takes it for nothing and declined in the line (poisoned) is a sacrifice too: Brilliant (before: Great, "not taken")
  assert.equal(label(B({ pv: { 1: ['e8d7', 'e4c5'] }, second: { 0: 39 } }))[0], 'brilliant');
  // a knight on a square nothing attacks is no offer: Nd5 is only the only move (21 better): Great
  assert.equal(label(mk({ san: ['Nd5'], wps: [60, 62], startFen: '4k3/8/8/8/4p3/2N5/8/3RK3 w - - 0 1', second: { 0: 39 }, q: { 0: 'c3b5' }, pv: { 1: ['e8d7', 'd5b4', 'd7c6'] } }))[0], 'great');
  assert.equal(label(B({ wps: [90, 92] }))[0], 'brilliant'); // LABV 3: winning with it (90), but 45 without it: Brilliant (before: not, "above 85")
  assert.equal(label(B({ wps: [99, 99], second: { 0: 88 } }))[0], 'best'); // already winning without it (88, above 85): not Brilliant, and a gap of 11 is no Great
  assert.equal(label(B({ wps: [60, 45] }))[0], 'best'); // the engine's move, but a loss of 15: no Brilliant
  assert.equal(label(B({ wps: [60, 45], best: { 0: 'c3b5' } }))[0], 'mistake');
  assert.equal(label(B({ wps: [60, 62], best: { 0: 'c3b5' } }))[0], 'best'); // not the engine's move: another move is as good, so not the only one
  assert.equal(label(B({ wps: [60, 55], best: { 0: 'c3b5' } }))[0], 'inaccuracy'); // loss 5: not best
  // Qxd8+ Kxd8: a queen trade gives nothing
  const trade = mk({ san: ['Qxd8+'], wps: [60, 62], startFen: '3qk3/8/8/8/8/8/8/3QK3 w - - 0 1', second: { 0: 40 }, q: { 0: 'e1e2' }, pv: { 1: ['e8d8', 'e1e2'] } });
  assert.notEqual(label(trade)[0], 'brilliant');
  // a promotion is never Brilliant
  const promo = mk({ san: ['b8=Q'], wps: [60, 62], startFen: '4k3/1P6/8/3p4/8/8/8/4K3 w - - 0 1', second: { 0: 40 }, q: { 0: 'e1e2' }, pv: { 1: ['e8d7', 'b8b5'] } });
  assert.notEqual(label(promo)[0], 'brilliant');
});

test('a mate is Best, and a game that ends otherwise counts as 50%', () => {
  const mate = mk({ san: ['f3', 'e5', 'g4', 'Qh4#'], wps: [50, 50, 50, 0, null], color: 'b', best: { 2: 'd2d4' } });
  const ls = labelGame(mate);
  assert.equal(ls[3].label, 'best'); assert.equal(ls[3].loss, 0); assert.equal(ls[3].wa, 100);
  assert.equal(ls[2].label, 'blunder'); // g4 lost the game: 50 -> 0
  // stalemate: white was at 90%, the game ends: 50
  const stale = mk({ san: ['Qc7'], wps: [90, null], startFen: 'k7/8/1K6/8/8/8/8/2Q5 w - - 0 1', best: { 0: 'c1c2' } });
  const x = labelGame(stale)[0];
  assert.equal(x.wa, 50); assert.ok(Math.abs(x.loss - (winW(cp(90)) - 50)) < 1e-6);
  assert.equal(x.label, 'blunder'); // 90% thrown away into a stalemate
  // a ply that is not analysed has no label (a game in progress)
  const part = mk({ san: ['e4', 'e5', 'Nf3'], wps: [50, 50, 50, 50] }); part.ev.length = 2;
  assert.deepEqual(label(part), ['best', null, null]);
});

test('counts: every label, and the one blunder number', () => {
  const g = mk({ san: ['e4', 'e5', 'Nf3', 'Nc6'], wps: [50, 50, 50, 25, 25], best: { 2: 'd2d4', 3: 'g8f6' } }); // white loses 25 on Nf3 (the player); black's Nc6 holds
  const c = labelCounts(g);
  assert.equal(c.blunder, 1); assert.equal(c.blunders, 1); assert.equal(c.best, 1 + 0); // e4 is Best
  assert.equal(c.opp.best, 2);
  assert.equal(Object.keys(c).includes('opp'), true);
  assert.ok(LABV >= 1);
});

/* ---- accuracy ---- */
const SAN10 = ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'];
test('accuracy: a perfect game is 100 for both sides', () => {
  const a = accuracy(mk({ san: SAN10, wps: Array(11).fill(50) }));
  assert.equal(a.w, 100); assert.equal(a.b, 100);
  // a side that only gains is 100 too
  const up = accuracy(mk({ san: SAN10, wps: Array.from({ length: 11 }, (_, i) => 50 + 2 * i) }));
  assert.equal(up.w, 100); assert.ok(up.b < 100); // white's win% only rises: white never loses, black always does
});
test('accuracy: one blunder lowers that side only', () => {
  const wps = Array(11).fill(50); for (let i = 6; i <= 10; i++) wps[i] = 80; // black (ply 5, a6) lets white's win% rise by 30 and it stays there
  const a = accuracy(mk({ san: SAN10, wps }));
  assert.equal(a.w, 100); assert.ok(a.b < 90, String(a.b));
});
test('accuracy equals a hand-computed value on a 10-ply fixture', () => {
  // Computed outside the code from the Lichess formulas: window 2 (10 plies), 10 windows of 2 win%s, weight = their population stddev
  // clamped to 0.5..12, acc = 103.1668100711649 e^(-0.04354415386753951 d) - 3.166924740191411 + 1 for a drop d, 100 for none;
  // side = (weighted mean + harmonic mean) / 2.
  const wps = [50, 52, 50, 47, 48, 40, 41, 43, 45, 36, 38];
  const a = accuracy(mk({ san: SAN10, wps }));
  assert.ok(Math.abs(a.w - 79.77478884104141) < 1e-6, String(a.w));
  assert.ok(Math.abs(a.b - 95.43057521278679) < 1e-6, String(a.b));
  assert.equal(a.me, a.w);
  assert.equal(accuracy(mk({ san: SAN10, wps, color: 'b' })).me, a.b);
  // Book and Forced moves score 100 and keep their weight: with every move Book, both sides are 100
  const all = { has: () => true };
  const bk = accuracy(mk({ san: SAN10, wps: [50, 52, 50, 47, 48, 44, 45, 43, 45, 41, 42] }), { book: all });
  assert.equal(bk.w, 100); assert.equal(bk.b, 100);
});

/* ---- the opening name and the openings file ---- */
test('opening name', () => {
  assert.equal(readableEco('Sicilian-Defense-Hyperaccelerated-Dragon-Fianchetto-Variation-3...cxd4-4.Qxd4-Nf6'), 'Sicilian Defense Hyperaccelerated Dragon Fianchetto Variation');
  assert.equal(readableEco('Scandinavian-Defense-2...Nf6'), 'Scandinavian Defense');
  assert.equal(readableEco(''), '');
  const o = read('../data/openings.json');
  assert.ok(o.commit && /CC0/.test(o.src));
  const g = mk({ san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], wps: Array(6).fill(50) });
  assert.match(openingName(g, o), /Ruy Lopez/);
  assert.equal(openingName({ ...g, eco: 'Italian-Game-3...Bc5' }, o), 'Italian Game');
  assert.equal(openingName(mk({ san: ['a3'], wps: [50, 50] }), o), "Anderssen's Opening");
  // the start position and 1.e4 are in the book
  const bk = makeBook({ openings: o }), c = new Chess();
  assert.ok(bk.has(K(c.fen()))); c.move('e4'); assert.ok(bk.has(K(c.fen())));
  c.move('a6'); c.move('a3'); assert.ok(!bk.has(K(c.fen()))); // 1.e4 a6 2.a3 is nobody's opening
});

/* ---- real data ---- */
function realGames() {
  const seed = read('../data/games-seed.json'), map = new Map();
  for (const g of seed) map.set(g.id, g);
  if (BACKUP) for (const g of read(BACKUP).games) if (!map.has(g.id)) map.set(g.id, g);
  return [...map.values()].filter(g => g.ev && g.ev.length > g.san.length);
}
test('real data: the seed games carry current label counts', () => {
  const games = read('../data/games-seed.json').slice(0, 60);
  for (const g of games) { assert.equal(g.labv, LABV); assert.deepEqual(g.lab, JSON.parse(JSON.stringify(labelCounts(g)))); }
});
test('real data: drops of 15 or more are Mistake, Miss or Blunder; Great and Brilliant are rare; counts are stable; one blunder number', { skip: !BACKUP && 'CT_BACKUP not set', timeout: 300000 }, () => {
  const games = realGames(), book = makeBook({ openings: read('../data/openings.json') });
  assert.ok(games.length >= 200, 'games: ' + games.length);
  let mine = 0, great = 0, brilliant = 0, differ = 0;
  for (const g of games) {
    const ls = labelGame(g, { book }), cls = classifyGame(g);
    for (const e of cls.events) if (e.drop >= 15) assert.ok(['mistake', 'miss', 'blunder'].includes(ls[e.ply].label), `${g.id} ply ${e.ply} drop ${e.drop} is ${ls[e.ply].label}`);
    for (const e of ls) { if (!e.label) continue; if (e.color === g.color) { mine++; if (e.label === 'great') great++; } if (e.label === 'brilliant') brilliant++; }
    const c1 = labelCounts(g, { book }), c2 = labelCounts(g, { book });
    assert.deepEqual(c1, c2); // stable across two runs
    // the number the list row shows is the number the review counts: Blunder plus Miss with a loss of 20 or more, his moves
    assert.equal(c1.blunders, ls.filter(e => e.color === g.color && (e.label === 'blunder' || (e.label === 'miss' && e.loss >= 20))).length);
    if (c1.blunders !== cls.counted) differ++;
  }
  console.log(`  ${games.length} games, ${mine} of his moves: Great ${great} (${(great / mine * 100).toFixed(2)}%), Brilliant ${brilliant}, blunder numbers differ from classifyGame in ${differ}`);
  assert.ok(great / mine <= 0.05, 'Great ' + great / mine);
  assert.ok(brilliant / (mine * 2) <= 0.01, 'Brilliant ' + brilliant);
});

// "points" says nothing without "of what", and an exchange sacrifice is Great at a smaller gap than 20: no number is said on a Great move
test('the sentences about only moves say what they measure', () => {
  assert.equal(RT.greatLine, 'The only good move: any other was clearly worse.');
  assert.ok(!/\bpoints or more\b/.test(RT.accuracyHelp), RT.accuracyHelp);
});

/* ---- 2027-01-01: the engine's own move is never a Miss (or worse); stored counts made before are put right when read ---- */
import { engineMove } from '../js/review.js';
import { mendMiss, compactLabels, labelsOf } from '../js/roast.js';
// white lost 12, black answers with the engine's move, and the search of the next position says black has 17 less
const onBest = () => mk({ san: ['e4', 'e5'], wps: [50, 38, 55], color: 'b', best: { 0: 'd2d4' } });

test('the engine\'s own move is never a Miss: it is Best, whatever the next position\'s search says', () => {
  const g = onBest();
  assert.equal(g.ev[1].b, 'e7e5');
  assert.deepEqual(label(g), ['mistake', 'best']);
  assert.ok(labelGame(g)[1].loss >= 10, 'the case a Miss was given in');
  // the same move named only by the first line, and only by ev.b
  for (const ev1 of [{ b: 'a7a6', l: g.ev[1].l }, { b: 'e7e5', l: [{ ...g.ev[1].l[0], pv: ['a7a6'] }] }]) assert.equal(label({ ...g, ev: [g.ev[0], ev1, g.ev[2]] })[1], 'best');
});

test('counts stored with the Miss are put right on read: nothing else changes, and a right document is left alone', () => {
  const g = onBest(), now = labelCounts(g), code = compactLabels(labelsOf(g));
  const old = { ...now, miss: 1, best: 0, blunders: 0 };
  assert.deepEqual(mendMiss(g, old, 'mx'), { lab: now, code });
  assert.equal(mendMiss(g, now, code), null);
  assert.equal(old.miss, 1, 'the stored object is not touched');
  // counts without their codes
  assert.deepEqual(mendMiss({ ...g, ev: g.ev }, old, undefined), { lab: now, code });
  assert.equal(mendMiss(g, now, undefined), null);
  // a Miss on another move stays one
  const real = mk({ san: ['e4', 'e5'], wps: [50, 38, 55], color: 'b', best: { 0: 'd2d4', 1: 'd7d5' } });
  assert.equal(mendMiss(real, labelCounts(real), compactLabels(labelsOf(real))), null);
});

test('real data: in the seed games no Mistake, Miss, Blunder or Inaccuracy is on the engine\'s move, so the coach always has a better move to name', () => {
  const bad = [];
  for (const f of ['../data/games-seed.json', '../data/games-seed-bi-p.json']) for (const g of read(f)) {
    if (!g.labm) continue;
    for (let i = 0; i < g.san.length; i++) if ('imx?'.includes(g.labm[i]) && engineMove(g.ev[i], g.uci[i])) bad.push(`${g.id} ${i}`);
  }
  assert.deepEqual(bad, []);
});
