// Structure of the week, his own positions on the practice days and the order of the reviews (docs/specs/2026-12-22-structures.md,
// "His positions" and "Which game to review"; js/ownstruct.js, js/day.js reviewPick). Every game here is invented.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import * as ST from '../js/struct.js';
import * as G from '../js/gamestruct.js';
import { day, reviewPick, JUST_PLAYED_MS } from '../js/day.js';
import { todayHtml } from '../js/todayui.js';
import { PLAYED_TEXT } from '../js/played.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const O = await import('../js/ownstruct.js');
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_STRUCT } = await import('../js/i18n-he-struct.js');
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

const ROOK = 'Rc1 puts a rook on the c-file, its open road.';

test('a plan move he missed with the structure on the board is an exercise: the position, the move, what it does; the move he played is kept, not said', async () => {
  const g = err(game(), 14, 'a1c1');
  assert.equal(G.structureOf(g).id, 'carlsbad');
  const [x, ...rest] = await find(g);
  assert.equal(rest.length, 0);
  assert.equal(x.fen, fens(g)[14]);
  assert.equal(x.last, g.uci[13]);
  assert.deepEqual(x.accept, ['Rc1']);
  assert.deepEqual(x.why, [ROOK]);                                            // one sentence: the plan
  assert.equal(x.rv, ST.OWN_RULE);
  assert.equal(x.played, 'Qc2');
  assert.equal(O.playedOf(x), 'Qc2');
  assert.equal(O.playedOf({ why: 'In the game you played O-O-O+.' }), 'O-O-O+');   // an item kept without the field
  assert.equal(O.playedOf({ played: 'e4', why: '' }), 'e4');
  assert.equal(O.playedOf({ why: 'Because.' }), '');
  assert.equal(x.opp, 'Invented');
  assert.equal(x.k, `${g.id}:14`);
});

test('a plan move he played is an exercise too', async () => {
  const g = game(CARLSBAD.replace('10. O-O', '10. Rc1'));
  const [x, ...rest] = await find(g);
  assert.equal(rest.length, 0);
  assert.equal(x.fen, fens(g)[18]);
  assert.deepEqual(x.accept, ['Rc1', 'a3']);      // (every move the stored analysis holds as good)
  assert.deepEqual(x.why, [ROOK]);
});

test('a game whose opponent has no name (a seed game before its name is read) gives its exercise all the same', async () => {
  const x = await find({ ...err(game(), 14, 'a1c1'), opp: '' });
  assert.equal(x.length, 1); assert.equal(x[0].opp, '');
});

test('no exercise without both stored positions, without a move of the plan, for the opponent\'s move or before the structure', async () => {
  const none = async g => assert.deepEqual(await find(g), []);
  await none(game());                                                        // no move of the plan among the good ones
  await none(err(game(), 14, 'g1f3'));                                       // a mistake, but the better move is not the plan's
  await none(err(game(), 13, 'h7h6', 0, 300));                               // Black's move: not his
  await none(err(game(), 4, 'a1c1'));                                        // before the pawns stood like this
  await none({ ...err(game(), 14, 'a1c1'), ev: undefined });                 // a game never analysed
  const g = err(game(), 14, 'a1c1'); g.ev[14] = null; await none(g);
  const h = err(game(), 14, 'a1c1'); h.ev[15] = null; await none(h);         // a gap after the move is not a draw
  await none(err(game(), 14, 'a1a8'));                                       // a stored move that is not legal there
});

test('only while the game is open', async () => {
  const n = async (before, after) => (await find(err(game(), 14, 'a1c1', before, after))).length;
  assert.equal(await n(250, 0), 1);
  assert.equal(await n(350, 0), 0);       // already winning
  assert.equal(await n(-250, -600), 1);
  assert.equal(await n(-350, -900), 0);   // already losing
});

test('the move of the plan is within 3 points and comes first; right with it: the stored best, and his own move when it cost no more', async () => {
  const acc = async g => ((await find(g))[0] || {}).accept;
  assert.deepEqual(await acc(err(game(), 14, 'a1c1', 40, -300, [['b2b4', 30], ['h2h3', -100], ['d1c2', 35]])), ['Rc1']);   // other lines: the engine judges them when played
  assert.deepEqual(await acc(err(game(), 14, 'g1f3', 40, -300, [['a1c1', 30]])), ['Rc1', 'Nf3']);
  assert.equal(await acc(err(game(), 14, 'g1f3', 40, -300, [['a1c1', 0]])), undefined);    // the plan's move is 4 points behind
  assert.deepEqual(await acc(err(game(), 14, 'a1c1', 0, -20)), ['Rc1', 'Qc2']);             // his own move cost almost nothing
});

test('nothing to win, lose or answer: no hanging piece, no exchange under way, no threat', async () => {
  const none = async g => assert.deepEqual(await find(g), []);
  // ...h6 attacks the bishop on g5: moving it comes first
  const hit = '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 c6 6. e3 Be7 7. Bd3 h6 8. Bh4 O-O 9. Nf3 Nbd7';
  await none(err(game(hit), 14, 'a1c1'));
  assert.equal((await find(err(game(hit), 16, 'a1c1'))).length, 1);
  // ...Nxc3 has to be taken back
  await none(err(game('1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. cxd5 exd5 5. Bg5 c6 6. e3 Be7 7. Bd3 O-O 8. Qc2 Re8 9. Nf3 Ne4 10. Bxe7 Nxc3 11. Bxd8 Ne4'), 20, 'a1c1'));
  // a threat the game check found (the stored search as if he passed)
  const t = err(game(), 14, 'a1c1');
  t.thr = { p: { 14: { nm: [{ t: 'm', v: -1, pv: ['d8a5'] }] } } };
  await none(t);
});

