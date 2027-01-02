// The opening fixer's rules (docs/specs/2027-01-02-opening-fixer.md), on made-up games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { posKey } from '../js/cards.js';
import * as F from '../js/openfix.js';

const NOW = Date.parse('2027-01-02T12:00:00Z'), DAY = 86400000;
let n = 0;
const game = (moves, { color = 'w', days = 1, id } = {}) => ({ id: id || `g${++n}`, color, san: moves.split(' '), end: Math.round((NOW - days * DAY - n * 1000) / 1000) });
const chessAt = moves => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); return c; };
const uci = (moves, san) => { const m = chessAt(moves).move(san); return m.from + m.to + (m.promotion || ''); };
const pos = moves => posKey(chessAt(moves).fen());
// a check of the position after `moves`: centipawns for the player, by SAN; best: the first
const checks = (...list) => Object.fromEntries(list.map(([moves, cp, d = 18, ln]) => [F.posHash(pos(moves)), { at: 1, d, b: uci(moves, Object.keys(cp)[0]), w: Object.fromEntries(Object.entries(cp).map(([s, v]) => [uci(moves, s), v])), pv: {}, ...(ln ? { ln } : {}) }]));
const tree = (side, ...lines) => ({ key: side, side, P: lines.map((moves, i) => ({ id: `${side}${i}`, moves })) });
const run = (games, opts = {}) => F.faults(F.collect(games), { book: F.bookOf(opts.trees || []), checks: opts.checks || {}, now: NOW });

const AT = 'e4 e5 Nf3 Nc6';           // White to move
const BADCP = { Bc4: 30, Nc3: 20, Qe2: -100 };

test('two games with a costly move there are a fault; one is not', () => {
  const c = checks([AT, BADCP]);
  assert.equal(run([game(`${AT} Qe2`)], { checks: c }).length, 0);
  const f = run([game(`${AT} Qe2 Nf6`), game(`${AT} Qe2 d6`)], { checks: c });
  assert.equal(f.length, 1);
  assert.equal(f[0].kind, 'b');
  assert.equal(f[0].right.san, 'Bc4');
  assert.equal(f[0].n, 2);
  assert.equal(f[0].bad, 2);
  assert.deepEqual(f[0].path, AT.split(' '));
});

test('a good move is never blamed, however often it is played', () => {
  const games = Array.from({ length: 12 }, () => game(`${AT} Nc3`));
  assert.equal(run(games, { checks: checks([AT, BADCP]) }).length, 0);
});

test('nothing is shown before a check, or after one that was too shallow', () => {
  const games = [game(`${AT} Qe2`), game(`${AT} Qe2`)];
  assert.equal(run(games).length, 0);
  assert.equal(run(games, { checks: checks([AT, BADCP, 13]) }).length, 0);
});

test('move orders that reach one position are one fault', () => {
  const at = 'd4 d5 c4 e6'; // White to move after 1.d4 d5 2.c4 e6, and after 1.c4 e6 2.d4 d5
  assert.equal(pos(at), pos('c4 e6 d4 d5'));
  const c = checks([at, { Nc3: 30, Nf3: 20, Qd3: -90 }]);
  const f = run([game(`${at} Qd3`), game('c4 e6 d4 d5 Qd3')], { checks: c });
  assert.equal(f.length, 1);
  assert.equal(f[0].n, 2);
});

test('three different wrong moves in one position are one fault', () => {
  const c = checks([AT, { Bc4: 30, Qe2: -100, a3: -80, h4: -110 }]);
  const f = run(['Qe2', 'a3', 'h4'].map(m => game(`${AT} ${m}`)), { checks: c });
  assert.equal(f.length, 1);
  assert.equal(f[0].distinct, 3);
  assert.equal(f[0].n, 3);
});

test('a move of his lines that was forgotten is a fault after one game', () => {
  const trees = [tree('w', `${AT} Bc4`)];
  const f = run([game(`${AT} Qe2`)], { trees, checks: checks([AT, BADCP]) });
  assert.equal(f.length, 1);
  assert.equal(f[0].kind, 'a');
  assert.equal(f[0].right.san, 'Bc4');
});

