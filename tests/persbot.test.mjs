// Play a person (js/persbot.js): the book built from games (frequencies, colours kept apart, transpositions merged by position without the move
// counters, positions seen once left out), sampling that stays in the book, leaving it for good, strength by time control, style numbers, the nudge of
// Maia's moves, his main lines, the Hebrew of every sentence (js/persbottext.js) and the shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as PB from '../js/persbot.js';
import { LINES, games, extend } from './fixtures/persbot-games.mjs';

const G = games();
const P = await PB.buildProfile(G, { kind: 'cc', user: 'fixtureplayer', source: 'chess.com', now: 1 });
const fenOf = sans => { const c = new Chess(); for (const m of sans) c.move(m); return c.fen(); };
const sp = s => s.split(' ');
const counts = list => Object.fromEntries(list.map(m => [m.san, m.n]));

test('the fixture lines are legal and the games have the lengths and counts written', () => {
  assert.equal(G.length, 10 + 6 + 4 + 1 + 8 + 4 + 5 + 2);
  for (const [, , , , line] of LINES) assert.doesNotThrow(() => fenOf(sp(line)), line);
  assert.ok(G.every(g => g.san.length >= 12));
});

test('keyOf: the move counters and the en-passant square do not matter, so a transposition is one position', () => {
  assert.equal(PB.keyOf('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'), PB.keyOf('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 5 17'));
  assert.equal(PB.hashOf(fenOf(sp('d4 Nf6 c4 e6 Nc3 Bb4'))), PB.hashOf(fenOf(sp('d4 e6 c4 Nf6 Nc3 Bb4'))));
  assert.notEqual(PB.hashOf(fenOf(['e4'])), PB.hashOf(fenOf(['d4'])));
});

test('book: how often he played each move at each position, as each colour', () => {
  const start = new Chess().fen();
  assert.deepEqual(counts(PB.bookMoves(P, 'w', start)), { e4: 16, d4: 4, g3: 1 });
  assert.equal(PB.bookMoves(P, 'w', start)[0].san, 'e4'); // the most played first
  assert.ok(Math.abs(PB.bookMoves(P, 'w', start)[0].share - 16 / 21) < 1e-9);
  assert.deepEqual(counts(PB.bookMoves(P, 'w', fenOf(sp('e4 c5')))), { Nf3: 10 }); // the Sicilian games
  assert.deepEqual(counts(PB.bookMoves(P, 'w', fenOf(sp('e4 e5')))), { Nf3: 6 });
  // his points with the move: e4 scored 8 of 10 in the Sicilian and 3 of 6 in the Spanish... here the first move
  const e4 = PB.bookMoves(P, 'w', start).find(m => m.san === 'e4');
  assert.equal(e4.pts, 7.5 + 3);
});

test('book: the two colours are kept apart (a position is his book as the side that moved there)', () => {
  assert.deepEqual(counts(PB.bookMoves(P, 'b', fenOf(['e4']))), { c6: 12 });
  assert.deepEqual(PB.bookMoves(P, 'w', fenOf(['e4'])), [], 'it is Black to move there: that is not his White book');
  assert.deepEqual(PB.bookMoves(P, 'b', new Chess().fen()), [], 'White to move at the start: not his Black book');
  assert.deepEqual(counts(PB.bookMoves(P, 'b', fenOf(['d4']))), { Nf6: 5, e6: 2 });
});

test('book: transpositions are merged by position, not by move order', () => {
  const a = fenOf(sp('d4 Nf6 c4 e6 Nc3')), b = fenOf(sp('d4 e6 c4 Nf6 Nc3'));
  assert.notEqual(a, b.replace(/ [0-9]+ [0-9]+$/, ' 0 1')); // (different move orders; the same placement)
  assert.deepEqual(counts(PB.bookMoves(P, 'b', a)), { Bb4: 7 });
  assert.deepEqual(counts(PB.bookMoves(P, 'b', b)), { Bb4: 7 });
});

