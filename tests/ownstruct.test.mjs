// Structure of the week, his own positions on the practice days and the order of the reviews (docs/specs/2026-12-22-structures.md,
// "His positions" and "Which game to review"; js/ownstruct.js, js/day.js reviewPick). Every game here is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as ST from '../js/struct.js';
import * as G from '../js/gamestruct.js';
import { day, reviewPick, JUST_PLAYED_MS } from '../js/day.js';
import { todayHtml } from '../js/todayui.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const O = await import('../js/ownstruct.js');
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

// an invented game with the Carlsbad pawns from position 11 on; White moves in the even positions
const CARLSBAD = '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 c6 6. e3 Be7 7. Bd3 O-O 8. Qc2 Nbd7 9. Nf3 Re8 10. O-O Nf8';
const CARO = '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6 11. Bf4 Qa5+ 12. Bd2 Qc7 13. O-O-O Ngf6 14. Kb1 O-O-O';
const NOW = Date.parse('2026-12-20T18:00:00Z'), DAY = 86400e3;
const line = (v, u) => ({ t: 'c', v, pv: u ? [u] : [] });
let N = 0;
// quiet by default: every stored position is level and its best move is one nobody played
const game = (san = CARLSBAD, { daysAgo = 1, color = 'w', opp = 'Invented' } = {}) => {
  const c = new Chess(), moves = [], uci = [], ev = [];
  for (const m of san.split(/\s+/).filter(x => !/^\d+\.$/.test(x))) { const mv = c.move(m); moves.push(mv.san); uci.push(mv.from + mv.to); }
  for (let i = 0; i <= uci.length; i++) ev.push({ b: 'a2a3', l: [line(0, 'a2a3')] });
  return { id: `inv${N++}`, color, opp, san: moves, uci, ev, end: (NOW - daysAgo * DAY) / 1000 };
};
// his move in position p was wrong: `best` was stored, the chances went from `before` to `after` (centipawns, White's view)
const err = (g, p, best, before = 0, after = -300, more = []) => {
  g.ev[p] = { b: best, l: [line(before, best), ...more.map(([u, v]) => line(v, u))] };
  g.ev[p + 1] = { b: 'a7a6', l: [line(after, 'a7a6')] };
  return g;
};
const fens = g => { const c = new Chess(), out = [c.fen()]; for (const m of g.san) { c.move(m); out.push(c.fen()); } return out; };
const find = (g, o = {}) => O.candidates(g, 'carlsbad', o);

test('his mistake with the structure on the board is an exercise: the position, the better move, the move he played', async () => {
  const g = err(game(), 14, 'g1f3');
  assert.equal(G.structureOf(g).id, 'carlsbad');
  const [x, ...rest] = await find(g);
  assert.equal(rest.length, 0);
  assert.equal(x.fen, fens(g)[14]);
  assert.equal(x.last, g.uci[13]);
  assert.deepEqual(x.accept, ['Nf3']);
  assert.equal(x.why, 'In the game you played Qc2.');
  assert.equal(x.played, 'Qc2');
  assert.equal(O.playedOf(x), 'Qc2');
  assert.equal(O.playedOf({ why: 'In the game you played O-O-O+.' }), 'O-O-O+');   // an item kept without the field
  assert.equal(O.playedOf({ played: 'e4', why: '' }), 'e4');
  assert.equal(O.playedOf({ why: 'Because.' }), '');
  assert.equal(x.opp, 'Invented');
  assert.equal(x.k, `${g.id}:14`);
});

test('a game whose opponent has no name (a seed game before its name is read) gives its exercise all the same', async () => {
  const x = await find({ ...err(game(), 14, 'g1f3'), opp: '' });
  assert.equal(x.length, 1); assert.equal(x[0].opp, '');
});

