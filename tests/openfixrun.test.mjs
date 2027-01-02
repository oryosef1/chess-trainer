// The opening fixer's glue (js/fixer.js): the background check (how much it asks, when it stops) and the line it adds, with a stand-in for
// the app. On made-up games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { posKey } from '../js/cards.js';
import * as F from '../js/openfix.js';
import * as OWN from '../js/own.js';
import * as UI from '../js/fixui.js';
import { makeFixer, CHECKS_ID, PER_VISIT } from '../js/fixer.js';

const DAY = 86400000;
let n = 0;
const game = (san, { color = 'w', days = 1 } = {}) => ({ id: `g${++n}`, color, san, end: Math.round((Date.now() - days * DAY - n * 1000) / 1000) });
const chessAt = moves => { const c = new Chess(); for (const m of moves) c.move(m); return c; };
const uciOf = m => m.from + m.to + (m.promotion || '');
const uci = (moves, san) => uciOf(chessAt(moves).move(san));
// five different made-up games of 15 moves, each played 3 times: about 70 positions worth a search
const manyGames = () => [0, 1, 2, 3, 4].flatMap(seed => {
  const c = new Chess();
  for (let i = 0; i < 29; i++) { const all = c.moves(); c.move(all[(seed * 7 + i * 3) % all.length]); }
  const san = c.history();
  return [1, 2, 3].map(() => game(san));
});
// an engine that answers every position with its first legal move, to the depth `dp`
const engine = dp => async (fen, o = {}) => ({ l: [{ t: 'c', v: 0, dp, pv: [o.only ? o.only[0] : uciOf(new Chess(fen).moves({ verbose: true })[0])] }] });

function app({ games = manyGames(), trees = [], search = engine(20), deck = {}, ...more } = {}) {
  const seen = { asked: [], best: [], changed: 0 }; // (best: the positions asked for their best moves, the first search of each)
  const d = {
    S: { deck }, store: { put: () => Promise.resolve() }, games: () => games, trees: () => trees, openings: async () => {},
    isVoid: () => false, scoreOf: () => 0, learned: () => false, busy: () => false, blocked: () => false, engineUp: async () => {},
    search: async (fen, o) => { seen.asked.push(fen); if (!o.only && o.multipv === 3) seen.best.push(fen); return search(fen, o); }, changed: () => { seen.changed++; }, ...more,
  };
  return { fx: makeFixer(d), d, seen, positions: () => new Set(seen.asked.map(posKey)) };
}
const ready = async a => { await a.fx.refresh(); return a; };

test('a position too shallow to judge counts toward the visit, and is not asked again for 7 days', async () => {
  const games = manyGames(), deck = {};
  const a = await ready(app({ games, deck, search: engine(9) }));
  assert.ok(F.candidates(F.collect(games), { book: F.bookOf([]), checks: {}, now: Date.now() }).length > PER_VISIT + 5);
  await a.fx.run(); await a.fx.run();
  assert.equal(a.positions().size, PER_VISIT);
  assert.equal(a.seen.changed, 1, 'drawn again once');

  const b = await ready(app({ games, deck, search: engine(9) }));
  await b.fx.run();
  assert.ok(b.positions().size > 0);
  assert.deepEqual([...b.positions()].filter(p => a.positions().has(p)), [], 'the next visit leaves them alone');

  for (const e of Object.values(deck[CHECKS_ID].checks)) e.at -= 8 * DAY;
  const c = await ready(app({ games, deck, search: engine(9) }));
  await c.fx.run();
  assert.ok([...c.positions()].some(p => a.positions().has(p)), 'a week later they are tried again');
});

test('after an engine error nothing more is asked in this visit', async () => {
  for (const more of [{ search: async () => { throw new Error('no engine'); } }, { engineUp: async () => { throw new Error('no engine'); } }]) {
    const a = await ready(app(more));
    let tries = 0;
    const up = a.d.engineUp; a.d.engineUp = async () => { tries++; return up(); };
    await a.fx.run(); await a.fx.run(); await a.fx.run();
    assert.equal(tries, 1);
    assert.equal(a.seen.changed, 1);
    assert.equal(a.fx.view().checking, false);
  }
});

