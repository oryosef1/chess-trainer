// The Skills page's pure part (docs/specs/2026-12-18-skills.md "The Skills page"): js/skillui.js (the number he knows, the trend, the pictures) and the
// weekly points of js/stats.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimate, weakestFirst, trendOf, ratingMoved, spark, miniBoard, momentOf, round10, clockText } from '../js/skillui.js';
import * as SX from '../js/stats.js';

const row = (D, n = 40, se = 40, word = 'level') => ({ D, n, se, z: D / se, word });
const R = { rating: 1714, rows: { openings: row(-26), tactics: row(30, 40, 20), threats: row(-80, 12), calculation: { D: null, n: 3, se: null, z: null, word: 'few' }, positional: row(0, 40, 70), endgames: row(-74, 52, 49, 'below'), time: row(10, 30, 33) },
  conv: { n: 99, won: 79, drew: 4, lost: 16 } };

test('estimate: his rating plus the gap to 10, the band to 10, a word for it; Converting a rate; too few games say so', () => {
  assert.deepEqual(estimate(R, 'endgames'), { id: 'endgames', state: 'rated', rating: 1640, D: -74, se: 50, conf: 'fair', n: 52, word: 'below' });
  assert.equal(estimate(R, 'tactics').rating, 1740); assert.equal(estimate(R, 'tactics').conf, 'firm'); assert.equal(estimate(R, 'positional').conf, 'rough');
  assert.equal(estimate(R, 'threats').state, 'few');           // 12 duels: under 15
  assert.equal(estimate(R, 'calculation').state, 'few');
  const c = estimate(R, 'converting'); assert.equal(c.state, 'rate'); assert.equal(c.rate, 80); assert.equal(c.won, 79);
  assert.equal(estimate({ ...R, conv: { n: 4, won: 4 } }, 'converting').state, 'few');
  assert.equal(estimate({ ...R, rating: null }, 'endgames').state, 'few');
  assert.equal(round10(1644.9), 1640); assert.equal(round10(1645), 1650);
});
test('weakestFirst: by the gap, Converting at his level, "not enough games" last', () => {
  const ids = ['openings', 'tactics', 'threats', 'calculation', 'positional', 'endgames', 'converting', 'time'];
  const ests = Object.fromEntries(ids.map(id => [id, estimate(R, id)]));
  assert.deepEqual(weakestFirst(ids, ests), ['endgames', 'openings', 'positional', 'converting', 'time', 'tactics', 'threats', 'calculation']);
});
test('trendOf: the change from the oldest point 2 to 4 weeks back, to 10; inside the bands it is noise; Converting in points', () => {
  const W = [0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ at: i, rating: 1500 + i * 20, rows: { endgames: i < 3 ? null : { D: -50, se: 40, n: 20 } }, conv: i < 5 ? null : { n: 20, rate: 70 + i, se: 10 } }));
  const t = trendOf(W, 'endgames');
  assert.equal(t.weeks, 4); assert.equal(t.delta, 80); assert.equal(t.noise, false); assert.equal(t.gap, 0);   // 1590 -> 1670 (points 3 and 7)
  assert.deepEqual(t.vals.slice(0, 4), [null, null, null, 1500 + 3 * 20 - 50]);
  assert.equal(trendOf(W, 'tactics').delta, null);
  const c = trendOf(W, 'converting'); assert.equal(c.delta, 2); assert.equal(c.noise, true); assert.equal(c.weeks, 2);
  assert.equal(ratingMoved(W, 4), 80);
  const flat = [0, 1, 2, 3, 4].map(i => ({ at: i, rating: 1600, rows: { time: { D: -20 + (i % 2), se: 30, n: 30 } }, conv: null }));
  assert.equal(trendOf(flat, 'time').delta, 0);
});
test('spark: a line with its last point marked, a flat scale for a small wiggle, nothing for under two points', () => {
  assert.equal(spark([1600]), ''); assert.equal(spark([null, 1600, null]), '');
  const s = spark([1600, null, 1620, 1650]); assert.match(s, /^<svg class="skspark"/); assert.equal((s.match(/M/g) || []).length, 2, 'a gap lifts the pen');
  const y = v => +/ cy="([\d.]+)"/.exec(spark([1600, v], { min: 60 }).split('<circle')[1])[1];
  assert.ok(Math.abs(y(1610) - y(1600)) < 5, 'a 10-point move is a small step');
});
test('miniBoard: 64 squares, every piece, his move and the better one; Black is shown from his side', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const w = miniBoard(fen, 'w', 'e2e4', 'd2d4'), b = miniBoard(fen, 'b', 'e7e5', null);
  assert.equal((w.match(/<rect/g) || []).length, 64); assert.equal((w.match(/<use/g) || []).length, 32);
  assert.match(w, /class="mv"/); assert.match(w, /class="bs"/); assert.ok(!/class="bs" x1/.test(b));
  assert.match(w, /#br" x="0" y="0"/);   // a8 at the top left for White
  assert.match(b, /#wr" x="0" y="0"/);   // h1 at the top left for Black: the board is turned
});
test('momentOf: the move, the better one, the loss and the coach\'s first line', () => {
  const g = { san: ['e4', 'e5', 'Qh5', 'Nc6'], uci: ['e2e4', 'e7e5', 'd1h5', 'b8c6'], color: 'w', clk: [600, 600, 48, 590], tc: '600', ev: [null, null, { b: 'g1f3', l: [] }, null] };
  const m = momentOf(g, 2, null, { loss: 12.4 });
  assert.equal(m.san, 'Qh5'); assert.equal(m.moveNo, 2); assert.equal(m.black, false); assert.equal(m.best, 'Nf3'); assert.equal(m.bestUci, 'g1f3'); assert.equal(m.loss, 12); assert.equal(m.clk, 48);
  assert.match(m.fen, /^rnbqkbnr\/pppp1ppp\/8\/4p3\/4P3\/8\/PPPP1PPP\/RNBQKBNR w/); assert.equal(m.line, '');
  assert.equal(momentOf({ ...g, ev: [null, null, { b: 'd1h5', l: [] }, null] }, 2).best, null, 'the played move was the engine\'s: no better one');
  assert.equal(clockText(48), '0:48'); assert.equal(clockText(95), '1:35');
});
test('skillWeekly: the same window ending now and each week before, with his rating at each point', () => {
  const day = 864e5, now = Date.UTC(2026, 11, 15, 12), mk = (i, rating) => ({ id: 'g' + i, end: Math.round((now - i * day) / 1000), tc: '600', color: 'w', result: 'win', myElo: rating, oppElo: rating, ev: [{}], clk: [1] });
  const save = { games: [mk(1, 1700), mk(10, 1650), mk(25, 1600)], skf: {}, now };
  const W = SX.skillWeekly(save, 6);
  assert.equal(W.length, 6); assert.equal(W[5].at, now); assert.equal(W[4].at, now - 7 * day);
  assert.equal(W[5].rating, 1700); assert.equal(W[0].rating, null);
  assert.ok(W.every(p => Object.values(p.rows).every(r => r === null)), 'no facts: no row has a point'); assert.equal(W[5].conv, null);
});
