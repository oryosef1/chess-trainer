// The Human opponent (js/maia.js, js/human.js; docs/specs/2026-12-19-human-bot.md): the weights file reads, the input and the move map are lc0's,
// a position and its colour-flipped mirror get the same answer, and humanMove returns a legal, plausible move.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { Chess } from '../lib/chess.js';
import * as M from '../js/maia.js';
const HU = await import('../js/human.js');

const file = l => new URL(`../models/maia1/maia-${l}.pb.gz`, import.meta.url);
const bytes = l => new Uint8Array(gunzipSync(readFileSync(file(l))));
const net = M.parseNet(bytes(1500));
HU.setLoader(async l => bytes(l));
const legal = fen => HU.legalUcis(fen);
const START = new Chess().fen();
const play = (...sans) => { const c = new Chess(), fens = [c.fen()]; for (const m of sans) { c.move(m); fens.push(c.fen()); } return { c, fens }; };

test('all nine nets are there, each the authors\' file (SHA256SUMS)', () => {
  const sums = readFileSync(new URL('../models/maia1/SHA256SUMS', import.meta.url), 'utf8').trim().split('\n');
  assert.equal(sums.length, 9);
  for (const l of M.LEVELS) assert.ok(existsSync(file(l)));
  for (const line of sums) { const [h, f] = line.split(/\s+/); assert.equal(createHash('sha256').update(readFileSync(new URL('../models/maia1/' + f, import.meta.url))).digest('hex'), h, f); }
});
test('the move map is lc0\'s 1858 moves, and every legal move of real positions has a place in it', () => {
  assert.equal(M.moveCount(), 1858);
  const games = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')).slice(0, 12);
  let n = 0;
  for (const g of games) { const c = new Chess(); for (const san of g.san) { for (const m of c.moves({ verbose: true })) { const u = m.from + m.to + (m.promotion || ''); assert.notEqual(M.moveIndex(u, c.turn() === 'b'), undefined, u + ' ' + c.fen()); n++; } c.move(san); } }
  assert.ok(n > 3000);
  assert.notEqual(M.moveIndex('a7a8q', false), undefined); assert.equal(M.moveIndex('a7a8n', false), M.moveIndex('a7a8', false), 'a knight promotion is the plain move, as in lc0');
  assert.equal(M.moveIndex('a2a1q', true), M.moveIndex('a7a8q', false), 'Black\'s moves are read from Black\'s side');
  assert.notEqual(M.moveIndex('e1g1', false), M.moveIndex('e1h1', false));
});
test('the input: 112 planes, our pieces first, the board turned for Black, castling, side to move, ones', () => {
  const x = M.encode([START]);
  assert.equal(x.length, 112 * 64);
  const plane = k => x.slice(k * 64, k * 64 + 64);
  assert.equal(plane(0).reduce((a, b) => a + b), 8); // pawns
  assert.equal(plane(0)[8], 1); assert.equal(plane(0)[15], 1); // rank 2
  assert.equal(plane(5)[4], 1); // our king on e1
  assert.equal(plane(11)[60], 1); // their king on e8
  for (const k of [104, 105, 106, 107, 111]) assert.equal(plane(k)[0], 1, 'plane ' + k);
  assert.equal(plane(108)[0], 0); assert.equal(plane(109)[0], 0);
  const b = M.encode(play('e4').fens);
  assert.equal(b.slice(5 * 64, 6 * 64)[4], 1, 'Black\'s king is "ours" on its own e1'); assert.equal(b.slice(108 * 64, 108 * 64 + 64)[0], 1, 'black to move');
  assert.equal(b.slice(0, 64)[8], 1, 'Black\'s pawns sit on the mover\'s second rank');
  // history: the 8 boards, newest first; before the start of the game there are none
  const h = M.encode(play('e4', 'e5', 'Nf3').fens);
  assert.equal(h.slice(13 * 64, 14 * 64).reduce((a, b) => a + b), 8, 'the previous board is there'); assert.equal(h.slice(4 * 13 * 64, 4 * 13 * 64 + 64).reduce((a, b) => a + b), 0, 'nothing before the game began');
  const fenOnly = M.encode(['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1']);
  assert.ok(fenOnly.slice(13 * 64, 26 * 64).some(v => v), 'a position from a FEN repeats itself as its own history');
});
test('startpos and the first replies are what players play', () => {
  const ps = M.moveProbs(net, [START], legal(START));
  assert.equal(ps.length, 20); assert.ok(Math.abs(ps.reduce((a, x) => a + x.p, 0) - 1) < 1e-9);
  assert.ok(['e2e4', 'd2d4'].includes(ps[0].uci) && ps[0].p > 0.4 && ps[0].p + ps[1].p > 0.8, JSON.stringify(ps.slice(0, 3)));
  const r = play('e4'); const q = M.moveProbs(net, r.fens, legal(r.c.fen()));
  assert.ok(['c7c5', 'e7e5'].includes(q[0].uci), q[0].uci);
});
test('a free queen is taken, by both sides', () => {
  const w = 'rnb1kbnr/pppp1ppp/8/4p3/4P2q/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1'; // Nxh4
  const pw = M.moveProbs(net, [w], legal(w)); assert.equal(pw[0].uci, 'f3h4'); assert.ok(pw[0].p > 0.6, JSON.stringify(pw[0]));
  const pb = M.moveProbs(net, [mirrorFen(w)], legal(mirrorFen(w))); assert.equal(pb[0].uci, 'f6h5', 'Black takes the queen too'); assert.ok(pb[0].p > 0.6);
});
// the colour-flipped mirror of a position (and of the game before it) must get the mirrored answer: the network sees the side to move from the bottom
const mirrorFen = f => { const [pl, st, ca, ep, hm, fm] = f.split(' '); const sw = ch => (ch === ch.toLowerCase() ? ch.toUpperCase() : ch.toLowerCase());
  const p2 = pl.split('/').reverse().map(r => [...r].map(ch => (/[a-zA-Z]/.test(ch) ? sw(ch) : ch)).join('')).join('/');
  const c2 = ca === '-' ? '-' : [...ca].map(sw).sort((a, b) => 'KQkq'.indexOf(a) - 'KQkq'.indexOf(b)).join('');
  return [p2, st === 'w' ? 'b' : 'w', c2, ep === '-' ? '-' : ep[0] + (9 - +ep[1]), hm, fm].join(' '); };