test('quiet: a check, a loose piece, a mate in the air and a line that changes the material are not', () => {
  const q = (fen, pv = []) => O.quiet('', fen, pv);
  assert.equal(q('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), true);
  assert.equal(q('rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3'), false);            // in check
  assert.equal(q('rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'), false);            // a pawn to take
  assert.equal(q('r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'), false);       // mate in one
  assert.equal(q('4k3/3p4/8/8/8/8/8/3RK3 w - - 0 1', ['d1d7', 'e8d7', 'e1e2']), false);                     // a line that gives a rook for a pawn
});

test('the sentence names the plan the move follows, and only where it is true on the board', () => {
  const say = (fen, uci, id) => O.planSay(fen, uci, id);
  const sic = 'r1bqkb1r/pp2pppp/2np1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 2 6';
  assert.equal(say(sic, 'c1e3', 'sicilian'), 'Be3 is part of the set-up: your bishop goes to e3 and your queen to d2.');
  assert.equal(say(sic, 'f1c4', 'sicilian'), '');
  assert.equal(say(sic, 'c3d5', 'sicilian'), '');          // the e7 pawn can still chase the knight
  const hole = 'r1bqkb1r/pp3ppp/2np1n2/4p3/4P3/1NN5/PPP2PPP/R1BQKB1R w KQkq - 0 7';
  assert.equal(say(hole, 'c3d5', 'sicilian'), 'Nd5 puts a knight on d5, where no pawn can chase it.');
  // the isolated pawn: the owner and the other side get different sentences
  const iqp = 'r1bq1rk1/pp2bppp/2n2n2/3p4/3N4/2N3P1/PP2PPBP/R1BQ1RK1 w - - 0 10';
  assert.equal(say(iqp, 'd4c6', 'iqp'), 'Nxc6 swaps pieces: every swap leaves him with less attack.');
  assert.equal(say(iqp, 'c1g5', 'iqp'), '');
  assert.equal(say('8/8/8/8/8/8/8/K6k w - - 0 1', 'a1a2', 'iqp'), '');
});

test('the newest games first, one position a game (the worst), never more than asked, never a repeat, only 60 days and this structure', async () => {
  const two = err(err(game(CARLSBAD, { daysAgo: 1, opp: 'A' }), 12, 'a1c1', 0, -150), 16, 'b2b4', 0, -500);
  const older = err(game(CARLSBAD, { daysAgo: 5, opp: 'B' }), 14, 'a1c1');
  const same = err(game(CARLSBAD, { daysAgo: 8, opp: 'C' }), 14, 'a1c1');    // the same position as B's
  const third = err(game(CARLSBAD, { daysAgo: 9, opp: 'D' }), 18, 'a1c1');
  const old = err(game(CARLSBAD, { daysAgo: 61, opp: 'E' }), 12, 'a1c1');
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
  const games = Array.from({ length: 6 }, (_, i) => err(game(CARLSBAD, { daysAgo: i + 1 }), 12 + i % 4 * 2, 'a1c1'));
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
  const rv = ST.OWN_RULE, meta = {}, items = [{ k: 'a:1', fen: 'x', rv }, { k: 'b:2', fen: 'y', rv }];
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
  const union = { own: { d4: { date: 'd', items: [...items, ...items, { k: 'c:3', fen: 'z', rv }] } } };
  assert.deepEqual(O.kept(union, 4, 'd').map(x => x.k), ['a:1', 'b:2']);
});

test('a position an earlier rule picked does not come back: not in a day, not in the review', () => {
  const rv = ST.OWN_RULE, good = { k: 'a:1', fen: 'x', rv }, old = { k: 'b:2', fen: 'y', why: 'In the game you played d4.' };
  const state = items => ({ own: { d4: { date: 'd', items } } });
  assert.deepEqual(O.kept(state([old, good]), 4, 'd'), [good]);             // (an old device sends the old one again: still left out)
  assert.equal(O.kept(state([old]), 4, 'd'), null);                          // nothing left: the day is looked for again
  assert.deepEqual(O.kept(state([]), 4, 'd'), []);                           // none was found: that stays
  assert.deepEqual(O.kept(state([old]), 4, 'd', { begun: true }), [old]);    // in the middle of the day nothing changes
  assert.deepEqual(O.kept(state([good, old]), 4, 'd', { begun: true }), [good]);   // (a day begun under this rule takes no old one)
  assert.deepEqual(O.whyOf({ why: ['The plan.', 'In the game you played d4.'] }), ['The plan.']);
  assert.deepEqual(O.whyOf(old), []);
  assert.equal(O.playedOf(old), 'd4');
  const item = (key, pos) => ({ ...ST.newReview(key, '2026-12-20', 'iqp'), ...(pos ? { pos } : {}) });
  const deck = Object.fromEntries([item('own-b-2', old), item('own-a-1', good), item('set-1')].map(x => [x.id, x]));
  assert.deepEqual(ST.dueReviews(deck, '2026-12-20').map(x => x.key).sort(), ['own-a-1', 'set-1']);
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
  for (const s of ["Has this week's structure:", 'From your game against',
    ...['also', 'askLesson', 'askPlan', 'lessonMove', 'planMove', 'askMate'].map(k => PLAYED_TEXT[k]('Nf3', 'Bc4')), 'Checking your move…', PLAYED_TEXT.unsure, ...O.planSentences()]) {
    const { t } = mask(s), he = HE[t] || HE_STRUCT[t];
    assert.ok(he && hasHebrew(he), t);
    assert.ok(keepsPlaceholders(t, he), t);
  }
});
