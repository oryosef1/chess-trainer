// What a beginner's level changes besides the coach (js/level.js): where the drills start and how fast they move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drillStart, nextDrillRating, DRILL_MIN } from '../js/level.js';
import { drillRate, pzPick, puzzleItem } from '../js/bc.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

test('a new drill starts at the puzzle rating, else the imported rating; above 1200 and unknown it starts as before', () => {
  assert.equal(drillStart(440, null, 1400), 450);
  assert.equal(drillStart(440, { games: 12, rating: 720 }, 1400), 700);
  assert.equal(drillStart(440, { games: 3, rating: 720 }, 1200), 450);
  assert.equal(drillStart(200, null, 1200), DRILL_MIN);
  assert.equal(drillStart(1100, { games: 30, rating: 1800 }, 1400), 1400, 'never above the usual start');
  for (const usual of [1200, 1400]) { assert.equal(drillStart(1300, { games: 30, rating: 900 }, usual), usual); assert.equal(drillStart(null, null, usual), usual); }
});

test('the steps: double for the first twelve answers of a beginner, unchanged above 1200', () => {
  for (const games of [0, 5, 20, 40]) for (const ok of [true, false]) assert.equal(nextDrillRating(drillRate, 1600, { rating: 1400, games }, 1500, ok), drillRate(1400, games, 1500, ok));
  // 7 wrong of 10 on hand-made items (rated about 1250) from the old start: it falls well below where small steps left it
  const run = (level, start) => { const D = { rating: start, games: 0 }; for (const ok of [false, false, true, false, false, true, false, false, true, false]) { D.rating = nextDrillRating(drillRate, level, D, 1250, ok); D.games++; } return D.rating; };
  assert.ok(run(450, 450) === DRILL_MIN, String(run(450, 450)));
  assert.ok(run(450, 1400) < run(null, 1400) - 40, `${run(450, 1400)} ${run(null, 1400)}`);
  // a right answer on an item whose scale starts far above him lifts him one double step, not more
  assert.equal(nextDrillRating(drillRate, 450, { rating: 450, games: 0 }, 1250, true), 490);
  // a puzzle's rating is measured, so it counts as it is
  assert.equal(nextDrillRating(drillRate, 450, { rating: 450, games: 20 }, 900, true, 1, true), drillRate(450, 20, 900, true));
});

test('"Is it safe?" has puzzle items near a beginner; others keep the floor of 1300', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const row = id => ({ id, fen, moves: ['f3g5', 'd8g5'], rating: 620, themes: ['hangingPiece'] });
  const pool = [row('easy')];
  assert.equal(pzPick(pool, 1, { target: 450 }).length, 0);
  assert.equal(pzPick(pool, 1, { target: 450, min: 400 }).length, 1);
  assert.equal(puzzleItem(pool[0]), null);
  assert.equal(puzzleItem(pool[0], 400).pid, 'easy');
});

test('the app: all four drills start and move by js/level.js', () => {
  assert.equal(app.match(/return drillRating\(D, 1[24]00\);/g).length, 4);
  assert.equal(app.match(/nextDrillRating\(drillRate, knownLevel\(\)/g).length, 4);
  assert.match(app, /if \(!D\.games\) D\.rating = drillStart\(knownLevel\(\), S\.meta\.puz, usual\)/);
});
