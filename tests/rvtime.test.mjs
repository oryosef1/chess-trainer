// The review's clocks (js/rvtime.js): the clock of a side after n plies, the time of a move, the numbers of the time card, the texts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { clockAt, spentAt, timeStats, clockText, spentText, spentTone, hasClocks, baseOf } from '../js/rvtime.js';

const g = { tc: '600+5', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'], clk: [598, 599, 590, 596, 570, 590] };
test('the clock after n plies: its last stored one, the start time before its first move', () => {
  assert.equal(clockAt(g, 'w', 0), 600); assert.equal(clockAt(g, 'b', 1), 600);
  assert.equal(clockAt(g, 'w', 3), 590); assert.equal(clockAt(g, 'b', 4), 596); assert.equal(clockAt(g, 'w', 6), 570);
});
test('the time of a move is the clock before it plus the increment less the clock after; the first move counts from the start time', () => {
  assert.equal(spentAt(g, 0), 7); assert.equal(spentAt(g, 2), 13); assert.equal(spentAt(g, 4), 25); assert.equal(spentAt(g, 5), 11);
  assert.equal(spentAt({ ...g, clk: [] }, 0), null);
});
test('time stats: the average, the longest think and the clock at the end', () => {
  const w = timeStats(g, 'w'); assert.equal(w.n, 3); assert.equal(w.longest.ply, 4); assert.equal(w.longest.s, 25); assert.equal(w.left, 570); assert.ok(Math.abs(w.avg - 15) < 1e-9);
  assert.equal(timeStats({ ...g, clk: [] }, 'w').avg, null);
});
test('texts: a clock, a move time (Hebrew too), the tone of the pill', () => {
  assert.equal(clockText(594.2), '9:54'); assert.equal(clockText(7.44), '0:07.4'); assert.equal(clockText(3723), '1:02:03');
  assert.equal(spentText(4), '4s'); assert.equal(spentText(0.2), '<1s'); assert.equal(spentText(75), '1:15'); assert.equal(spentText(4, true), '4 שנ׳');
  assert.equal(spentTone(40, 300), 'long'); assert.equal(spentTone(5, 40), 'trouble'); assert.equal(spentTone(5, 300), ''); assert.equal(spentTone(40, 30), 'trouble');
  assert.equal(hasClocks(g), true); assert.equal(hasClocks({ clk: [] }), false); assert.equal(baseOf('1/86400'), null);
});
test('the review.css and rvtime.js are in the shell and the page', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(sw, /css\/review\.css/); assert.match(sw, /js\/rvtime\.js/); assert.match(html, /css\/review\.css/); assert.match(html, /js\/rvtime\.js/);
});
