// A game typed in by hand (js/otb.js): its side and result, its id and duplicates, its missing fields, its PGN, and that a site's game is
// never taken for it. The games here are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canReview, certainEnd, outcomeFor, makeGame, findSame, cleanName, otbId, ridOf, MIN_PLIES, NAME_MAX } from '../js/otb.js';
import { gameHeaders, fileName, START_FEN } from '../js/pgn.js';
import { findSame as sameSynced, addKey } from '../js/sync.js';
import { resultScore } from '../js/core.js';
import { gameLink, read } from '../js/gamelink.js';
import { Chess } from '../lib/chess.js';

const ucis = text => { const c = new Chess(); return text.split(' ').map(s => c.move(s).lan); };
const QUIET = ucis('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 O-O h3 a6 Re1 h6 Nbd2 Be6 Bxe6 fxe6 Nf1 Qe8');
const MATE = ucis('e4 e5 Nf3 Nc6 Bc4 d6 a3 a6 h3 h6 d3 b6 g3 g6 Nc3 Bg4 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#');
const NOW = 1800000000;
const game = (o = {}) => makeGame({ ucis: QUIET, color: 'w', outcome: 'won', now: NOW, ...o });

test('the button: only from the normal start and from ten full moves', () => {
  assert.equal(MIN_PLIES, 20);
  assert.equal(canReview(START_FEN, QUIET.slice(0, 19)), false); assert.equal(canReview(START_FEN, QUIET.slice(0, 20)), true);
  assert.equal(canReview(null, QUIET), true);
  assert.equal(canReview('4k3/8/8/8/8/8/8/4K2R w K - 0 1', QUIET), false);
});
test('a certain end is mate, stalemate or too little material; a repetition is not one', () => {
  assert.deepEqual(certainEnd(MATE), { winner: 'w', term: 'checkmate' });
  assert.equal(certainEnd(QUIET), null);
  const shuffle = ucis(Array(6).fill('Nf3 Nf6 Ng1 Ng8').join(' '));
  assert.equal(certainEnd(shuffle), null);
  assert.equal(outcomeFor(certainEnd(MATE), 'w'), 'won'); assert.equal(outcomeFor(certainEnd(MATE), 'b'), 'lost');
  assert.equal(outcomeFor({ winner: null, term: 'stalemate' }, 'b'), 'draw'); assert.equal(outcomeFor(null, 'w'), null);
});
test('his side and result, both colours', () => {
  for (const color of ['w', 'b']) for (const [outcome, score] of [['won', 1], ['draw', 0.5], ['lost', 0]]) {
    const g = game({ color, outcome });
    assert.equal(g.color, color); assert.equal(resultScore(g.result), score, `${color} ${outcome}`);
  }
  assert.throws(() => game({ color: 'x' }), /side/); assert.throws(() => game({ outcome: null }), /result/);
  assert.throws(() => game({ ucis: QUIET.slice(0, 19) }), /short/);
  assert.equal(game({ ucis: MATE, outcome: 'won' }).term, 'checkmate');
  assert.equal(game({ ucis: MATE, outcome: 'lost' }).term, ''); // he says otherwise: nothing claims a mate
});
test('the missing fields are empty, never undefined or NaN, and it is marked', () => {
  const g = game();
  assert.equal(g.otb, true);
  assert.deepEqual([g.tc, g.url, g.opp, g.myElo, g.oppElo, g.eco, g.term, g.clk, g.ev], ['', '', '', 0, 0, '', '', [], []]);
  for (const [k, v] of Object.entries(g)) assert.ok(v !== undefined && !Number.isNaN(v) && v !== null, k);
  assert.equal(g.end, NOW); assert.equal(g.san.length, 22); assert.equal(g.uci.join(' '), QUIET.join(' '));
});
test('the same moves give the same id; typing them again finds the game', () => {
  const a = game(), b = game({ color: 'b', outcome: 'lost', opp: 'Somebody', now: NOW + 9999 });
  assert.equal(a.id, b.id); assert.equal(a.id, otbId(a.san)); assert.match(a.id, /^otb-[A-Za-z0-9]+$/);
  assert.notEqual(a.id, game({ ucis: MATE }).id);
  assert.equal(ridOf(a.id), a.id.replace('-', ''));
  assert.equal(findSame([a], QUIET, 'b'), a, 'typed by hand: the same game whatever side he says now');
  assert.equal(findSame([a], QUIET.slice(0, 21), 'w'), null);
  const site = { id: 'x1', color: 'w', uci: QUIET };
  assert.equal(findSame([site], QUIET, 'w'), site); assert.equal(findSame([site], QUIET, 'b'), null);
  assert.equal(findSame([site, a], QUIET, 'w'), a);
});
test('a name is cleaned and cut', () => {
  assert.equal(cleanName('  Some‮\nbody  '), 'Some body');
  assert.equal(cleanName('x'.repeat(90)).length, NAME_MAX); assert.equal(cleanName(undefined), ''); assert.equal(game({ opp: '   ' }).opp, '');
});
test('a site game is never taken for a typed one', () => {
  const typed = game({ opp: 'Somebody' }), site = { id: 's1', end: NOW + 60, color: 'w', opp: 'Somebody', oppElo: 0, uci: typed.uci, san: typed.san };
  const idx = new Map(); addKey(idx, typed);
  assert.equal(sameSynced(idx, site), null);
  assert.equal(sameSynced(idx, typed), typed);
});
test('PGN and link: his side, the result, the names; White and Black when a name is missing', () => {
  const h = o => Object.fromEntries(gameHeaders(game(o), { me: '', score: o.outcome === 'lost' ? 0 : 1 }));
  const w = h({ color: 'w', outcome: 'won' });
  assert.deepEqual([w.White, w.Black, w.Result, w.Event, w.Site], ['White', 'Black', '1-0', 'Over the board', '?']);
  for (const k of ['WhiteElo', 'BlackElo', 'TimeControl', 'Link', 'ECO', 'Termination']) assert.equal(w[k], undefined, k);
  const b = Object.fromEntries(gameHeaders(game({ color: 'b', outcome: 'lost', opp: 'Somebody' }), { me: 'me_name', score: 0 }));
  assert.deepEqual([b.White, b.Black, b.Result], ['Somebody', 'me_name', '1-0']);
  assert.match(fileName(game(), ''), /^me-vs-opponent-\d{4}-\d\d-\d\d\.pgn$/);
  const g = game(), link = gameLink({ headers: gameHeaders(g, { score: 1 }), san: g.san, labels: g.san.map(() => null), flip: false }, 'https://x.test/');
  const back = read(link.split('#g=')[1]); assert.deepEqual([back.white, back.black, back.result, back.san.length], ['White', 'Black', '1-0', 22]);
});
