// Accuracy (js/review.js accuracy(), 2026-12-18) on real games, no network: tests/fixtures/acc-games.json, made by
// `node tools/acc_eval.mjs --cache DIR --fixture 15` (held-out games with chess.com's numbers and the evaluations the app stores, the
// a reference game searched deeper, and the error of the app's formula (Lichess's) measured on all the held-out games).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accuracy, makeBook, keyMovesFound, labelGame } from '../js/review.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const F = read('./fixtures/acc-games.json'), book = makeBook({ openings: read('../data/openings.json') });
const appGame = x => ({ id: x.id, color: x.color || 'w', startFen: x.startFen, san: x.san, uci: x.uci, ev: x.ev, clk: [], tc: x.tc || '600' });

// The reference game (Black lost): searched deep (1.5M nodes a position, as the app's deeper check). Every candidate that brought Black to 80
// failed another test (tools/acc_eval.mjs, the builder's report of 2026-12-18): the deep search finds three real mistakes of his (7...Nf6,
// 15...Ne5, 16...Rad8) and the engine's own moves after them. Measured: White 99.1, Black 90.0.
test('the reference game: White (no mistake) at 97 or more, Black between 88 and 92', () => {
  const a = accuracy(appGame({ ...F.sanity, color: 'b' }), { book });
  assert.ok(a.w >= 97, `White ${a.w.toFixed(1)}`);
  assert.ok(a.b >= 88 && a.b <= 92, `Black ${a.b.toFixed(1)}`);
});

// One move's accuracy, worked out by hand from the formula for a drop of d win% points: 103.1668100711649 e^(-0.04354415386753951 d)
// - 3.166924740191411 + 1. d = 5: e^(-0.21772) = 0.804343, 103.16681 x 0.804343 = 82.9815, minus 2.16692 = 80.8146; d = 15: 51.5208;
// d = 30: 25.7720. A 2-ply game where White's one move drops d and Black's keeps it: White's accuracy is that one move's (its weighted mean
// and its harmonic mean are both the one value).
const cpOfWin = w => Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50) * 1e6) / 1e6; // the inverse of the app's win% curve
const oneMove = d => ({ id: 'd' + d, color: 'w', san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], clk: [], tc: '600',
  ev: [50, 50 - d, 50 - d].map((w, i) => ({ b: ['e2e4', 'e7e5', 'g1f3'][i], l: [{ t: 'c', v: cpOfWin(w), pv: [['e2e4', 'e7e5', 'g1f3'][i]] }] })) });
test('one move\'s accuracy for a drop of 5, 15 and 30 win% points, worked out by hand', () => {
  for (const [d, want] of [[5, 80.8146], [15, 51.5208], [30, 25.7720]]) {
    const a = accuracy(oneMove(d));
    assert.ok(Math.abs(a.w - want) < 1e-3, `drop ${d}: ${a.w}`);
    assert.equal(a.b, 100);
  }
});

test('a game with no mistakes stays at 95 or more', () => {
  // the moves of the reference game with every position near equal: each move gives away at most about 1% (wobbles of 4 to 12 centipawns)
  const s = F.sanity, ev = s.ev.map((e, i) => e === null ? null : { b: s.uci[i] || null, l: [{ t: 'c', v: [20, 32, 24, 12, 28, 16][i % 6], pv: [s.uci[i] || 'a2a3'] }] });
  const a = accuracy(appGame({ ...s, ev, color: 'w' }), { book });
  assert.ok(a.w >= 95 && a.b >= 95, JSON.stringify(a));
});

test('15 held-out games: the error against chess.com is the one measured on all held-out games, and the higher accuracy won the games decided on the board', () => {
  const rows = [], dec = [];
  for (const x of F.games) {
    const a = accuracy(appGame(x), { book });
    for (const c of ['w', 'b']) rows.push(a[c] - x.acc[c]);
    if (x.result !== '1/2-1/2' && !/time|abandon/i.test(x.term)) dec.push((a.w > a.b) === (x.result === '1-0')); // decided on the board
  }
  const mae = rows.reduce((s, e) => s + Math.abs(e), 0) / rows.length;
  assert.equal(F.games.length, 15);
  // 30 sides drawn from the held-out games: their mean error stays within two standard errors of the mean measured on all of them
  const bound = F.heldOut.app.mae + 2 * F.heldOut.app.sdAbs / Math.sqrt(rows.length);
  assert.ok(mae <= bound, `MAE ${mae.toFixed(2)} on these 15, ${F.heldOut.app.mae} on all ${F.heldOut.games} held-out games (bound ${bound.toFixed(2)})`);
  // on all held-out games the higher accuracy won 98.5% of the games decided on the board; here one of 14 is the exception (127388412223:
  // Black won by resignation, 51.1 against White's 53.5)
  assert.ok(dec.length >= 12 && dec.filter(x => !x).length <= 1, `${dec.filter(Boolean).length} of ${dec.length}`);
});

test('only moves found: his positions where the best line is 10 or more better than the second, and how many he played', () => {
  const line = (v, pv) => ({ t: 'c', v, pv: [pv] });
  // 1.e4 e5 2.Nf3 Nc6 3.Bb5: his (White's) moves at plies 0, 2, 4. Ply 0: the second line is 1 worse (no only move). Ply 2: an only move he
  // plays (Nf3). Ply 4: an only move (d4) he misses with Bb5, which loses 13.
  const g = { id: 'k', color: 'w', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], uci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'], clk: [], tc: '600',
    ev: [{ b: 'e2e4', l: [line(30, 'e2e4'), line(25, 'd2d4')] }, { b: 'e7e5', l: [line(30, 'e7e5')] },
      { b: 'g1f3', l: [line(30, 'g1f3'), line(-120, 'f1c4')] }, { b: 'b8c6', l: [line(30, 'b8c6')] },
      { b: 'd2d4', l: [line(30, 'd2d4'), line(-120, 'f1b5')] }, { b: 'a7a6', l: [line(-120, 'a7a6')] }] };
  assert.deepEqual(keyMovesFound(g, labelGame(g)), { found: 1, of: 2 });
  assert.deepEqual(keyMovesFound({ ...g, color: 'b' }, labelGame({ ...g, color: 'b' })), { found: 0, of: 0 }); // his opponent's positions have one line
});