test('no exercise without a stored verdict, without a loss, without a better move, for the opponent\'s move or before the structure', async () => {
  const none = async g => assert.deepEqual(await find(g), []);
  await none(game());                                                        // all moves kept the chances
  await none(err(game(), 14, 'g1f3', 0, -20));                               // a small slip
  await none(err(game(), 14, 'd1c2'));                                       // the stored best is what he played
  await none(err(game(), 13, 'h7h6', 0, 300));                               // Black's move: not his
  await none(err(game(), 4, 'g1f3'));                                        // before the pawns stood like this
  await none({ ...err(game(), 14, 'g1f3'), ev: undefined });                 // a game never analysed
  const g = err(game(), 14, 'g1f3'); g.ev[14] = null; await none(g);
  const h = err(game(), 14, 'g1f3'); h.ev[15] = null; await none(h);         // a gap after the move is not a draw
  await none(err(game(), 14, 'a1a8'));                                       // a stored move that is not legal there
});

test('a game already decided, before and after the move, teaches nothing', async () => {
  const n = async (before, after) => (await find(err(game(), 14, 'g1f3', before, after))).length;
  assert.equal(await n(900, 550), 0);     // winning before and after
  assert.equal(await n(-550, -900), 0);   // losing before and after
  assert.equal(await n(900, 0), 1);       // a win thrown away
  assert.equal(await n(0, -900), 1);      // a level game lost
});

test('a second stored move about as good is right too, a clearly worse one and the played one are not', async () => {
  const [x] = await find(err(game(), 14, 'g1f3', 40, -300, [['a1c1', 30], ['h2h3', -100], ['d1c2', 35]]));
  assert.deepEqual(x.accept, ['Nf3', 'Rc1']);
});

test('the newest games first, one position a game (the worst), never more than asked, never a repeat, only 60 days and this structure', async () => {
  const two = err(err(game(CARLSBAD, { daysAgo: 1, opp: 'A' }), 12, 'g1f3', 0, -150), 16, 'g1e2', 0, -500);
  const older = err(game(CARLSBAD, { daysAgo: 5, opp: 'B' }), 14, 'g1f3');
  const same = err(game(CARLSBAD, { daysAgo: 8, opp: 'C' }), 14, 'g1f3');    // the same position as B's
  const third = err(game(CARLSBAD, { daysAgo: 9, opp: 'D' }), 18, 'a1c1');
  const old = err(game(CARLSBAD, { daysAgo: 61, opp: 'E' }), 12, 'g1f3');
  const caro = err(game(CARO, { daysAgo: 2, opp: 'F' }), 22, 'a1a3');
  const all = [old, same, third, older, two, caro];
  const got = await O.ownPositions(all, 'carlsbad', { max: 5, now: NOW });
  assert.deepEqual(got.map(x => x.opp), ['A', 'B', 'D']);
  assert.equal(got[0].fen, fens(two)[16]);                                   // the worse of the two
  assert.ok(got.every(x => !('loss' in x)));
  assert.equal((await O.ownPositions(all, 'carlsbad', { max: 2, now: NOW })).length, 2);
  assert.deepEqual(await O.ownPositions(all, 'carlsbad', { max: 0, now: NOW }), []);
  // what the week already shows is not shown again (the move counters do not count)
  const used = [got[0].fen.replace(/\d+ \d+$/, '9 40'), got[1].fen];
  const next = await O.ownPositions(all, 'carlsbad', { max: 5, now: NOW, used });
  assert.deepEqual(next.map(x => x.opp), ['A', 'D']);
  assert.equal(next[0].fen, fens(two)[12]);
  assert.deepEqual(await O.ownPositions(all, 'iqp', { max: 3, now: NOW }), []);
});

test('it works in slices: the page is given back while it looks', async () => {
  const games = Array.from({ length: 6 }, (_, i) => err(game(CARLSBAD, { daysAgo: i + 1 }), 12 + i % 4 * 2, ['g1f3', 'g1f3', 'g1e2', 'a1c1'][i % 4]));
  let breaks = 0;
  await O.ownPositions(games, 'carlsbad', { max: 3, now: NOW, pause: () => (breaks++, Promise.resolve()) });
  assert.ok(breaks > 3);
});