test('the page is drawn again once, at the end of the check, not after every position', async () => {
  const a = await ready(app());
  await a.fx.run();
  assert.equal(a.positions().size, PER_VISIT);
  assert.equal(a.seen.changed, 1);
});

test('hidden, or a game open: no further search, and it goes on afterwards', async () => {
  let busy = false;
  const inner = engine(20);
  const a = await ready(app({ busy: () => busy, search: async (fen, o) => { if (a.seen.asked.length === 1) busy = true; return inner(fen, o); } }));
  await a.fx.resume();
  assert.equal(a.seen.asked.length, 0, 'nothing was cut short: nothing to go on with');
  await a.fx.run();
  assert.equal(a.seen.asked.length, 1);
  await a.fx.resume();
  assert.equal(a.seen.asked.length, 1, 'still busy');
  busy = false;
  await a.fx.resume();
  assert.equal(a.seen.best.filter(f => f === a.seen.asked[0]).length, 2, 'the position cut short is checked whole');
  assert.equal(a.positions().size, PER_VISIT);
});

test('"checking" is said only while a check runs or will run in this visit', async () => {
  let blocked = true;
  const a = await ready(app({ blocked: () => blocked }));
  assert.equal(a.fx.view().checking, false, 'the analysis is stuck, or the engine is out');
  blocked = false;
  assert.equal(a.fx.view().checking, true);
  await a.fx.run(); // (the visit's 50; more are left)
  assert.equal(a.fx.view().checking, false);
});

/* ---------- the line to learn ---------- */
// their line: 1.d4 d5 2.c4 e6 3.Nc3 Nf6 4.Bg5. In their games 1...e6 got 2.Nc3, and they have no line there; the engine's line after 2.c4
// comes to the same position as their own, and goes on with 4.cxd5
const QGD = { key: 'white', side: 'w', skip: 0, name: 'Queen\'s Gambit', P: [{ id: 'qgd', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5' }] };
const AT = ['d4', 'e6'];
function lineApp(trees) {
  const games = [1, 2, 3].map(() => game([...AT, 'Nc3']));
  const line = []; const c = chessAt(AT);
  for (const san of ['c4', 'd5', 'Nc3', 'Nf6', 'cxd5']) line.push(uciOf(c.move(san)));
  const key = F.posHash(posKey(chessAt(AT).fen()));
  const deck = { [CHECKS_ID]: { id: CHECKS_ID, kind: 'fixchk', last: 1, checks: { [key]: { at: 1, d: 20, b: line[0], w: { [line[0]]: 30, [uci(AT, 'Nc3')]: -150 }, pv: {}, ln: line.join(' ') } } } };
  const on = {}, sets = [], written = [];
  const ui = { root: {}, btns: (...b) => b, set: (state, o) => sets.push({ state, ...o }), board: new Proxy({}, { get: () => async () => {} }) };
  const a = app({
    games, trees, deck, board: () => ui, on: (sel, f) => { on[sel] = f; }, sid: () => 1, isAt: () => true, esc: s => s, go: () => {}, hook: () => {},
    sfx: { good() {}, bad() {} }, ownOffer: (path, color) => OWN.propose(trees.filter(T => T.side === color), path),
    ownWrite: offer => { written.push(offer); return { T: { ...QGD, P: [...QGD.P, { id: 'added', own: true, moves: offer.m }] } }; },
    putDue: () => {}, lesson: () => {},
  });
  return { ...a, key, on, sets, written };
}
const showMove = async a => { await ready(a); await a.fx.fixScreen(a.key); await a.on['#fxshow'](); return a.sets.find(s => s.state === 'show'); };

test('a later move of theirs is never replaced by the line to learn: the line stops before it', async () => {
  const a = lineApp([QGD]);
  assert.equal(OWN.propose([QGD], [...AT, 'c4', 'd5', 'Nc3', 'Nf6', 'cxd5']).kind, 'change', '(the whole line would change their 4th move)');
  await showMove(a);
  a.on['#fxline']();
  assert.equal(a.written.length, 1);
  assert.equal(a.written[0].kind, 'add');
  assert.equal(a.written[0].m, 'd4 e6 c4 d5 Nc3');
});

test('someone with no openings is not told that their lines go another way', async () => {
  const a = lineApp([]);
  const s = await showMove(a);
  assert.ok(!s.why.includes(UI.NO_LINE), s.why);
});
