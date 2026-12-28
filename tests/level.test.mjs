// What a beginner's level changes besides the coach (js/level.js): where the drills start and how fast they move.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drillStart, nextDrillRating, nearEnough, askThreat, NOTHING_ASK, missRun, EASIER, TAKE_TIME, DRILL_MIN } from '../js/level.js';
import { atOnce } from '../js/weakbot.js';
import { Chess } from '../lib/chess.js';
import { PLAYED_TEXT } from '../js/played.js';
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
  assert.equal(app.match(/return drillRating\(D, 1[24]00(, true)?\);/g).length, 4);
  assert.equal(app.match(/return drillRating\(D, 1[24]00, true\);/g).length, 3, 'the three with easy questions of their own');
  assert.equal(app.match(/nextDrillRating\(drillRate, knownLevel\(\)/g).length, 4);
  assert.match(app, /if \(!D\.games\) D\.rating = drillStart\(knownLevel\(\), own \? null : S\.meta\.puz, usual\)/);
});

test('a beginner\'s verdict: a move that keeps the win or loses little counts; never a lost win or a missed mate', () => {
  assert.equal(nearEnough(440, { best: 83, tried: 76 }), 'wins');       // +3.1 where +4.4 was there
  assert.equal(nearEnough(440, { best: 67, tried: 59 }), 'fine');
  assert.equal(nearEnough(440, { best: 72, tried: 59 }), null, 'the win is gone');
  assert.equal(nearEnough(440, { best: 78, tried: 68 }), 'fine');
  assert.equal(nearEnough(440, { best: 75, tried: 50 }), null);
  assert.equal(nearEnough(440, { best: 40, tried: 25 }), null);
  assert.equal(nearEnough(440, { best: 100, tried: 90, bestMate: true }), null, 'the mate is missed');
  assert.equal(nearEnough(440, { best: 100, tried: 100, bestMate: true, triedMate: true }), 'wins');
  for (const level of [1000, 1100, 1800, null]) assert.equal(nearEnough(level, { best: 83, tried: 82 }), null);
});

test('the app: puzzles, the punish drill, refutations and Rush pass such a move and say what was better', () => {
  assert.equal(app.match(/judgeNow\([^\n]*ease: true/g).length, 3);
  assert.match(app, /search: engine\.search, ease: true/);
  assert.match(app, /punNear\(lines, listed\.win\)/);
  assert.match(app, /passedSay\(j, san, theirs\)/);
  const he = readFileSync(new URL('../js/i18n-he-level.js', import.meta.url), 'utf8');
  for (const f of [PLAYED_TEXT.nearWins, PLAYED_TEXT.nearFine]) assert.ok(he.includes(f('⟦0⟧', '⟦1⟧')), f('a', 'b'));
});

test('"What is he threatening?": a beginner is asked for every threat and seldom when there is none', () => {
  let i = 0; const rnd = () => (i++ % 100) / 100;
  assert.ok(askThreat(440, { sq: 'd2' }, () => 0.99));
  let none = 0; for (let k = 0; k < 100; k++) if (askThreat(440, null, rnd)) none++;
  assert.equal(none, 10);
  // with a threat in one move of five, most questions have one
  assert.ok(0.2 / (0.2 + 0.8 * NOTHING_ASK) > 0.6);
  for (const level of [1300, null]) assert.ok(askThreat(level, null, () => 0.99), 'as before');
});

test('what he has at once: a piece to take and a mate in one, read off the board', () => {
  assert.equal(atOnce('4k3/8/8/3n4/8/8/3Q4/4K3 w - - 0 1').takes[0].to, 'd5');
  assert.equal(atOnce('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1').mate.san, 'Rd8#');
  assert.deepEqual(atOnce(new Chess().fen()), { takes: [], mate: null });
});

test('the app asks by it, and looks at every move of a beginner', () => {
  assert.match(app, /if \(!askThreat\(knownLevel\(\), threat\)\) return;/);
  assert.match(app, /isLow\(knownLevel\(\)\) \|\| last\.capture \|\| last\.check \|\| Math\.random\(\) < 0\.25/);
  assert.match(app, /also\.includes\(sq\)/);
});

test('five misses in a row: a beginner gets an easier question next, with one sentence that is true of it', () => {
  const q = [900, 880, 860, 840, 820, 800, 950, 600, 700].map(r => ({ r })), rate = x => x.r;
  const m = missRun(440);
  for (let k = 0; k < 4; k++) m.answered(false, 900 - k * 20);
  assert.equal(m.ease(q, 4, rate), '', 'four are not five');
  m.answered(false, 820);
  assert.equal(m.ease(q, 5, rate), EASIER);
  assert.equal(q[5].r, 600);
  assert.equal(m.ease(q, 6, rate), '', 'said once');
  for (let k = 0; k < 5; k++) m.answered(false, 500);
  assert.equal(m.ease(q, 6, rate), TAKE_TIME, 'nothing easier is left: it is not called easier');
  const r = missRun(440);
  for (const ok of [false, false, true, false, false, false, false]) r.answered(ok, 900);
  assert.ok(!r.due(), 'a right answer ends the run');
  const high = missRun(1500);
  for (let k = 0; k < 9; k++) high.answered(false, 900);
  assert.equal(high.ease(q, 0, rate), '');
  const again = [{ r: 900 }, { r: 400, replay: true }], a = missRun(440);
  for (let k = 0; k < 5; k++) a.answered(false, 900);
  a.ease(again, 0, rate);
  assert.equal(again[0].r, 900, 'a missed one waiting to be asked again stays at the end');
});

test('the app: puzzles and the four drills count the misses and say it, in Hebrew too', () => {
  assert.equal(app.match(/misses\.ease\(/g).length, 5);
  assert.equal(app.match(/misses\.answered\(/g).length, 5);
  assert.equal(app.match(/sayRun\(note\);/g).length, 5);
  const he = readFileSync(new URL('../js/i18n-he-level.js', import.meta.url), 'utf8');
  for (const s of [EASIER, TAKE_TIME]) assert.ok(he.includes(`'${s}':`), s);
});