test('his positions take the place of the last hand-written ones; with none the day is as before', () => {
  const list = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepEqual(O.planned(list, []), list);
  assert.deepEqual(O.planned(list, ['a', 'b', 'c']), [1, 2, 3, 4, 5]);
  assert.deepEqual(O.OWN_MAX, { d4: 2, d7: 3 });
});

test('a day keeps its positions for the date it started, and finishing it keeps them too', () => {
  const meta = {}, items = [{ k: 'a:1', fen: 'x' }, { k: 'b:2', fen: 'y' }];
  assert.equal(O.kept(ST.stateOf(meta, 'iqp'), 4, '2026-12-20'), null);
  O.keep(meta, 'iqp', 4, '2026-12-20', items);
  assert.deepEqual(O.kept(ST.stateOf(meta, 'iqp'), 4, '2026-12-20'), items);
  assert.equal(O.kept(ST.stateOf(meta, 'iqp'), 4, '2026-12-21'), null);      // another date looks again
  assert.equal(O.kept(ST.stateOf(meta, 'iqp'), 7, '2026-12-20'), null);
  assert.deepEqual(O.otherDay(ST.stateOf(meta, 'iqp'), 7), ['x', 'y']);      // day 7 does not ask day 4's positions again
  assert.deepEqual(O.otherDay(ST.stateOf(meta, 'iqp'), 4), []);
  O.keep(meta, 'iqp', 7, '2026-12-23', []);                                  // nothing found is kept too: the day stays as it began
  assert.deepEqual(O.kept(ST.stateOf(meta, 'iqp'), 7, '2026-12-23'), []);
  assert.equal(ST.nextDay(meta, 'iqp'), 1);                                  // looking is not doing
  ST.finishDay(meta, 4, '2026-12-20', null, 'iqp');
  assert.deepEqual(O.kept(ST.stateOf(meta, 'iqp'), 4, '2026-12-20'), items);
  // two devices' lists merge as a union: cut to the day's size, no position twice
  const union = { own: { d4: { date: 'd', items: [...items, ...items, { k: 'c:3', fen: 'z' }] } } };
  assert.deepEqual(O.kept(union, 4, 'd').map(x => x.k), ['a:1', 'b:2']);
});

/* ---------- a move the stored answers do not name ---------- */
// an engine of invented numbers: what it says (centipawns, White's view) of the position after each move
const engineOf = (fen, scores, asked = []) => async (at, opts) => {
  asked.push(opts);
  const move = new Chess(fen).moves().find(m => { const c = new Chess(fen); c.move(m); return c.fen() === at; });
  return { b: null, l: move in scores ? [line(scores[move], 'a2a3')] : [] };
};
const START = new Chess().fen();

test('a move as good as the stored best is right, a clearly worse one is wrong: both positions searched alike', async () => {
  const asked = [], search = engineOf(START, { e4: 40, d4: 30, c4: 55, h4: -80 }, asked);
  assert.equal(await O.judgeOwnMove(START, 'd4', 'e4', search), 'right');   // within 3 points of winning chances
  assert.equal(await O.judgeOwnMove(START, 'c4', 'e4', search), 'right');   // better than the stored best
  assert.equal(await O.judgeOwnMove(START, 'h4', 'e4', search), 'wrong');
  assert.equal(asked.length, 6);
  assert.ok(asked.every(o => o.nodes === O.JUDGE_NODES && o.multipv === 1));
  // for Black the numbers are read from his side
  const black = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', b = engineOf(black, { e5: 20, c5: 25, f6: 180 });
  assert.equal(await O.judgeOwnMove(black, 'c5', 'e5', b), 'right');
  assert.equal(await O.judgeOwnMove(black, 'f6', 'e5', b), 'wrong');
});

