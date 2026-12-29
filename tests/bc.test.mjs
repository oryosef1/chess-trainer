// Drill A builder (js/bc.js): blunder answers, the safe rule, excluded kinds. Real data runs only with CT_BACKUP.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, classifyGame } from '../js/core.js';
import { blunderItem, safeItem, bcPool, itemAt, replyLabel, bcId, bcFacts, itemRating, blunderPool, bcConsequence, amountWords } from '../js/bc.js';

const SAN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'O-O', 'd6', 'Bg5', 'h6', 'Bh4', 'g5', 'Nxg5', 'hxg5', 'Bxg5'];
function game() {
  const c = new Chess(), uci = [];
  for (const s of SAN) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const fens = fensOf({ san: SAN });
  // an eval for every position; the lines below are the stored engine lines
  const ev = fens.map(() => ({ l: [{ t: 'c', v: 0, pv: [] }] }));
  const line = (i, v, pv) => { ev[i] = { l: [{ t: 'c', v, pv }] }; };
  line(8, 20, ['e1g1']); line(9, 20, ['d7d6']);               // O-O: quiet, safe (he had Bxf2+)
  line(12, 20, ['g5h4']); line(13, 20, ['g7g5']);               // Bh4 and the stored reply g5: no pv problems
  line(14, 20, ['f3g5']); line(15, -300, ['h6g5', 'c1g5', 'f6e4']); // Nxg5? loses a piece to hxg5
  line(10, 20, ['c1g5']); line(11, 20, ['h7h6']);
  return { id: 'fx', san: SAN, uci, color: 'w', ev, clk: [], tc: '600', result: 'loss' };
}
const ev = (ply, sev, kind, drop = 30) => ({ ply, sev, kind, drop, uci: game().uci[ply], san: SAN[ply] });

