// The weak coach (js/level.js, js/weakbot.js): a player under 1000 gets an opponent at his level, one that leaves pieces to be taken,
// misses one-move threats, takes a free piece most of the time and never moves at random.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { ratedLevel, playerLevel, isLow, weakCoach, weakStart, weakNext } from '../js/level.js';
import { weakMove, weakParams, takes, leaves, uciOf } from '../js/weakbot.js';

const seeded = (seed = 5) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const many = (fen, level, n = 300, lines = []) => { const rnd = seeded(), out = []; for (let i = 0; i < n; i++) out.push(weakMove({ fen, level, lines, rnd })); return out; };
const share = (list, f) => list.filter(f).length / list.length;

test('the level: his games, else what he said, else ten puzzles; an assumed number does not count', () => {
  assert.equal(ratedLevel([500, 400, 450], 1500), 450);
  assert.equal(ratedLevel([], 700), 700);
  assert.equal(ratedLevel([], null), null);
  assert.equal(playerLevel({ elos: [], self: 600, unrated: true }), null);
  assert.equal(playerLevel({ elos: [], self: 600, unrated: true, puz: { games: 9, rating: 500 } }), null);
  assert.equal(playerLevel({ elos: [], self: 600, unrated: true, puz: { games: 10, rating: 520 } }), 520);
  assert.equal(playerLevel({ elos: [440], self: 600, unrated: true }), 440);
  assert.equal(playerLevel({}), null);
  assert.ok(isLow(1200) && !isLow(1250) && !isLow(null));
});

test('the coach is weak under 1000, starts at his level and moves with the results', () => {
  assert.ok(weakCoach(440) && weakCoach(950) && !weakCoach(1000) && !weakCoach(null));
  assert.equal(weakStart(440), 450);
  assert.equal(weakStart(150), 400);
  assert.equal(weakStart(990), 1000);
  assert.equal(weakNext(450, 1), 500);
  assert.equal(weakNext(450, 0), 400);
  assert.equal(weakNext(450, 0.5), 450);
  assert.equal(weakNext(400, 0), 400);
  assert.equal(weakNext(1100, 1), 1100);
});

test('a higher level hangs and misses less, and takes more', () => {
  const [a, b, c] = [400, 600, 900].map(weakParams);
  for (const k of ['hang', 'miss', 'grab', 'own', 'window']) assert.ok(a[k] > b[k] && b[k] > c[k], k);
  for (const k of ['free', 'mate']) assert.ok(a[k] < b[k] && b[k] < c[k], k);
});

// Black has just left a knight on e5 for nothing; White to move
const FREE = 'r1bqkb1r/pppp1ppp/5n2/4n3/4P3/2N5/PPPP1PPP/R1BQKB1R w KQkq - 0 5';
const FREE2 = '4k3/8/8/3n4/8/8/3Q4/4K3 w - - 0 1';

test('a piece left for free is taken most of the time, not always', () => {
  assert.equal(takes(new Chess(FREE2))[0].uci, 'd2d5');
  for (const [level, lo, hi] of [[400, 0.55, 0.85], [900, 0.85, 1]]) {
    const s = share(many(FREE2, level), m => m.uci === 'd2d5');
    assert.ok(s >= lo && s <= hi, `${level}: ${s}`);
  }
});

// his bishop on c4 is attacked by the b5 pawn (a one-move threat)
const THREAT = 'rnbqkbnr/p1pp1ppp/8/1p2p3/2B1P3/8/PPPP1PPP/RNBQK1NR w KQkq - 0 3';

test('a one-move threat is missed now and then, more often lower down', () => {
  const lost = m => leaves(THREAT, new Chess(THREAT).moves({ verbose: true }).find(x => uciOf(x) === m.uci)).loss >= 2;
  const low = share(many(THREAT, 400), lost), high = share(many(THREAT, 900), lost);
  assert.ok(low > 0.35 && high < 0.35 && low > high * 2, `${low} ${high}`);
  assert.ok(high > 0.03, 'and he does miss it sometimes');
});

test('it leaves a piece to be taken now and then, and never moves at random', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3', all = new Chess(fen).moves({ verbose: true });
  const moves = many(fen, 400, 600);
  const hung = share(moves, m => leaves(fen, all.find(x => uciOf(x) === m.uci)).loss >= 2);
  assert.ok(hung > 0.05 && hung < 0.45, String(hung));
  // a few natural moves, not the whole list: the moves a player would not think of never come
  const used = new Set(moves.map(m => m.uci));
  assert.ok(used.size < all.length / 2 + 4, `${used.size} of ${all.length}`);
  for (const silly of ['a8b8', 'e8e7', 'h7h5']) assert.ok(share(moves, m => m.uci === silly) < 0.02, silly);
});

test('the engine lines are used, within the level\'s window', () => {
  const fen = new Chess().fen(), lines = [{ t: 'c', v: 40, pv: ['e2e4'] }, { t: 'c', v: 30, pv: ['d2d4'] }, { t: 'c', v: -400, pv: ['g2g4'] }];
  const moves = many(fen, 900, 300, lines);
  assert.ok(share(moves, m => m.kind === 'line') > 0.5);
  assert.equal(moves.filter(m => m.uci === 'g2g4' && m.kind === 'line').length, 0);
});

test('no move in a mated position; a mate in one is mostly seen', () => {
  assert.equal(weakMove({ fen: 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3', level: 400 }), null);
  assert.ok(share(many('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 900), m => m.uci === 'd1d8') > 0.85);
});

test('the app: the coach and the play-outs use it for a weak player; the files are shipped', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const app = read('js/app.js');
  assert.ok(app.includes("from './level.js'") && app.includes("from './weakbot.js'"));
  assert.match(app, /weakMove\(\{/);
  for (const f of ['js/level.js', 'js/weakbot.js']) {
    assert.ok(read('sw.js').includes(`'./${f}'`), `${f} in SHELL`);
    assert.match(read('index.html'), new RegExp(`<link rel="modulepreload" href="${f}(\\?v=ct-v\\d+)?">`), `${f} preloaded`);
  }
});
