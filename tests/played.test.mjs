// One rule for every exercise that judges a move (js/played.js). The four positions were each called wrong (or answered falsely) before it;
// the values are native Stockfish 19 at depth 21-22, White's point of view.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgePlayed, provenWhy, uciOf, WAIT } from '../js/played.js';

// a search that knows the value of each first move; lines come back best for the side to move first, like the engine's
const engine = (table, calls = []) => async (fen, o) => {
  calls.push(o);
  const me = fen.split(' ')[1];
  let moves = o.only || Object.keys(table);
  moves = moves.filter(m => table[m]).sort((a, b) => (me === 'w' ? 1 : -1) * (table[b].v - table[a].v)).slice(0, o.multipv || 1);
  return { l: moves.map(m => ({ t: table[m].t || 'c', v: table[m].v, dp: o.depth, pv: [m, ...(table[m].reply || [])] })), b: moves[0] };
};

const OPENING = 'rnbqkb1r/ppppp1pp/5n2/8/3Pp3/2N5/PPP2PPP/R1BQKBNR w KQkq - 2 4';
const STRUCT4 = 'r1bq1rk1/p2nppb1/1pnp2pp/3N4/2B1P2B/3Q1N2/P1P2PPP/1R2R1K1 w - - 0 14';
const MISSED = '4r3/5kp1/R1pb2qp/1p6/1PpP1p2/2P2N1P/3Br1P1/5Q1K b - - 1 36';
const STRUCT7 = 'rnb1k1nr/pp1p1ppp/4p3/2b5/3NP3/4B3/PqP1BPPP/RN1QK2R w KQkq - 0 7';

test('a move as good as the stored one is right (the four reported positions)', async () => {
  const cases = [
    [OPENING, 'f3', 'Bg5', { f3: -1, Bg5: 6 }],
    [STRUCT4, 'e5', 'Bb5', { e5: 2, Bb5: 23 }],
    [MISSED, 'Qg3', 'Qd3', { Qg3: -615, Qd3: -716 }],
    [STRUCT7, 'c3', 'Nb5', { c3: -6, Nb5: -34 }],
  ];
  for (const [fen, mine, stored, v] of cases) {
    const table = Object.fromEntries(Object.entries(v).map(([san, cp]) => [uciOf(fen, san), { v: cp }]));
    const calls = [];
    const j = await judgePlayed({ fen, uci: uciOf(fen, mine), accept: [uciOf(fen, stored)], search: engine(table, calls) });
    assert.equal(j.ok, true, `${mine} against ${stored}`);
    assert.equal(j.named, false);
    assert.equal(calls.length, 1, 'one search of his move and the stored one together');
    assert.deepEqual([...calls[0].only].sort(), [uciOf(fen, mine), uciOf(fen, stored)].sort());
    assert.equal(provenWhy(j), '', 'nothing to refute');
  }
});