test('blunder item: the answer is the stored line\'s first move and is legal', () => {
  const g = game(), it = blunderItem(g, ev(14, 'blunder', 'hung'));
  assert.equal(it.answer, g.ev[15].l[0].pv[0]); assert.equal(it.answer, 'h6g5');
  assert.equal(it.id, bcId('fx', 14)); assert.equal(it.label, 'capture');
  assert.ok(new Chess(fensOf(g)[15]).moves({ verbose: true }).some(m => m.from + m.to === it.answer));
  assert.equal(bcFacts(g, it).replySan, 'hxg5');
});
test('missed, slip, deep, endgame events and mistakes are excluded', () => {
  const g = game();
  for (const k of ['missed', 'slip', 'deep', 'endgame']) assert.equal(blunderItem(g, ev(14, 'blunder', k)), null, k);
  assert.equal(blunderItem(g, ev(14, 'mistake', 'hung')), null);
  assert.ok(blunderItem(g, ev(14, 'blunder', 'tactic')) && blunderItem(g, ev(14, 'blunder', 'ignored')));
});
test('a missing or illegal stored line gives no item', () => {
  const g = game(); g.ev[15] = { l: [] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  g.ev[15] = { l: [{ t: 'c', v: -300, pv: ['a1a8'] }] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  g.ev[15] = { l: [{ t: 'c', v: -300, pv: [] }] };
  assert.equal(blunderItem(g, ev(14, 'blunder', 'hung')), null);
  assert.equal(blunderItem({ ...game(), ev: null }, ev(14, 'blunder', 'hung')), null);
});
test('safe item: within 5 points, a real temptation, a legal stored reply', () => {
  const g = game(), it = safeItem(g, 8);
  assert.ok(it && it.kind === 'safe' && it.answer === null);
  assert.ok(new Chess(fensOf(g)[9]).moves({ verbose: true }).some(m => m.from + m.to === it.tempt));
  assert.equal(bcFacts(g, it).temptSan, 'Bxf2+');
  assert.equal(safeItem(g, 14), null, 'a blunder is never safe');
  assert.equal(safeItem(g, 2), null, 'book moves are skipped');
  assert.equal(safeItem(g, 9), null, 'not his turn');
  g.ev[9].l[0].v = -60; assert.equal(safeItem(g, 8), null, 'the win chance dropped by more than 5');
  const g2 = game(); g2.ev[9].l[0].pv = []; assert.equal(safeItem(g2, 8), null, 'no stored line');
});
test('pool: blunders and safes never overlap, ids are bc-<game>-<ply>, itemAt rebuilds them', () => {
  const g = game(), events = [ev(14, 'blunder', 'hung'), ev(12, 'blunder', 'missed')];
  const P = bcPool([g], () => events);
  assert.deepEqual(P.blunders.map(x => x.ply), [14]);
  assert.ok(P.safes.length >= 1 && P.safes.every(x => x.ply !== 14 && x.ply !== 12 && x.id === bcId('fx', x.ply)));
  assert.equal(itemAt(g, events, 14).kind, 'blunder'); assert.equal(itemAt(g, events, 8).kind, 'safe'); assert.equal(itemAt(g, events, 12), null);
  assert.ok(itemRating(P.blunders[0]) > 1000);
});
// A game from a FEN (White to move, his side): `moves` are played from it, and the position after his last move but one reply is judged 0.00
// with the given stored reply.
const fromFen = (startFen, moves, reply) => {
  const c = new Chess(startFen), uci = [], san = [];
  for (const s of moves) { const m = c.move(s); san.push(m.san); uci.push(m.from + m.to); }
  const ev = [...san, null].map(() => ({ l: [{ t: 'c', v: 0, pv: [] }] }));
  ev[san.length] = { l: [{ t: 'c', v: 0, pv: [reply] }] };
  return { id: 'fen', startFen, color: 'w', san, uci, ev, clk: [], tc: '600', result: 'loss' };
};
const SHUFFLE = ['Kf1', 'Kh8', 'Ke1', 'Kg8', 'Kf1', 'Kh8', 'Ke1', 'Kg8']; // eight plies: a safe item is never one of the first eight
test('safe item: a check that only gives a piece away tempts nobody; a capture does', () => {
  const nothing = fromFen('1r4k1/5ppp/8/8/8/3B4/4PPPP/4K3 w - - 0 30', [...SHUFFLE, 'h3'], 'g8f8'); // Rb1+ just gives the rook to the bishop
  assert.equal(safeItem(nothing, 8), null);
  const knight = fromFen('1r4k1/5ppp/8/8/8/3B4/4PPPP/1N2K3 w - - 0 30', [...SHUFFLE, 'h3'], 'g8f8'); // Rxb1+ takes a knight
  assert.equal(bcFacts(knight, safeItem(knight, 8)).temptSan, 'Rxb1+');
});
test('unsafe item: not offered where he already stood under 30% before the move', () => {
  const g = fromFen('1r4k1/5ppp/8/8/8/8/4PPPP/1N2K3 w - - 0 30', ['h3'], 'b8b1'), e = wb => [{ ply: 0, sev: 'blunder', kind: 'hung', drop: 20, wb, uci: 'h2h3', san: 'h3' }];
  assert.deepEqual(blunderPool([g], () => e(29)), []); assert.equal(itemAt(g, e(29), 0), null);
  assert.equal(blunderPool([g], () => e(30)).length, 1); assert.equal(itemAt(g, e(30), 0).answer, 'b8b1');
});
test('labels: check, capture, quiet', () => {
  const f = fensOf({ san: SAN });
  assert.equal(replyLabel(f[15], 'h6g5'), 'capture'); assert.equal(replyLabel(f[9], 'c5f2'), 'check'); assert.equal(replyLabel(f[9], 'd7d6'), 'quiet'); assert.equal(replyLabel(f[9], 'a1a8'), null);
});

const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
test('real data: at least 20 blunder items from the backup\'s games', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const bk = JSON.parse(readFileSync(BACKUP, 'utf8')).games, have = new Set(seed.map(g => g.id));
  const games = [...seed, ...bk.filter(g => !have.has(g.id))];
  const P = bcPool(games, g => (g.cls && g.cls.events) || classifyGame(g).events);
  console.log(`# drill A on ${games.length} games (${seed.length} seed + ${games.length - seed.length} backup only): ${P.blunders.length} blunder items, ${P.safes.length} safe items`);
  assert.ok(P.blunders.length >= 20);
  for (const it of P.blunders) { const g = games.find(x => x.id === it.gameId); assert.ok(new Chess(fensOf(g)[it.ply + 1]).moves({ verbose: true }).some(m => m.from + m.to === it.answer.slice(0, 4))); }
});

test('itemRating never gives NaN', () => {
  assert.ok(Number.isFinite(itemRating({ kind: 'blunder' })) && Number.isFinite(itemRating({ kind: 'blunder', swing: 30 })) && Number.isFinite(itemRating({ kind: 'safe' })));
});

const seedGames = () => JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
test('safe items: the tempting reply is never the engine\'s top reply nor a recapture on his to-square (seed games)', async () => {
  const { safeCandidates } = await import('../js/bc.js');
  const games = seedGames(), c = safeCandidates(games, g => g.cls.events);
  let n = 0;
  for (const { g, ply } of c) { // (every candidate: since 2026-12-26 only a capture tempts, so fewer of them make an item)
    const it = safeItem(g, ply); if (!it) continue; n++;
    const pv0 = g.ev[ply + 1].l[0].pv[0].slice(0, 4), fenAfter = fensOf(g)[ply + 1];
    assert.notEqual(it.tempt.slice(0, 4), pv0, it.id);
    const m = new Chess(fenAfter).moves({ verbose: true }).find(x => x.from + x.to === it.tempt.slice(0, 4));
    assert.ok(m, it.id); assert.ok(!(m.captured && m.to === g.uci[ply].slice(2, 4)), 'recapture ' + it.id); assert.ok(m.captured, 'the temptation takes something: ' + it.id);
  }
  assert.ok(n > 100, 'enough safe items tested: ' + n);
});
test('first pool build is fast once the positions exist (the app has them from classifying the games)', () => {
  const games = seedGames(); for (const g of games) fensOf(g);
  const t = performance.now(), b = blunderPool(games, g => g.cls.events), ms = performance.now() - t;
  console.log(`# first blunder pool build: ${Math.round(ms)} ms for ${b.length} items (positions already cached)`);
  assert.ok(ms < 100, `the first pool build took ${Math.round(ms)} ms`);
});
test('the quiet label claims nothing more; the consequence comes from the stored line', () => {
  const g = game(), it = blunderItem(g, ev(14, 'blunder', 'hung'));
  const c = bcConsequence(g, it); assert.ok(c === null || c.mate || c.loss >= 1);
  const mate = game(); mate.ev[15].l[0] = { t: 'm', v: -3, pv: ['h6g5'] };
  assert.deepEqual(bcConsequence(mate, blunderItem(mate, ev(14, 'blunder', 'hung'))), { mate: true });
  assert.equal(amountWords(3), 'a piece');
});

/* ---- drill A items from Lichess puzzles (learning review 2026-12-17) ---- */
const PZ_ROWS = { // rows of data/puzzles.json: [id, fen before moves[0], moves, rating, themes]
  fork: ['gjG6T', 'r1b1kb1r/1pp1pppp/2P2q2/1p1Q4/4p3/2N5/PPP2PPP/R3K1NR b KQkq - 1 9', 'e7e6 c6b7 e6d5 b7a8q', 1602, 'advancedPawn advantage fork middlegame pin promotion short'],
  check: ['zTbif', '8/2R2k2/3P4/1p2b1P1/1P2P3/3r4/6K1/8 b - - 3 41', 'f7e8 c7e7 e8f8 e7e5', 1503, 'crushing endgame fork short'],
  quiet: ['GIPM1', '2r2rk1/pp3ppp/2n1p3/2Pp1b2/3Pn3/qPB1QN2/5PPP/2RBK2R b K - 0 16', 'b7b6 c1a1 e4c3 a1a3', 1501, 'advantage middlegame short trappedPiece'],
  mate1: ['JbAuE', 'rn2kb1r/pQ2pppp/2b2n2/qB6/3P4/2N5/P2B1PPP/R3K1NR b KQkq - 2 10', 'a5b5 b7c8', 1503, 'mate mateIn1 oneMove opening'],
  recapture: ['vnOHk', 'Qr3k1r/3p2b1/p2qp1Bp/3R4/2n4B/2P2N2/P4PPP/4R1K1 b - - 0 27', 'e6d5 e1e8 b8e8 a8e8', 1501, 'mate mateIn2 middlegame short xRayAttack'],
  veryLong: ['gFjoa', '8/8/1pP3p1/p1k2p2/P1P2P2/2K4P/8/8 b - - 0 41', 'c5c6 c3d4 c6d6 h3h4 d6c6 d4e5 c6c5 e5f6 c5c4 f6g6', 1501, 'crushing endgame pawnEndgame quietMove veryLong zugzwang'],
  low: ['DWxbd', 'r4r1k/1b4pp/p2pB3/1p1PqP1Q/P2b2R1/4Np2/2PB1K1P/8 b - - 3 28', 'b7d5 h5h7 h8h7 g4h4', 1201, 'attraction kingsideAttack mate mateIn2 middlegame pillsburysMate sacrifice short'],
  high: ['AXs51', 'r1b2rk1/ppp2ppp/1q6/4B2Q/2Bp4/8/PPP3PP/RN4K1 b - - 0 15', 'b6b2 h5g5 b2c1 g5c1', 2001, 'crushing middlegame short'],
  forced: ['73BuD', '8/8/4p3/4k3/4Pp2/3K1P2/8/8 b - - 1 47', 'e5f6 d3d4 f6g6 d4e5 g6f7 e5f4', 1343, 'crushing endgame long pawnEndgame zugzwang'],
};
const pzMod = await import('../js/bc.js');
test('puzzle -> drill A item: the position before moves[0], from its side; moves[1] is the refutation', () => {
  const { puzzleItem, pzFacts, pzConsequence, itemRating: ir } = pzMod;
  const it = puzzleItem(PZ_ROWS.fork);
  assert.deepEqual({ ...it }, { id: 'bc-pz-gjG6T', kind: 'blunder', src: 'pz', pid: 'gjG6T', rating: 1602, fen: PZ_ROWS.fork[1],
    fenAfter: 'r1b1kb1r/1pp2ppp/2P1pq2/1p1Q4/4p3/2N5/PPP2PPP/R3K1NR w KQkq - 0 10', color: 'b', mine: 'e7e6', san: 'e6',
    answer: 'c6b7', label: 'capture', line: ['c6b7', 'e6d5', 'b7a8q'], mate: false });
  assert.deepEqual(pzFacts(it).reply, ['cxb7', 'exd5', 'bxa8=Q']);
  assert.deepEqual(pzConsequence(it), { loss: 5, words: 'a rook' }); // cxb7 exd5 bxa8=Q: a rook net (a clean win names its pieces, 2026-12-17)
  assert.equal(ir(it), 1602, 'the drill rating plays against the puzzle rating');
  const q = puzzleItem(PZ_ROWS.quiet); assert.equal(q.san, 'b6'); assert.equal(q.answer, 'c1a1'); assert.equal(q.label, 'quiet'); assert.equal(pzConsequence(q).words, 'a queen for a bishop');
  const ch = puzzleItem(PZ_ROWS.check); assert.equal(ch.san, 'Ke8'); assert.equal(ch.label, 'check'); assert.equal(pzFacts(ch).replySan, 'Re7+');
  const rc = puzzleItem(PZ_ROWS.recapture); assert.equal(rc.san, 'exd5'); assert.ok(rc.mate); assert.deepEqual(pzConsequence(rc), { mate: true });
  // the item's position really is the puzzle's, after moves[0]
  const c = new Chess(PZ_ROWS.fork[1]); c.move({ from: 'e7', to: 'e6' }); assert.equal(it.fenAfter, c.fen());
  // a loaded puzzle (js/puzzles.js shape) gives the same item as its row
  assert.deepEqual(puzzleItem({ id: 'gjG6T', fen: PZ_ROWS.fork[1], moves: PZ_ROWS.fork[2].split(' '), rating: 1602, themes: PZ_ROWS.fork[4].split(' ') }), it);
});
test('puzzle -> drill A item: filtered to his level, no forced moves, no very long refutations', () => {
  const { puzzleItem, pzSkip } = pzMod;
  assert.equal(pzSkip(PZ_ROWS.low), 'rating'); assert.equal(pzSkip(PZ_ROWS.high), 'rating');
  assert.equal(pzSkip(PZ_ROWS.forced), 'forced', 'two legal moves: no real choice');
  assert.equal(pzSkip(PZ_ROWS.veryLong), 'long');
  for (const k of ['low', 'high', 'forced', 'veryLong']) assert.equal(puzzleItem(PZ_ROWS[k]), null, k);
  for (const k of ['fork', 'check', 'quiet', 'mate1', 'recapture']) assert.equal(pzSkip(PZ_ROWS[k]), null, k);
  assert.equal(pzSkip(['x', PZ_ROWS.fork[1], 'e7e4 c6b7', 1600, 'short']), 'bad', 'moves[0] not legal');
  assert.equal(pzSkip(['x', PZ_ROWS.fork[1], 'e7e6 c6c8', 1600, 'short']), 'bad', 'moves[1] not legal');
  assert.equal(pzSkip(['x', PZ_ROWS.fork[1], 'e7e6', 1600, 'short']), 'bad', 'no refutation');
});
test('puzzle items: the answer is the puzzle move or any mate in one', () => {
  const { puzzleItem, pzAccepts } = pzMod;
  const m = puzzleItem(PZ_ROWS.mate1);
  assert.equal(m.san, 'Qxb5'); assert.equal(m.answer, 'b7c8'); assert.equal(m.label, 'check'); assert.ok(m.mate);
  assert.ok(pzAccepts(m, 'b7c8')); assert.ok(!pzAccepts(m, 'b7a8')); assert.ok(!pzAccepts(m, 'b7b8')); assert.ok(!pzAccepts(m, null));
  const f = puzzleItem(PZ_ROWS.fork); assert.ok(pzAccepts(f, 'c6b7')); assert.ok(!pzAccepts(f, 'd5a8'));
});
test('puzzle items: picking, the unsafe split, the retire rule', () => {
  const { pzPick, unsafeSplit, pzRetires, isPzBc, pzBcId, PZ_BC } = pzMod;
  const pool = Object.values(PZ_ROWS).map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
  const got = pzPick(pool, 10, { target: 1500, rnd: () => 0 });
  assert.deepEqual(got.map(x => x.pid).sort(), ['GIPM1', 'JbAuE', 'gjG6T', 'vnOHk', 'zTbif'], 'only the qualifying ones, no padding');
  assert.ok(got.every(x => x.rating >= PZ_BC.min && x.rating <= PZ_BC.max));
  assert.deepEqual(pzPick(pool, 10, { target: 1500, skip: id => id === 'gjG6T', rnd: () => 0 }).map(x => x.pid).includes('gjG6T'), false, 'seen puzzles are skipped');
  assert.equal(pzPick(pool, 2, { rnd: () => 0 }).length, 2);
  // 5 unsafe items: at most 2 of his own blunders, the rest from puzzles; his own fill in when puzzles run short
  assert.deepEqual(unsafeSplit(5, 100, 1000), { own: 2, pz: 3 });
  assert.deepEqual(unsafeSplit(5, 0, 1000), { own: 0, pz: 5 });
  assert.deepEqual(unsafeSplit(5, 100, 0), { own: 5, pz: 0 });
  assert.deepEqual(unsafeSplit(5, 1, 2), { own: 1, pz: 2 });
  assert.ok(pzRetires({ id: pzBcId('x'), pid: 'x' }, true)); assert.ok(!pzRetires({ id: pzBcId('x'), pid: 'x' }, false));
  assert.ok(!pzRetires({ id: bcId('g', 14), gameId: 'g', ply: 14 }, true), 'his own positions keep the ladder');
  assert.ok(isPzBc({ id: 'bc-pz-abc' }) && !isPzBc({ id: 'bc-123-4', gameId: '123' }));
});
test('puzzle items: data/puzzles.json gives thousands of unsafe items (his games gave about a hundred)', () => {
  const { puzzleItem } = pzMod;
  const rows = JSON.parse(readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8'));
  let n = 0; for (const r of rows) if (r[3] >= 1300 && r[3] <= 2000 && puzzleItem(r)) n++;
  console.log(`# drill A puzzle items in data/puzzles.json: ${n} of ${rows.length} puzzles`);
  assert.ok(n > 10000, String(n));
});
test('reply blunders: the kinds where his move allowed the winning reply, per game', () => {
  const { replyBlunders, replyRate, REPLY_KINDS } = pzMod;
  assert.deepEqual(REPLY_KINDS, ['hung', 'ignored', 'tactic', 'miscount', 'trade']);
  const ev = [{ sev: 'blunder', kind: 'hung' }, { sev: 'blunder', kind: 'missed' }, { sev: 'mistake', kind: 'tactic' }, { sev: 'blunder', kind: 'tactic' }, { sev: 'blunder', kind: 'deep' }, { sev: 'blunder', kind: 'miscount' }];
  assert.equal(replyBlunders(ev), 3);
  const games = Array.from({ length: 30 }, (_, i) => ({ id: 'g' + i, ev: [{}], events: i < 20 ? [{ sev: 'blunder', kind: 'hung' }] : [{ sev: 'blunder', kind: 'hung' }, { sev: 'blunder', kind: 'ignored' }] }));
  assert.deepEqual(replyRate(games, g => g.events, 20), { rate: 1, n: 20, prev: 2, prevN: 10 });
  assert.equal(replyRate(games.slice(0, 22), g => g.events, 20).prev, null, 'fewer than 5 games before: no comparison');
  assert.equal(replyRate([], g => g.events), null);
});
// fix-learn counted 129 of 278 on the seeds before fix-pv's repair. The repaired 6+ ply lines show what a reply wins where the old 2-ply bound
// lines stopped: on the Dec 15 backup and the Dec 17 seeds it is 150 of 288 in 234 games (the blunder events are the same 407; only kinds moved).
// Counted +10: 11 "deep" events became tactic (9) or missed (2), and 4204c2d6 7.Bxf7+ went from miscount to deep (its line now gives the knight
// back: the coach still tells the bishop for a pawn, explain.js visibleLoss). Reply blunders +21: those 9 tactics, 15 more from slip, endgame,
// missed (into tactic, ignored, trade), less 3 (tactic -> missed, tactic -> slip, miscount -> deep). SF19 depth 20 on five of the new ones (2026-12-17):
// 7db300f9 20...R6d7 +6.72, 314cf46f 10...Nxa1 +3.01, 0d52f1cf 7...Bb4 +5.31 and 4740c640 15...Be6 +6.27 lose a piece or more; 24222340 6.d3
// -0.83 (6...Ng4 wins the e3 pawn: smaller than the stored line's, still a real tactic). The counts follow the data (the seeds are regenerated
// by other lanes): hand-checked bounds, the five checked events pinned, and replyBlunders equal to a count by hand.
// CLSV 6 (a loss he sees at once counts, core.js visibleLoss): 153 of 290. 4204c2d6 7.Bxf7+ deep -> miscount, 3166fab2 18...Re8 deep -> tactic
// (the exchange, at the end of a 7-ply capture sequence), e3f06e5e 10...Qd5 missed -> tactic (Be4 wins a knight for a pawn).
test('real data: reply blunders are about half of the counted blunders in his games (153 of 290 in 234, CLSV 6)', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const { replyBlunders, REPLY_KINDS } = pzMod;
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const bk = JSON.parse(readFileSync(BACKUP, 'utf8')).games, have = new Set(seed.map(g => g.id));
  const games = [...seed, ...bk.filter(g => !have.has(g.id))].filter(g => g.ev && g.ev.length);
  let rb = 0, counted = 0, byHand = 0;
  for (const g of games) { const c = classifyGame(g); rb += replyBlunders(c.events); counted += c.counted; byHand += c.events.filter(e => e.sev === 'blunder' && e.kind !== 'deep' && !['missed', 'slip', 'endgame'].includes(e.kind)).length; }
  console.log(`# reply blunders: ${rb} of ${counted} counted blunders in ${games.length} games`);
  assert.ok(games.length >= 234, `${games.length} games`);
  assert.equal(rb, byHand, 'replyBlunders counts the blunders that are not deep, missed, slip or endgame');
  assert.ok(counted >= 278 && counted <= 300, `${counted} counted blunders`); assert.ok(rb >= 129 && rb <= 165, `${rb} reply blunders`);
  assert.ok(rb / counted > 0.4 && rb / counted < 0.6, `reply blunders are about half: ${rb} of ${counted}`);
  for (const [id, ply] of [['7db300f9', 39], ['314cf46f', 19], ['0d52f1cf', 13], ['4740c640', 29], ['24222340', 10]]) {
    const g = seed.find(x => x.id.startsWith(id)), e = g && classifyGame(g).events.find(x => x.ply === ply);
    assert.ok(e && e.sev === 'blunder' && REPLY_KINDS.includes(e.kind), `${id} ${ply}: ${e && e.kind}`);
  }
  const bx = seed.find(x => x.id.startsWith('4204c2d6')), b12 = classifyGame(bx).events.find(x => x.ply === 12);
  assert.equal(b12.kind, 'miscount', '7.Bxf7+ gives a bishop for a pawn at once: counted (CLSV 6), not "deep"');
});
test('the lesson and drill A name what his reply takes, the trade and how the line ends (e5eded9b 31.Qc5+; 2026-12-17)', async () => {
  const { bcRows } = pzMod, { mask } = await import('../js/i18n.js'), { HE } = await import('../js/i18n-he.js');
  const g = seedGames().find(x => x.id.startsWith('e5eded9b')), e = classifyGame(g).events.find(x => x.ply === 60);
  assert.equal(g.san[60], 'Qc5+'); // move 31
  const it = blunderItem(g, e), R = bcRows(g, it);
  // was "His reply Qxc5 is a capture. In the end he wins a rook's worth of material." The trade and the rook are forced (31...Qxc5 32.Bxc5 Rxe4);
  // what the stored line does after that follows the data (Dec 17 seeds: ...f3 Re2 Bf8 Rxc2, "a rook and a pawn")
  assert.deepEqual(R.rows.slice(0, 5), ['His reply Qxc5 is a capture.', 'Here is what happens:', 'Qxc5 takes your queen.', 'You take it: Bxc5.', 'Rxe4 takes your rook.']);
  assert.match(R.rows[5], /^In the end he wins a rook( and (a pawn|two pawns))?\.$/);
  assert.deepEqual(R.moves.slice(0, 3), ['Qxc5', 'Bxc5', 'Rxe4']); assert.ok(R.moves.length >= 6);
  assert.equal(R.rows[6], `His line: ${R.moves.join(' ')}.`, 'the line he steps through is the one the words count');
  assert.equal(R.rows.length, 7);
  assert.deepEqual(bcConsequence(g, it), { loss: 5, words: 'a rook' });
  for (const l of R.rows) assert.ok(HE[mask(l).t], `no Hebrew for: ${l}`);
});
test('no drill A or lesson text of the seed games falls back to the amount words when the pieces can be named', () => {
  const { bcRows } = pzMod; let n = 0;
  for (const g of seedGames()) for (const it of blunderPool([g], x => x.cls.events)) {
    const R = bcRows(g, it); n++;
    // only a promotion on the way is told by its value (js/trade.js wonWords): the pieces cannot be named then
    const promo = g.ev[it.ply + 1].l[0].pv.slice(0, 16).some(u => u.length === 5);
    for (const l of R.rows) if (/worth of material/.test(l)) assert.ok(promo, `${it.id}: ${l}`);
  }
  assert.ok(n > 30, `${n} items`);
});

test('drill A under "His best reply is X": the opened rows do not name the reply and its kind again', async () => {
  const { bcRows, bcUnder } = pzMod; let dropped = 0, kind = 0;
  for (const g of seedGames()) for (const it of blunderPool([g], x => x.cls.events)) {
    const R = bcRows(g, it), san = R.moves[0], rows = bcUnder(R.rows, san, it.label);
    assert.ok(!rows.includes(R.rows[0]), rows[0]);
    if (rows.length < R.rows.length) { dropped++; assert.ok(rows.some(t => t.startsWith(`${san} `) && (it.label === 'check' ? /gives check|is checkmate/ : /takes your/).test(t)), `${it.id}: nothing tells the ${it.label}: ${rows.join(' ')}`); }
    else { kind++; assert.match(rows[0], /^It is (a check|a capture|not a check or a capture)\.$/); }
  }
  assert.ok(dropped > 10 && kind > 0, `${dropped} told by the story, ${kind} by their kind`);
});
test('the sentence before "Show me" is about the asked move: a later step is told with the moves before it, a mate is named (2026-12-29)', () => {
  const { bcLead } = pzMod, says = t => /takes|check|mate|queen|pawn/.test(t);
  const R = (moves, ...steps) => ({ moves, rows: ['His reply x.', 'Here is what happens:', ...steps, `His line: ${moves.join(' ')}.`] });
  assert.deepEqual(bcLead(R(['Qxc4', 'Nxc4'], 'Qxc4 takes your queen.', 'You take it: Nxc4.'), says), ['Qxc4 takes your queen.']);
  // "c1=Q+ gives check." alone read as a claim about c3
  assert.deepEqual(bcLead(R(['Kg4', 'Ke6', 'Kxh4'], 'Then Kg4.', 'You play Ke6.', 'Kxh4 takes your pawn.'), says), ['After Kg4 Ke6:', 'Kxh4 takes your pawn.']);
  // a bare check later in the line shows nothing: what he wins is said
  assert.deepEqual(bcLead(R(['c3', 'd6', 'Qa1+'], 'Then c3.', 'You play d6.', 'Qa1+ gives check.', 'In the end he wins a queen.'), says), ['In the end he wins a queen.']);
  // a forced mate is what matters, not the check on the way
  assert.deepEqual(bcLead({ ...R(['Ne2+', 'Kh4', 'Rxh6#'], 'Ne2+ gives check.', 'You must answer the check: Kh4.', 'Rxh6# is checkmate.'), mate: true }, says), ['It leads to mate.']);
  assert.deepEqual(bcLead({ ...R(['Rxh6#'], 'Rxh6# is checkmate.'), mate: true }, says), ['Rxh6# is checkmate.']);
  assert.deepEqual(bcLead(R(['Kf4'], 'Then Kf4.'), says), []);
});