test('a move that mates needs no engine; an engine that fails, answers nothing or is too slow never makes a move wrong', async () => {
  const mate = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
  assert.equal(await O.judgeOwnMove(mate, 'Ra8#', 'Ra8#', async () => { throw new Error('not asked'); }), 'right');
  assert.equal(await O.judgeOwnMove(START, 'd4', 'e4', async () => { throw new Error('no engine'); }), 'unknown');
  assert.equal(await O.judgeOwnMove(START, 'd4', 'e4', async () => ({ b: null, l: [] })), 'unknown');
  assert.equal(await O.judgeOwnMove(START, 'd4', 'e4', engineOf(START, { d4: -500 })), 'unknown');   // no verdict on the best: nothing to compare with
  assert.equal(await O.judgeOwnMove(START, 'd4', 'e4', () => new Promise(() => {}), 20), 'unknown');
});

/* ---------- which game to review ---------- */
const H = 3600e3;
const waiting = (id, hoursAgo) => ({ id, rid: id, end: NOW - hoursAgo * H, start: NOW - hoursAgo * H - H / 2, pending: false, reviewed: false });
const week = (...ids) => ({ name: 'The Carlsbad pawns', has: id => ids.includes(id) });

test('a game just played comes first; after that the newest with this week\'s structure; else as before', () => {
  assert.equal(JUST_PLAYED_MS, H);
  const two = [waiting('old', 5), waiting('new', 3)];
  const pick = (u, o) => { const p = reviewPick(u, { now: NOW, ...o }); return [p.game.id, p.week]; };
  assert.deepEqual(pick(two, {}), ['new', '']);
  assert.deepEqual(pick(two, { week: week() }), ['new', '']);
  assert.deepEqual(pick(two, { week: week('old') }), ['old', 'The Carlsbad pawns']);
  assert.deepEqual(pick(two, { week: week('old', 'new') }), ['new', 'The Carlsbad pawns']);
  assert.deepEqual(pick([waiting('old', 5), waiting('new', 0.5)], { week: week('old') }), ['new', '']);
  assert.deepEqual(pick([waiting('one', 5)], { week: week('one') }), ['one', '']);   // one game: nothing to choose, nothing to say
});

test('Today: the preference changes the game and one line, never the steps', () => {
  const games = [waiting('old', 5), waiting('new', 3)], base = { hours: 5, queues: {}, games, now: NOW };
  const plain = day(base), pref = day({ ...base, week: week('old') });
  assert.deepEqual([plain.next.game.id, plain.next.label, plain.next.why], ['new', 'Review last game', 'you remember it best.']);
  assert.deepEqual([pref.next.game.id, pref.next.label, pref.next.why, pref.next.week], ['old', 'Review game 1', '', 'The Carlsbad pawns']);
  assert.deepEqual(pref.steps, plain.steps);
  assert.equal(pref.note, plain.note);
  assert.deepEqual(day({ ...base, week: week() }), plain);                   // no game with it: Today exactly as before
  // nothing to review: the structure has nothing to say
  const done = games.map(g => ({ ...g, reviewed: true }));
  assert.equal(day({ ...base, games: done, week: week('old') }).next.week, undefined);

  const html = D => todayHtml(D, { tc: '15+10', learned: 0, focus: '', week: null });
  assert.match(html(pref), /<p class="why t2week"><span>Has this week&#39;s structure:<\/span> <span>The Carlsbad pawns<\/span><\/p>/);
  assert.doesNotMatch(html(pref), />Why:</);
  assert.doesNotMatch(html(plain), /structure:/);
});

test('every new sentence has Hebrew', () => {
  for (const s of ['In the game you played Nxe4.', 'In the game you played O-O.', "Has this week's structure:", 'From your game against',
    "Yes, that works too. The engine's first choice is Nf3.", 'Checking your move…', "Couldn't check that move."]) {
    const { t } = mask(s), he = HE[t];
    assert.ok(he && hasHebrew(he), t);
    assert.ok(keepsPlaceholders(t, he), t);
  }
});