test('a gambit he chose is not blamed for its price, and a better move than it is no mistake', () => {
  const trees = [tree('w', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4')], at = 'e4 e5 Nf3 Nc6 Bc4 Bc5';
  const c = checks([at, { c3: 40, d3: 35, b4: -60, Qe2: -150 }]);
  assert.equal(run([game(`${at} b4`), game(`${at} b4`), game(`${at} b4`)], { trees, checks: c }).length, 0);
  assert.equal(run([game(`${at} d3`), game(`${at} d3`), game(`${at} c3`)], { trees, checks: c }).length, 0, 'measured against b4, never against the best');
  const f = run([game(`${at} Qe2`)], { trees, checks: c });
  assert.equal(f[0].right.san, 'b4');
});

const LATER = 'e4 e5 Nf3 Nc6 Bc4 Bc5'; // White's 4th move: past the first three

test('a smaller loss counts only when it comes back five times', () => {
  const c = checks([LATER, { c3: 30, d3: 20, Qe2: -30 }]); // about 5.5 points
  const games = k => Array.from({ length: k }, () => game(`${LATER} Qe2`));
  assert.equal(run(games(4), { checks: c }).length, 0);
  assert.equal(run(games(5), { checks: c }).length, 1);
});

test('a small loss in the first three moves of a side is a choice of opening, never a mistake', () => {
  const c = checks([AT, { Bc4: 30, Nc3: 20, d3: -30 }], ['e4', { e5: -30, g6: -80 }]); // about 5.5 and 4.6 points
  assert.equal(run(Array.from({ length: 8 }, () => game(`${AT} d3`)), { checks: c }).length, 0, 'White, 3rd move');
  assert.equal(run(Array.from({ length: 8 }, () => game('e4 g6', { color: 'b' })), { checks: c }).length, 0, 'Black, 1st move');
  assert.equal(run([game(`${AT} Qe2`), game(`${AT} Qe2`)], { checks: checks([AT, BADCP]) }).length, 1, 'a loss of 7 or more is still one');
});

test('the move he plays most of the wrong ones is the one the lesson starts from', () => {
  const c = checks([AT, { Bc4: 30, Nc3: 20, Qe2: -100, a3: -120 }]);
  const f = run([...['Qe2', 'Qe2', 'a3'].map(m => game(`${AT} ${m}`)), ...Array.from({ length: 4 }, () => game(`${AT} Nc3`))], { checks: c })[0];
  assert.deepEqual([f.usual.san, f.usual.n], ['Qe2', 2], 'Nc3 is played more, but it is good');
});

test('old games weigh less, and a fault is gone once the two newest visits were right', () => {
  assert.equal(F.weightOf(NOW / 1000, NOW), 1);
  assert.equal(F.weightOf((NOW - 21 * DAY) / 1000, NOW), 0.5);
  assert.equal(F.weightOf((NOW - 42 * DAY) / 1000, NOW), 0.25);
  assert.equal(F.weightOf((NOW - 500 * DAY) / 1000, NOW), 0.02);
  const c = checks([AT, BADCP]);
  const bad = [game(`${AT} Qe2`, { days: 60 }), game(`${AT} Qe2`, { days: 61 })];
  assert.equal(run([...bad, game(`${AT} Bc4`, { days: 2 }), game(`${AT} Bc4`, { days: 3 })], { checks: c }).length, 0);
  assert.equal(run([...bad, game(`${AT} Bc4`, { days: 2 })], { checks: c }).length, 1);
  const fresh = run(bad.map(g => ({ ...g, end: (NOW - DAY) / 1000 })), { checks: c })[0], old = run(bad.map(g => ({ ...g, end: (NOW - 200 * DAY) / 1000 })), { checks: c })[0];
  assert.ok(fresh.score > old.score * 1.9);
});

test('a way he has stopped playing is not taught: the last 10 games never chose it', () => {
  const at = 'e4 d5 exd5 Nf6'; // 5.Nf6 in a line he no longer plays: Black to move after 1.e4 is where he turned away
  const c = checks(['e4 d5 exd5', { Nf6: 0, Qxd5: 10, c6: -200 }]);
  const old = [1, 2].map(i => game('e4 d5 exd5 c6', { color: 'b', days: 30 + i }));
  const since = k => Array.from({ length: k }, (_, i) => game('e4 c5 Nf3', { color: 'b', days: 1 + i }));
  assert.equal(run([...old, ...since(10)], { checks: c }).length, 0);
  assert.equal(run([...old, ...since(9)], { checks: c }).length, 1, 'nine games are too few to say so');
  assert.equal(run([...old, ...since(10), game(at, { color: 'b', days: 0 })], { checks: c }).length, 1, 'he plays it again');
});

test('one game counts for at most 12 points, and what went wrong in two games comes before a single one', () => {
  const other = 'd4 d5';
  const trees = [tree('w', `${AT} Bc4`, `${other} c4`)];
  const c = checks([AT, { Bc4: 30, Nc3: 20, Qe2: -150 }], [other, { c4: 30, a3: -900 }]); // about 16 and 46 points
  const f = run([game(`${other} a3`), game(`${AT} Qe2`, { days: 2 }), game(`${AT} Qe2`, { days: 3 })], { trees, checks: c });
  assert.deepEqual(f.map(x => x.right.san), ['Bc4', 'c4']);
  assert.ok(f[1].score <= 12 && f[0].score <= 24, String([f[0].score, f[1].score]));
});

test('a record without the lines is no check: it is made again', () => {
  const c = checks([AT, BADCP]);
  for (const r of Object.values(c)) delete r.pv;
  assert.equal(run([game(`${AT} Qe2`), game(`${AT} Qe2`)], { checks: c }).length, 0);
  assert.equal(F.checkOf(c, pos(AT)), null);
});

test('the dearest fault comes first', () => {
  const other = 'd4 d5';
  const c = checks([AT, BADCP], [other, { c4: 30, a3: -400 }]);
  const f = run([game(`${AT} Qe2`), game(`${AT} Qe2`), game(`${other} a3`), game(`${other} a3`)], { checks: c });
  assert.deepEqual(f.map(x => x.right.san), ['c4', 'Bc4']);
});

test('a move he already plays is preferred over a slightly better stranger, within 0.30 pawns', () => {
  const games = [game(`${AT} Qe2`), game(`${AT} Qe2`), game(`${AT} Nc3`)];
  assert.equal(run(games, { checks: checks([AT, { Bc4: 30, Nc3: 10, Qe2: -100 }]) })[0].right.san, 'Nc3');
  assert.equal(run(games, { checks: checks([AT, { Bc4: 60, Nc3: 10, Qe2: -100 }]) })[0].right.san, 'Bc4');
  // a move known from his other lines (3.Nc3 in another order) counts as known
  const trees = [tree('w', 'e4 e5 Nc3 Nc6 Nf3')];
  assert.equal(run(games.slice(0, 2), { trees, checks: checks([AT, { Bc4: 30, Nc3: 15, Qe2: -100 }]) })[0].right.san, 'Nc3');
});

test('black: the player is judged from Black\'s side', () => {
  const at = 'e4 c6 d4 d5 e5';
  const c = checks([at, { Bf5: -20, e6: -120, c5: -40 }]);
  const f = run([game(`${at} e6`, { color: 'b' }), game(`${at} e6`, { color: 'b' })], { checks: c });
  assert.equal(f[0].right.san, 'Bf5');
  assert.equal(f[0].color, 'b');
});

test('what to check: suspects by the stored evaluations, and only what is not checked yet', () => {
  const ev = cp => ({ l: [{ t: 'c', v: cp, pv: ['a1a1'] }] });
  const withEv = (moves, before, after) => { const g = game(moves); const p = moves.split(' ').length - 1; g.ev = Array.from({ length: p + 2 }, () => ev(before)); g.ev[p + 1] = ev(after); return g; };
  const games = [withEv(`${AT} Qe2`, 30, -100), withEv(`${AT} Qe2`, 30, -100), withEv('d4 d5 c4', 30, 30)];
  const opts = { book: F.bookOf([]), checks: {}, now: NOW };
  const c = F.candidates(F.collect(games), opts);
  assert.equal(c.length, 1);
  assert.equal(c[0].pos, pos(AT));
  assert.deepEqual(c[0].moves, [uci(AT, 'Qe2')]);
  assert.equal(F.candidates(F.collect(games), { ...opts, checks: checks([AT, { Qe2: -100, Bc4: 30 }, 18, `${uci(AT, 'Bc4')} x`]) }).length, 0, 'nothing is searched twice');
  const more = F.candidates(F.collect([...games, withEv(`${AT} a3`, 30, -100)]), { ...opts, checks: checks([AT, { Qe2: -100, Bc4: 30 }]) });
  assert.deepEqual(more[0].moves, [uci(AT, 'a3')], 'only the new move');
});

test('did it help: games after the fix that reach the position', () => {
  const c = checks([AT, BADCP]), book = F.bookOf([]);
  const games = [game(`${AT} Bc4`, { days: 1 }), game(`${AT} Nc3`, { days: 2 }), game(`${AT} Qe2`, { days: 30 })];
  const x = F.collect(games).get(pos(AT)), fix = { at: NOW - 10 * DAY, uci: uci(AT, 'Bc4'), san: 'Bc4' };
  let s = F.since(fix, x, { book, checks: c });
  assert.deepEqual([s.right, s.total, s.lastWrong], [2, 2, false]);
  assert.ok(F.isDone(fix, s));
  const bad = F.collect([...games, game(`${AT} Qe2`, { days: 0 })]).get(pos(AT));
  s = F.since(fix, bad, { book, checks: c });
  assert.deepEqual([s.right, s.total, s.lastWrong], [2, 3, true]);
  assert.ok(!F.isDone(fix, s));
});

test('the Nth time in this position', () => {
  const games = [game(`${AT} Qe2`, { id: 'a', days: 5 }), game(`${AT} Qe2`, { id: 'b', days: 3 }), game(`${AT} Bc4`, { id: 'c', days: 2 }), game(`${AT} Qe2`, { id: 'd', days: 1 })];
  const f = run(games, { checks: checks([AT, BADCP]) })[0];
  assert.equal(F.timesHere(f, 'd'), 3);
  assert.equal(F.timesHere(f, 'a'), 1);
  assert.equal(F.timesHere(f, 'c'), 0);
});

test('a first choice that is not the learned one: said from 15 games, when it scores badly', () => {
  const book = F.bookOf([tree('b', 'e4 c6')]);
  const learned = (color, p) => (color === 'b' && p === pos('e4') ? { sans: new Set(['c6']), name: 'Caro-Kann' } : null);
  const games = (other, mine, score) => [...Array.from({ length: other }, () => ({ ...game('e4 e5', { color: 'b' }), res: score })), ...Array.from({ length: mine }, () => ({ ...game('e4 c6', { color: 'b', days: 2 }), res: 1 }))];
  const opts = { book, learned, scoreOf: g => g.res };
  const c = F.choices(games(9, 11, 0), opts);
  assert.equal(c.length, 1);
  assert.deepEqual([c[0].n, c[0].of, c[0].name, c[0].first], [9, 20, 'Caro-Kann', 'e4']);
  assert.equal(F.choices(games(5, 9, 0), opts).length, 0, 'under 15 games');
  assert.equal(F.choices(games(9, 11, 1), opts).length, 0, 'it scores well');
  assert.equal(F.choices(games(5, 15, 0), opts).length, 0, 'under 30%');
});

test('a game from another start is not read', () => {
  assert.equal(F.visitsOf({ color: 'w', san: ['Kd2'], startFen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1' }).length, 0);
});

test('not worth teaching: right the last two times, or one slip in four visits or more', () => {
  const c = checks([AT, BADCP]), trees = [tree('w', `${AT} Bc4`)];
  const at = (san, days) => game(`${AT} ${san}`, { days });
  // wrong twice, then right twice: learned
  assert.equal(run([at('Bc4', 1), at('Bc4', 2), at('Qe2', 3), at('Qe2', 4)], { checks: c }).length, 0);
  // right only the last time: still taught
  assert.equal(run([at('Bc4', 1), at('Qe2', 2), at('Qe2', 3)], { checks: c }).length, 1);
  // a near miss the last two times does not show that the move is known
  assert.equal(run([at('d3', 1), at('d3', 2), at('Qe2', 3), at('Qe2', 4)], { checks: checks([AT, { ...BADCP, d3: 0 }]) }).length, 1);
  // one slip in four visits (his line's move forgotten once)
  assert.equal(run([at('Qe2', 1), at('Bc4', 2), at('Bc4', 3), at('Bc4', 4)], { trees, checks: c }).length, 0);
  assert.equal(run([at('Qe2', 1), at('Bc4', 2), at('Bc4', 3)], { trees, checks: c }).length, 1, 'one in three is no slip yet');
});