const mirrorUci = u => u.slice(0, 1) + (9 - +u[1]) + u.slice(2, 3) + (9 - +u[3]) + (u[4] || '');
test('a game and its colour-flipped mirror give the same input (but the side-to-move plane): White and Black are one code path', () => {
  const g = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'))[3];
  const c = new Chess(), fens = [c.fen()]; let agree = 0, n = 0;
  for (let i = 0; i < 40; i++) {
    const u = g.uci[i]; c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); fens.push(c.fen());
    if (i < 8) continue; // (the mirror of the start position is not the start position: its history would be copied, not empty)
    const here = fens.slice(-9), mir = here.map(mirrorFen), xa = M.encode(here), xb = M.encode(mir);
    for (let k = 0; k < xa.length; k++) if (k < 108 * 64 || k >= 109 * 64) assert.equal(xa[k], xb[k], `ply ${i} input ${k}`);
    const a = M.moveProbs(net, here, legal(here[8])), b = M.moveProbs(net, mir, legal(mir[8]));
    n++; if (mirrorUci(a[0].uci) === b[0].uci) agree++;
    for (const x of a.slice(0, 3)) assert.ok(Math.abs(b.find(y => y.uci === mirrorUci(x.uci)).p - x.p) < 0.15, `ply ${i}`); // the side-to-move plane may shift it a little
  }
  assert.ok(agree / n >= 0.9, `${agree} of ${n} top moves agree`);
});
test('every rating loads and answers a quiet position with a clear first choice', async () => {
  const pos = play('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'); const lg = legal(pos.c.fen());
  for (const l of M.LEVELS) { const ps = await HU.humanProbs({ fens: pos.fens, level: l, legal: lg }); assert.equal(ps.length, lg.length); assert.ok(ps[0].p > 0.2); }
});
test('humanMove: a legal move, seeded, and the opening comes from the model (e4 or d4 about nine times in ten)', async () => {
  let k = 0; const rng = () => ((k = (k * 1103515245 + 12345) % 2147483648) / 2147483648);
  const counts = {};
  for (let i = 0; i < 120; i++) { const u = await HU.humanMove({ fens: [START], level: 1500, rng, temperature: 1 }); counts[u] = (counts[u] || 0) + 1; assert.ok(legal(START).includes(u)); }
  assert.ok((counts.e2e4 + counts.d2d4) / 120 > 0.8, JSON.stringify(counts));
  assert.ok(Object.keys(counts).length >= 4, 'it varies: ' + JSON.stringify(counts));
  const t1 = await HU.humanProbs({ fens: [START], level: 1500 }), t5 = await HU.humanProbs({ fens: [START], level: 1500, temperature: HU.HUMAN_T });
  assert.ok(HU.HUMAN_T < 1 && t5[0].uci === t1[0].uci && t5[0].p > t1[0].p, 'the playing temperature keeps the order and favours what players play most');
  assert.equal(await HU.humanMove({ fens: ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'], level: 1500 }), null, 'stalemate: no move');
  assert.equal(HU.humanKey(1450), 'h1500'); assert.equal(HU.humanLevel('h1700'), 1700); assert.ok(HU.isHuman('h1100') && !HU.isHuman('1500') && !HU.isHuman('club'));
});
test('a position from a game: the history changes nothing about legality, and a lone FEN works as well', async () => {
  const fen = 'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N1P/PPP2PP1/R1BQ1RK1 b - - 0 8';
  for (const fens of [[fen], [fen, fen]]) { const m = await HU.humanMove({ fens, level: 1300 }); assert.ok(legal(fen).includes(m), m); }
});

test('a net that fails to load fails this move only: the next move asks again, and nothing is marked bad for the session', async () => {
  let calls = 0; HU.setLoader(async l => { if (++calls === 1) throw new Error('offline'); return bytes(l); });
  await assert.rejects(() => HU.humanMove({ fens: [START], level: 1500 }), /offline/);
  const u = await HU.humanMove({ fens: [START], level: 1500 }); assert.ok(legal(START).includes(u));
  assert.equal(calls, 2, 'asked again on the next move');
  HU.setLoader(async l => bytes(l));
});
test('at most 2 nets stay in memory (least recently used goes), and humanRelease lets them all go', async () => {
  HU.setLoader(async l => bytes(l));
  for (const l of [1100, 1300, 1500]) await HU.humanProbs({ fens: [START], level: l });
  assert.equal(HU.netsInMemory(), 2);
  await HU.humanProbs({ fens: [START], level: 1500 }); assert.equal(HU.netsInMemory(), 2);
  assert.ok(HU.humanActive()); HU.humanRelease(); assert.equal(HU.netsInMemory(), 0); assert.ok(!HU.humanActive());
  const u = await HU.humanMove({ fens: [START], level: 1900 }); assert.ok(legal(START).includes(u), 'a new game starts it again');
});
test('loadMaia reads the file gzipped or already unzipped (a server that sends Content-Encoding: gzip)', async () => {
  const gz = readFileSync(file(1500)), raw = gunzipSync(gz);
  const as = buf => async () => ({ ok: true, status: 200, arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
  for (const f of [as(gz), as(raw)]) { const n = await M.loadMaia(1500, { fetch: f }); const ps = M.moveProbs(n, [START], legal(START)); assert.ok(['e2e4', 'd2d4'].includes(ps[0].uci)); }
  await assert.rejects(() => M.loadMaia(1500, { fetch: async () => ({ ok: false, status: 404 }) }), /404/);
});
test('a position that does not start a game: its first board stands in for the missing history as in lc0 (fen_only); a game from move 1 has none before it', () => {
  const fen = 'r2q1rk1/ppp2ppp/2np1n2/2b1p3/2B1P1b1/2NP1N1P/PPP2PP1/R1BQ1RK1 b - - 0 8';
  const one = M.encode([fen]), copy = M.encode([fen], { fill: 'copy' }), none = M.encode([fen], { fill: 'none' });
  assert.equal(M.FILL, 'copy'); assert.deepEqual(one, copy);
  assert.ok(copy.slice(13 * 64, 14 * 64).some(v => v), 'board 2 is a copy'); assert.ok(!none.slice(13 * 64, 26 * 64).some(v => v), 'none leaves them empty');
  assert.deepEqual(copy.slice(0, 13 * 64), none.slice(0, 13 * 64), 'the current board is the same either way');
  // a game played from move 1 (the real history) is not the same as the lone FEN: the previous boards are the real ones
  const g = play('e4', 'e5', 'Nf3', 'Nc6', 'Bb5'), real = M.encode(g.fens), lone = M.encode([g.fens[g.fens.length - 1]]);
  assert.notDeepEqual(real.slice(13 * 64, 26 * 64), lone.slice(13 * 64, 26 * 64));
  assert.ok(!real.slice(6 * 13 * 64, 7 * 13 * 64).some(v => v), 'nothing before the game began, whatever the fill');
});