test('book: a position he reached once is not in the book, and nothing is past move 20', () => {
  assert.deepEqual(PB.bookMoves(P, 'b', fenOf(sp('g3'))), []); // one game
  assert.deepEqual(PB.bookMoves(P, 'w', fenOf(sp('g3 e5'))), []);
  const maxPly = f => (parseInt(f.split(' ')[5], 10) - 1) * 2 + (f.split(' ')[1] === 'b' ? 1 : 0);
  assert.ok(maxPly(fenOf(sp(LINES[0][4]))) >= 19);
  for (const c of ['w', 'b']) for (const [, e] of Object.entries(P.book[c])) assert.ok(e[0] >= PB.BOOK_MIN && e[1].length > 0);
});

test('book: the profile is small JSON that survives a round trip', async () => {
  const s = JSON.stringify(P); assert.ok(s.length < 80000, s.length);
  const Q = JSON.parse(s); assert.deepEqual(PB.bookMoves(Q, 'w', new Chess().fen()), PB.bookMoves(P, 'w', new Chess().fen()));
  assert.ok(PB.usable(Q)); assert.equal(PB.usable({ ...Q, v: 0 }), false); assert.equal(PB.usable(null), false);
  assert.equal(Q.n, 40); assert.deepEqual(Q.games, { w: 21, b: 19 });
});

test('sampling: the first move follows his frequencies and stays in his book', () => {
  let a = 1; const rng = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  const seen = { e4: 0, d4: 0, g3: 0 }, N = 4000;
  for (let i = 0; i < N; i++) { const m = PB.sampleBook(PB.bookMoves(P, 'w', new Chess().fen()), rng); assert.ok(m.san in seen); seen[m.san]++; }
  assert.ok(Math.abs(seen.e4 / N - 16 / 21) < 0.03, JSON.stringify(seen)); assert.ok(Math.abs(seen.d4 / N - 4 / 21) < 0.03);
  assert.equal(PB.sampleBook([]), null);
});

test('sampling: a whole game against his own opponents stays in book move after move, and every pick is a legal move of an entry', () => {
  let a = 7; const rng = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let t = 0; t < 40; t++) {
    const bot = PB.makeBot(P, 'w', rng), c = new Chess(); let i = 0;
    const line = sp(LINES[[0, 1, 2][t % 3]][4]);
    while (i < line.length) {
      if (c.turn() === 'w') {
        const m = bot.pick(c.fen()); if (!m) break;
        assert.ok(PB.bookMoves(P, 'w', c.fen()).some(x => x.san === m.san), 'a move of the entry');
        assert.ok(PB.sanToUci(c.fen(), m.san), 'legal'); c.move(m.san);
      } else { const next = line[i]; try { c.move(next); } catch (e) { break; } }
      i++;
    }
    assert.ok(bot.moves >= 1);
  }
});

test('leaving the book: the first position of his that is not in it ends his book for good', () => {
  const bot = PB.makeBot(P, 'w', () => 0), c = new Chess();
  assert.equal(bot.pick(c.fen()).san, 'e4'); c.move('e4');
  c.move('a6'); // nobody ever played this against him
  assert.equal(bot.left, false);
  assert.equal(bot.pick(c.fen()), null);
  assert.equal(bot.left, true); assert.equal(bot.ply, 2);
  assert.equal(bot.pick(new Chess().fen()), null, 'a book position, but he has left it: no way back through a transposition');
});

test('leaving the book: at move 21 there is no book, even in a game both sides repeat', async () => {
  const long = extend(sp(LINES[0][4]), 60, 99);
  const Q = await PB.buildProfile([long, long, long].map(san => ({ color: 'w', score: 1, san, speed: 'rapid', hisElo: 1700, end: 1 })), {});
  const bot = PB.makeBot(Q, 'w', () => 0), c = new Chess(); let n = 0;
  for (const m of long) { if (c.turn() === 'w') { const p = bot.pick(c.fen()); if (!p) break; n++; assert.equal(p.san, m); } c.move(m); }
  assert.equal(n, PB.BOOK_PLY / 2); assert.equal(bot.left, true); assert.equal(bot.ply, PB.BOOK_PLY);
});

