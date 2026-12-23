// The shared game's link (js/gamelink.js): what goes in comes out, for real length games, promotions, castling and set-up positions; it stays short enough
// for a chat; a link that was cut, changed or made up gives null and never throws; game.html has Hebrew for every word it shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pack, read, gameLink, LINK_LABELS } from '../js/gamelink.js';
import { Chess } from '../lib/chess.js';

const rnd = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;
function randomGame(seed, max) { const r = rnd(seed), c = new Chess(), san = []; while (san.length < max && !c.isGameOver()) { const l = c.moves(); san.push(c.move(l[Math.floor(r() * l.length)]).san); } return { san, fen: c.fen() }; }
const BASE = { white: 'white_player', black: 'black-player', whiteElo: '1710', blackElo: '1698', date: '2026-12-21', opening: 'B01 Scandinavian Defense', result: '1-0', flip: false };

test('a game comes back as it went in: 60 random games, some to the last move, with labels and without', () => {
  for (let i = 1; i <= 60; i++) {
    const { san, fen } = randomGame(i * 977, i % 3 ? 90 : 400), labels = i % 2 ? san.map((_, k) => LINK_LABELS[(k * 7 + i) % LINK_LABELS.length] || null) : null;
    const g = read(pack({ ...BASE, flip: i % 4 === 0, result: ['*', '1-0', '0-1', '1/2-1/2'][i % 4], san, labels }));
    assert.deepEqual(g.san, san); assert.equal(g.fens.length, san.length + 1); assert.equal(g.fens.at(-1), fen); assert.equal(g.uci.length, san.length);
    assert.equal(g.flip, i % 4 === 0); assert.equal(g.result, ['*', '1-0', '0-1', '1/2-1/2'][i % 4]); assert.deepEqual(g.labels, labels);
    for (const k of ['white', 'black', 'whiteElo', 'blackElo', 'date', 'opening']) assert.equal(g[k], BASE[k]);
  }
});
test('a set-up position, Black to move, a promotion, Hebrew names; a long name is cut between letters', () => {
  const startFen = '8/8/8/8/8/k7/p7/2K5 b - - 3 57', g = read(pack({ ...BASE, white: 'שלום', black: 'א'.repeat(200), startFen, san: ['a1=Q+'] }));
  assert.equal(g.startFen, startFen); assert.equal(g.uci[0], 'a2a1q'); assert.equal(g.white, 'שלום'); assert.equal(g.black, 'א'.repeat(45));
});
test('the link of a 40 move game is short, and only the part after the # carries the game', () => {
  const { san } = randomGame(5, 80), u = gameLink({ headers: [['White', 'white_player'], ['Black', 'black-player'], ['Date', '2026.12.21'], ['Result', '0-1'], ['WhiteElo', 1710], ['Opening', 'B01 Scandinavian Defense']], san, labels: san.map(() => 'best'), flip: true }, 'https://x.test/chess-trainer/?dev#game/1');
  assert.ok(u.length < 340, u.length); assert.match(u, /^https:\/\/x\.test\/chess-trainer\/game\.html#g=1[A-Za-z0-9_-]+$/);
  const g = read(u.split('#g=')[1]); assert.equal(g.date, '2026-12-21'); assert.equal(g.whiteElo, '1710'); assert.equal(g.blackElo, ''); assert.equal(g.flip, true); assert.equal(g.startFen, null);
});
test('no moves, an illegal move or a set-up that is no position: no link', () => {
  assert.equal(pack({ ...BASE, san: [] }), null); assert.equal(pack({ ...BASE, san: ['e4', 'e4'] }), null); assert.equal(pack({ ...BASE, startFen: 'nonsense', san: ['e4'] }), null);
});
test('a cut, changed or made-up link gives null, never an error', () => {
  const p = pack({ ...BASE, san: randomGame(9, 60).san, labels: null });
  for (let i = 0; i < p.length; i++) assert.equal(read(p.slice(0, i)), null);
  const r = rnd(3); let same = 0;
  for (let i = 0; i < 400; i++) { const k = 1 + Math.floor(r() * (p.length - 1)), ch = 'ABCxyz019-_'[Math.floor(r() * 11)], q = p.slice(0, k) + ch + p.slice(k + 1); if (q === p) continue; const g = read(q); if (g) same++; }
  assert.ok(same <= 1, `${same} changed links still opened`); // (the last character has bits that carry nothing)
  for (const x of ['', '1', '2abc', '<script>', '1' + 'A'.repeat(5000), '1' + '_'.repeat(300)]) assert.equal(read(x), null);
});
test('game.html: every English word has Hebrew, and the names only go in as text', () => {
  const s = readFileSync(new URL('../js/gamepage.js', import.meta.url), 'utf8');
  const keys = n => [...new RegExp(`const ${n} = \\{([\\s\\S]*?)\\};`).exec(s)[1].replace(/'[^']*'/g, '').matchAll(/(\w+):/g)].map(m => m[1]).sort();
  assert.deepEqual(keys('HE'), keys('EN')); assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(s));
});