test('a stored answer needs no search; a mate is right', async () => {
  const none = async () => { throw new Error('searched'); };
  const j = await judgePlayed({ fen: OPENING, uci: 'c1g5', accept: ['c1g5'], search: none });
  assert.equal(j.ok, true); assert.equal(j.named, true);
  const mate = await judgePlayed({ fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', uci: 'a1a8', accept: ['g1f1'], search: none });
  assert.equal(mate.ok, true);
});

test('a real mistake is wrong, and its sentence comes from the line that judged it', async () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1';
  const table = { d2d3: { v: 30, reply: ['g8f6'] }, c4f7: { v: -350, reply: ['e8f7', 'e1g1'] } };
  const j = await judgePlayed({ fen, uci: 'c4f7', accept: ['d2d3'], search: engine(table) });
  assert.equal(j.ok, false);
  assert.match(provenWhy(j), /^Bxf7\+\??.*Kxf7/);
});

test('a search that fails or does not finish is never "wrong"', async t => {
  const fail = async () => { throw new Error('no engine'); };
  const j = await judgePlayed({ fen: OPENING, uci: 'f2f3', accept: ['c1g5'], search: fail });
  assert.equal(j.ok, null);
  assert.equal(provenWhy(j), '');
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  let slow;
  judgePlayed({ fen: OPENING, uci: 'f2f3', accept: ['c1g5'], total: 60000, search: () => new Promise(() => {}) }).then(r => { slow = r; });
  t.mock.timers.tick(WAIT + 500);
  await new Promise(r => setImmediate(r));
  assert.ok(slow && slow.ok === null, 'the wait is capped whatever the caller asks');
});

test('a slow or once-failed engine still says its verdict: WAIT is long, and the engine is started afresh once', async () => {
  assert.equal(WAIT, 15000);
  let calls = 0, restarts = 0;
  const table = engine({ f2f3: { v: 30, reply: ['g8f6'] }, c1g5: { v: 30, reply: ['g8f6'] } });
  const search = async (f, o) => { if (!calls++) throw new Error('engine gone'); return table(f, o); };
  search.restart = () => { restarts++; }; search.up = async () => {};
  assert.equal((await judgePlayed({ fen: OPENING, uci: 'f2f3', accept: ['c1g5'], search })).ok, true);
  assert.equal(restarts, 1);
});

test('a move short of a much bigger win still counts when it wins material and stays clearly winning', async () => {
  const fen = '4k3/8/8/3q4/8/8/8/3QR1K1 w - - 0 1';   // Qxd5 wins the queen; the stored move is worth more still
  const table = { d1d5: { v: 700, reply: ['e8f8', 'd5d8'] }, e1e7: { v: 1500, reply: ['e8f8'] } };
  const j = await judgePlayed({ fen, uci: 'd1d5', accept: ['e1e7'], search: engine(table) });
  assert.equal(j.ok, true);
});

test('a move as good as the solution counts, a worse one does not, no engine says nothing', async () => {
  const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 1';
  const engine = (mine, sol) => async (f, o) => { assert.deepEqual(o.only, ['c2c3', 'd2d3']); return { l: [{ t: 'c', v: sol, pv: ['c2c3'], dp: 14 }, { t: 'c', v: mine, pv: ['d2d3'], dp: 14 }] }; };
  const ask = async search => (await judgePlayed({ fen, uci: 'd2d3', accept: ['c2c3'], search })).ok;
  assert.equal(await ask(engine(30, 40)), true);
  assert.equal(await ask(engine(-80, 40)), false);
  assert.equal(await ask(async () => { throw new Error('no engine'); }), null);
});

// an engine of invented numbers: what it says (centipawns, White's view) of each move of one position
const engineOf = scores => async (fen, o) => {
  const black = fen.split(' ')[1] === 'b', only = (o.only || Object.keys(scores)).filter(u => u in scores);
  return { l: only.map(u => ({ t: 'c', v: scores[u], pv: [u], dp: 20 })).sort((a, b) => (black ? a.v - b.v : b.v - a.v)) };
};
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('a move as good as the stored best is right, a clearly worse one is wrong, for both colours', async () => {
  const w = engineOf({ e2e4: 40, d2d4: 30, c2c4: 55, h2h4: -80 }), ok = async (fen, uci, best, search) => (await judgePlayed({ fen, uci, accept: [best], search })).ok;
  assert.equal(await ok(START, 'd2d4', 'e2e4', w), true);
  assert.equal(await ok(START, 'c2c4', 'e2e4', w), true);   // better than the stored best
  assert.equal(await ok(START, 'h2h4', 'e2e4', w), false);
  const black = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', b = engineOf({ e7e5: 20, c7c5: 25, f7f6: 180 });
  assert.equal(await ok(black, 'c7c5', 'e7e5', b), true);
  assert.equal(await ok(black, 'f7f6', 'e7e5', b), false);
});

test('a move that mates needs no engine; an engine that answers nothing or names only one move gives no verdict', async () => {
  const mate = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
  assert.equal((await judgePlayed({ fen: mate, uci: 'a1a8', accept: ['a1a7'], search: async () => { throw new Error('not asked'); } })).ok, true);
  assert.equal((await judgePlayed({ fen: START, uci: 'd2d4', accept: ['e2e4'], search: async () => ({ b: null, l: [] }) })).ok, null);
  assert.equal((await judgePlayed({ fen: START, uci: 'd2d4', accept: ['e2e4'], search: engineOf({ d2d4: -500 }) })).ok, null);   // no verdict on the best: nothing to compare with
  assert.equal((await judgePlayed({ fen: START, uci: 'd2d4', accept: ['e2e4'], search: () => new Promise(() => {}), total: 80 })).ok, null);
});