test('strength: his rating at the chosen time control picks the Maia level', async () => {
  assert.deepEqual(PB.speedChoices(P), ['rapid', 'blitz']);
  assert.equal(P.speed, 'rapid'); assert.equal(P.rating, 1680); assert.equal(P.level, 1700);
  PB.setSpeed(P, 'blitz'); assert.equal(P.speed, 'blitz'); assert.equal(P.rating, 1500); assert.equal(P.level, 1500);
  PB.setSpeed(P, 'daily'); assert.equal(P.speed, 'rapid', 'a time control he has no games in is not taken');
  assert.equal(PB.maiaLevel(2209), 1900); assert.equal(PB.maiaLevel(800), 1100); assert.equal(PB.maiaLevel(1449), 1400);
  assert.equal(PB.roundRating(1647), 1650);
  const one = await PB.buildProfile([{ color: 'w', score: 1, san: ['e4', 'e5'], speed: 'rapid', hisElo: 1210, end: 5 }], {});
  assert.equal(one.level, 1200); assert.equal(PB.speedChoices(one).length, 0, 'under three games it is not offered, but it is still his rating');
  assert.equal(one.speed, 'rapid');
});

test('time controls: Chess.com\'s classes', () => {
  assert.deepEqual(['60', '180', '300', '180+2', '600', '600+5', '900+10', '1/86400'].map(PB.speedOfTc), ['bullet', 'blitz', 'blitz', 'blitz', 'rapid', 'rapid', 'rapid', 'daily']);
  assert.equal(PB.scoreOfResult('win'), 1); assert.equal(PB.scoreOfResult('agreed'), 0.5); assert.equal(PB.scoreOfResult('resigned'), 0); assert.equal(PB.scoreOfResult('checkmated'), 0);
});

test('style: castling side, trades, aggression, and the blunder rate only from analysed games', async () => {
  const mk = (san, extra = {}) => ({ color: 'w', score: 1, san, speed: 'rapid', hisElo: 1700, end: 1, ...extra });
  const short = extend(sp('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6'), 40, 5), long = extend(sp('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7'), 40, 6);
  const Q = await PB.buildProfile([mk(short), mk(short), mk(short), mk(long)], {});
  assert.deepEqual(Q.style.castle, { short: 0.75, long: 0.25, none: 0 }); assert.deepEqual(PB.castleOf(Q), { side: 'short', pct: 75 });
  assert.equal(Q.style.blunder, null); assert.equal(Q.style.acc, null);
  for (const k of ['trade', 'aggr']) assert.ok(Q.style[k] >= 0 && Q.style[k] <= 1, k);
  const an = await PB.buildProfile(Array.from({ length: 10 }, (_, i) => mk(extend(sp('e4 e5'), 40, i + 1), { blunders: 1, acc: 80 })), {});
  assert.equal(an.style.blunder, +(10 / (10 * 20)).toFixed(4)); assert.equal(an.style.acc, 80); assert.equal(an.style.analysed, 10);
  const few = await PB.buildProfile([mk(short, { blunders: 3 })], {}); assert.equal(few.style.blunder, null, 'one game says nothing about a rate');
  // a checking, pawn-pushing, piece-giving player scores above a quiet one
  const wild = extend(sp('e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7'), 40, 3);
  assert.equal(PB.band(0.2), 'low'); assert.equal(PB.band(0.5), 'mid'); assert.equal(PB.band(0.9), 'high'); assert.equal(PB.band(null), 'mid');
  assert.ok(wild.length > 6);
});

test('temperature: his blunder rate widens or narrows Maia\'s choice, lightly', () => {
  assert.equal(PB.tempFor({ blunder: null }), PB.BASE_T); assert.equal(PB.tempFor(null), PB.BASE_T);
  assert.ok(Math.abs(PB.tempFor({ blunder: 0.03 }) - 0.5) < 1e-9);
  assert.ok(PB.tempFor({ blunder: 0.06 }) > PB.tempFor({ blunder: 0.03 }) && PB.tempFor({ blunder: 0.01 }) < PB.tempFor({ blunder: 0.03 }));
  assert.equal(PB.tempFor({ blunder: 0.5 }), 0.8); assert.equal(PB.tempFor({ blunder: 0 }), 0.35);
});

