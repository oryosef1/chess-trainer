// A synthetic player for Play a person (tests/persbot.test.mjs, e2e/persbot.mjs): 25 games with known lines, so every count is known. A line is played as written,
// then the game goes on with seeded random legal moves to 40 plies (they differ from game to game, so they never make a book position of their own).
import { Chess } from '../../lib/chess.js';

// [colour he plays, speed, his rating, [scores of the games of this line], the line]
export const LINES = [
  ['w', 'rapid', 1680, [1, 1, 1, 1, 1, 1, 1, 0, 0, 0.5], 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7'],
  ['w', 'blitz', 1500, [1, 1, 0, 0, 1, 0], 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8'],
  ['w', 'rapid', 1680, [1, 0.5, 0, 1], 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7'],
  ['w', 'rapid', 1680, [0], 'g3 e5 Bg2 Nf6 d3 d5 Nf3 Nc6'],
  ['b', 'rapid', 1680, [1, 1, 1, 0, 1, 0.5, 1, 0], 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6'],
  ['b', 'rapid', 1680, [1, 0, 0, 0.5], 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6'],
  ['b', 'blitz', 1500, [1, 1, 0, 1, 0], 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6'],
  ['b', 'blitz', 1500, [1, 0], 'd4 e6 c4 Nf6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6'], // the same position as the line above after 3...Bb4: a transposition
];
export const USER = 'fixtureplayer';
export const SPEED = { w: 'rapid' };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const extend = (san, n, seed) => {
  const c = new Chess(), r = rng(seed), out = [];
  for (const m of san) { c.move(m); out.push(m); }
  while (out.length < n && !c.isGameOver()) { const ms = c.moves(); const m = ms[Math.floor(r() * ms.length)]; c.move(m); out.push(m); }
  return out;
};
// -> [{ color, score, san, speed, end, hisElo, oppElo }] oldest first, scouted-game shape (js/scout.js)
export function games(n = 40) {
  const out = []; let k = 0, end = 1790000000;
  for (const [color, speed, elo, scores, line] of LINES) {
    for (const score of scores) { k++; out.push({ color, score, san: extend(line.split(' '), n, k * 7919), speed, end: end += 3600, hisElo: elo, oppElo: elo - 20 }); }
  }
  return out;
}
