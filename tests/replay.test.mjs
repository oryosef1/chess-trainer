// js/replay.js writes the positions lib/chess.js writes (core.js fensOf), or says it cannot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, playedFens } from '../js/core.js';
import { replayFens, attackedIn } from '../js/replay.js';

const uciOf = m => m.from + m.to + (m.promotion || '');
const gamesIn = o => (Array.isArray(o) ? o.flatMap(gamesIn) : o && typeof o === 'object' ? (Array.isArray(o.san) ? [o] : Object.values(o).flatMap(gamesIn)) : []);
const both = g => {
  const uci = Array.isArray(g.uci) && g.uci.length === g.san.length ? g.uci : null;
  assert.deepEqual(fensOf({ ...g, _fens: undefined }), playedFens(g, uci), g.id);
  return uci;
};

test('the positions of the games that ship, and of his backup', () => {
  const files = ['data/games-seed.json', 'data/games-seed-bi-p.json'].map(f => new URL('../' + f, import.meta.url));
  if (process.env.CT_BACKUP) files.push(process.env.CT_BACKUP);
  let n = 0, replayed = 0;
  for (const f of files) for (const g of gamesIn(JSON.parse(fs.readFileSync(f, 'utf8')))) {
    const uci = both(g); n++;
    if (uci && replayFens(new Chess(g.startFen || undefined).fen(), uci)) replayed++;
  }
  assert.ok(n > 100, `${n} games`);
  assert.equal(replayed, n, 'every real game is replayed, none falls back');
});

// random games from several starts: castling both ways, en passant (also pinned), promotions, rights lost by a capture on the corner
test('random games, move for move', () => {
  let seed = 7;
  const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const starts = [undefined, 'r3k2r/pppq1ppp/2n2n2/3pp3/3PP3/2N2N2/PPPQ1PPP/R3K2R w KQkq - 0 1', '4k3/1P4P1/8/2pP4/5p2/8/1p2P1p1/R3K2R w KQ c6 0 40', '8/8/8/8/k2p3R/8/4P3/4K3 w - - 0 1'];
  let moves = 0, ep = 0, castles = 0, promos = 0;
  for (let i = 0; i < 80; i++) {
    const startFen = starts[i % starts.length], c = new Chess(startFen), san = [], uci = [];
    for (let ply = 0; ply < 160 && !c.isGameOver(); ply++) {
      const all = c.moves({ verbose: true }), special = all.filter(m => /[ekq]/.test(m.flags) || m.promotion || m.piece === 'p');
      const m = special.length && rnd(2) ? special[rnd(special.length)] : all[rnd(all.length)];
      c.move(m.san); san.push(m.san); uci.push(uciOf(m)); moves++;
      if (m.flags.includes('e')) ep++; if (/[kq]/.test(m.flags)) castles++; if (m.promotion) promos++;
    }
    const g = { id: 'r' + i, startFen, san, uci };
    assert.ok(replayFens(new Chess(startFen).fen(), uci), 'replayed ' + i);
    both(g);
  }
  assert.ok(moves > 4000 && ep > 2 && castles > 20 && promos > 20, JSON.stringify({ moves, ep, castles, promos }));
});

test('what is not legal is not played: null, and fensOf answers as lib/chess.js does', () => {
  const start = new Chess().fen();
  for (const bad of ['e2e5', 'e1g1', 'g1g3', 'a1a2', 'd1d3', 'e7e5', 'x', '']) assert.equal(replayFens(start, [bad]), null, bad);
  assert.equal(replayFens('4k3/8/8/8/1b6/8/3N4/4K3 w - - 0 1', ['d2f3']), null, 'a pinned piece');
  assert.equal(replayFens('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', ['a7a8']), null, 'a promotion with no piece');
  assert.equal(replayFens('4kr2/8/8/8/8/8/8/4K2R w K - 0 1', ['e1g1']), null, 'castling through check');
  // the pawn may not take en passant: it would leave its king open along the rank, so no square is written
  assert.equal(replayFens('8/8/8/8/k2p3R/8/4P3/4K3 w - - 0 1', ['e2e4'])[1].split(' ')[3], '-');
  // a UCI that is not legal falls back to the game's SAN, as before
  const g = { id: 'b', san: ['e4', 'e5'], uci: ['e2e4', 'a1a5'] };
  assert.equal(fensOf({ ...g }).length, 3); both(g);
});

test('attackedIn answers as lib/chess.js isAttacked, on every square', () => {
  const g = gamesIn(JSON.parse(fs.readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'))).filter((x, i) => i % 9 === 0);
  let yes = 0;
  for (const x of g) for (const fen of fensOf({ ...x }).filter((f, i) => i % 3 === 0)) {
    const c = new Chess(fen);
    for (const by of ['w', 'b']) for (const f of 'abcdefgh') for (let r = 1; r <= 8; r++) {
      const a = c.isAttacked(f + r, by); if (a) yes++;
      assert.equal(attackedIn(fen, f + r, by), a, `${fen} ${f + r} ${by}`);
    }
  }
  assert.ok(yes > 5000, String(yes));
});
