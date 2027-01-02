// The opening fixer's check of a position (js/openfixcheck.js), with a stand-in engine, on made-up games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { posKey } from '../js/cards.js';
import * as F from '../js/openfix.js';
import { checkPosition, capChecks } from '../js/openfixcheck.js';

const NOW = Date.parse('2027-01-02T12:00:00Z'), DAY = 86400000;
let n = 0;
const game = (moves, { color = 'w', days = 1, id } = {}) => ({ id: id || `g${++n}`, color, san: moves.split(' '), end: Math.round((NOW - days * DAY - n * 1000) / 1000) });
const chessAt = moves => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); return c; };
const uci = (moves, san) => { const m = chessAt(moves).move(san); return m.from + m.to + (m.promotion || ''); };
const pos = moves => posKey(chessAt(moves).fen());
const AT = 'e4 e5 Nf3 Nc6';           // White to move
/* ---------- the check ---------- */
const line = (v, pv, dp = 18) => ({ t: 'c', v, pv, dp });
test('the check asks the best and each played move from the same position, and builds a line against his opponents\' replies', async () => {
  const games = [game(`${AT} Qe2 Nf6 d3`), game(`${AT} Qe2 Nf6 d3`)];
  games[0].san = `${AT} Qe2 Nf6 d3`.split(' ');
  const extra = game(`${AT} Bc4 Bc5`, { days: 40 });
  const positions = F.collect([...games, extra]);
  const asked = [];
  const search = async (fen, o) => {
    asked.push([fen.split(' ')[1], o.only ? o.only.join() : 'best']);
    if (o.only) return { l: [line(-100, o.only)] };
    const c = new Chess(fen);
    if (posKey(fen) === pos(AT)) return { l: [line(30, [uci(AT, 'Bc4')]), line(20, [uci(AT, 'Nc3')]), line(15, [uci(AT, 'd4')])] };
    const m = c.moves({ verbose: true })[0];
    return { l: [line(10, [m.from + m.to + (m.promotion || '')])] };
  };
  const cand = F.candidates(positions, { book: F.bookOf([]), checks: {}, now: NOW });
  cand.length || cand.push({ pos: pos(AT), fen: chessAt(AT).fen(), color: 'w', key: F.posHash(pos(AT)), moves: F.movesToCheck(positions.get(pos(AT)), F.bookOf([])), x: positions.get(pos(AT)) });
  const rec = await checkPosition(cand.find(c => c.pos === pos(AT)) || cand[0], { book: F.bookOf([]), search, checks: {}, positions, now: 5 });
  assert.equal(rec.d, 18);
  assert.equal(rec.b, uci(AT, 'Bc4'));
  assert.equal(rec.w[uci(AT, 'Qe2')], -100);
  const ln = rec.ln.split(' ');
  assert.equal(ln[0], uci(AT, 'Bc4'));
  assert.equal(ln[1], uci(`${AT} Bc4`, 'Bc5'), 'the reply his opponent played');
  assert.equal(ln.length, 5);
});

test('a check too shallow, or an engine that gives nothing, is not kept', async () => {
  const positions = F.collect([game(`${AT} Qe2`), game(`${AT} Qe2`)]);
  const x = positions.get(pos(AT)), cand = { pos: x.pos, fen: x.fen, color: 'w', moves: [uci(AT, 'Qe2')], x };
  const book = F.bookOf([]);
  assert.equal(await checkPosition(cand, { book, checks: {}, positions, search: async () => ({ l: [line(30, ['e2e4'], 9)] }) }), null);
  assert.equal(await checkPosition(cand, { book, checks: {}, positions, search: async () => ({ l: [] }) }), null);
});

test('the store of checks keeps the newest', () => {
  const m = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`k${i}`, { at: i }]));
  assert.deepEqual(Object.keys(capChecks(m, 2)).sort(), ['k3', 'k4']);
});