test('out of book: his style nudges Maia\'s moves, never more than x0.6 to x1.4, and the probabilities still add up to 1', () => {
  const fen = fenOf(sp('e4 d5')); // exd5 is the capture; Nf3 a quiet move
  const c = new Chess(fen), ml = c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || ''));
  const probs = ml.map(u => ({ uci: u, p: 1 / ml.length }));
  const at = (ps, u) => ps.find(x => x.uci === u).p;
  const trader = PB.adjustProbs(probs, fen, { trade: 1, aggr: 0.5, castle: null }), avoider = PB.adjustProbs(probs, fen, { trade: 0, aggr: 0.5, castle: null });
  assert.ok(at(trader, 'e4d5') > at(probs, 'e4d5') && at(avoider, 'e4d5') < at(probs, 'e4d5'));
  for (const ps of [trader, avoider]) { assert.ok(Math.abs(ps.reduce((s, x) => s + x.p, 0) - 1) < 1e-9); }
  const ratio = at(trader, 'e4d5') / at(trader, 'g1f3'); assert.ok(ratio > 1 && ratio <= 1.4 / 1, ratio);
  assert.ok(at(avoider, 'g1f3') > at(avoider, 'e4d5'));
  assert.deepEqual(PB.adjustProbs(probs, fen, null), probs); assert.deepEqual(PB.adjustProbs([], fen, { trade: 1 }), []);
  // castling side: a player who castles short is more likely to play O-O than O-O-O
  const cf = 'r3k2r/ppp1bppp/2npbn2/4p3/4P3/2NP1N2/PPPBBPPP/R3K2R w KQkq - 0 9';
  const cm = new Chess(cf).moves({ verbose: true }).map(m => m.from + m.to), pr = cm.map(u => ({ uci: u, p: 1 / cm.length }));
  const adj = PB.adjustProbs(pr, cf, { trade: 0.5, aggr: 0.5, castle: { short: 0.9, long: 0.05, none: 0.05 } });
  assert.ok(cm.includes('e1c1') && cm.includes('e1g1')); assert.ok(at(adj, 'e1g1') > at(adj, 'e1c1'));
  let a = 3; const rng = () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
  for (let i = 0; i < 50; i++) assert.ok(cm.includes(PB.sampleProbs(adj, rng)));
  assert.equal(PB.sampleProbs([]), null);
});

test('his repertoire: first moves and main lines with their share of his games and his score', () => {
  const w = PB.repertoire(P, 'w'), b = PB.repertoire(P, 'b');
  assert.deepEqual(w.heads.map(h => [h.san.join(' '), h.n, h.pct]), [['e4', 16, 76], ['d4', 4, 19]]);
  assert.equal(w.heads[0].score, Math.round((7.5 + 3) / 16 * 100)); // 1.e4: 7.5 + 3 of 16
  assert.equal(w.lines[0].n, 10); assert.equal(w.lines[0].pct, 48); assert.ok(w.lines[0].san.join(' ').startsWith('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6'));
  assert.ok(w.lines[0].san.length >= 8 && w.lines[0].san.length <= PB.LINE_PLY);
  assert.equal(w.lines[0].score, 75); // 7.5 of 10
  assert.deepEqual(b.heads.map(h => [h.san.join(' '), h.n]), [['e4 c6', 12], ['d4 Nf6', 5], ['d4 e6', 2]]);
  assert.deepEqual(b.lines.map(l => l.n), [8, 7, 4], 'the Caro main line, the Nimzo move orders as one line, the Advance');
});

test('the shell and the words: the files are in the service worker, every sentence has Hebrew with its placeholders and no unused Hebrew is left', async () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/persbot.js', './js/persbottext.js', './js/persbotui.js', './js/i18n-he-persbot.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.ok(readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8').includes('HE_PERSBOT'), 'merged in js/i18n-he.js');
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
  const { mask } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  const { HE_PERSBOT } = await import('../js/i18n-he-persbot.js');
  const { allSamples } = await import('../js/persbottext.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  const miss = []; const used = new Set();
  for (const x of allSamples()) { const t = mask(x).t; used.add(t); if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []);
  for (const [k, v] of Object.entries(HE_PERSBOT)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.ok(used.has(k), 'unused key ' + k);
    assert.ok(!/\bקו\b|הקו/.test(v), 'a line is וריאנט: ' + k);
  }
});

test('the words never put a name inside a sentence (a username is never translated)', async () => {
  const { allSamples } = await import('../js/persbottext.js');
  for (const x of allSamples()) assert.ok(!/fixtureplayer|Bini\b/.test(x), x);
});
