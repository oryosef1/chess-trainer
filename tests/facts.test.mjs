// The content review of 2026-12-17 (lane fix-truth): what the coach and the lessons say about material and pieces is true on the board.
// 1 an even trade is never "he wins a piece" (whyNotText); 2 a trade is named, never told as its net count (js/trade.js); 3 "his idea" is never
// his plain recapture; 4 "worse" and "better" are the absolute bands; 5 lesson facts match the board (every claim template of
// data/positional.json and data/models.json, the space course, the Anderssen Attack names); 10 a defended queen is a trade, and the piece that
// falls next is named. Real examples: the seed games, and tests/fixtures/facts.json (cut from the private backup by tools/make_facts_fixture.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { Chess } = await import('../lib/chess.js');
const { fensOf, classifyGame, uciToSan, winFor, pvLoss, attacksFrom, pvGain } = await import('../js/core.js');
const { explain, explainBetter, narrate, whyNotText, worseWords, tellsWhy } = await import('../js/explain.js');
const { tradeOf, wonWords, endWords, isEven, ORDER } = await import('../js/trade.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_FACTS } = await import('../js/i18n-he-facts.js');
const { winsSurely, moveLook, moveList } = await import('../js/facts.js');

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const seed = read('../data/games-seed.json');
const fixture = read('./fixtures/facts.json');
const game = id => seed.find(g => g.id.startsWith(id));
const ev = (g, ply) => { const e = classifyGame(g).events.find(x => x.ply === ply); assert.ok(e, `no event at ply ${ply} of ${g.id}`); return e; };
const fx = id => { const x = fixture.find(f => f.game.id === id); assert.ok(x, id); return x; };
// "Why the better move works", called as the review screen calls it
function better(g, e) {
  const fens = fensOf(g), bef = g.ev[e.ply], aft = g.ev[e.ply + 1];
  return explainBetter({ fenBefore: fens[e.ply], best: e.best, betterLine: bef.l[0].pv, betterEval: bef.l[0], me: g.color, afterBadLine: aft && aft.l[0],
    punishFirst: aft && aft.l[0] ? aft.l[0].pv[0] : null, punishSan: aft && aft.l[0] ? uciToSan(fens[e.ply + 1], aft.l[0].pv[0]) : '', fenAfterBad: fens[e.ply + 1] });
}
const all = x => [x.headline, ...x.lines].join(' | ');

/* ---------- 1. whyNotMove: the piece your move took counts ---------- */
test('1: 56f05a46 21.Nxd5 (a bishop taken, the knight taken back) is an even trade, not "he wins a piece"', () => {
  const g = game('56f05a46'), fens = fensOf(g), ply = 40, me = g.color, line = g.ev[ply + 1].l[0];
  assert.equal(g.san[ply], 'Nxd5');
  assert.equal(pvLoss(fens[ply + 1], line.pv, me).loss, 3, 'without the credit the line reads as a piece lost (the old sentence)');
  const t = whyNotText({ fen: fens[ply], uci: g.uci[ply], me, line, bestW: winFor(g.ev[ply].l[0], me) });
  assert.doesNotMatch(t, /wins a piece/, t);
  assert.equal(t, 'Nxd5 is an even trade after Rxd5, but your chances fall from 37% to 22%.');
  assert.match(whyNotText({ fen: fens[ply], uci: g.uci[ply], me, line }), /^Nxd5 is an even trade after Rxd5, but it leaves you (a bit worse|clearly worse|losing)\.$/);
});
test('1: phg747y 14.Nxe7+ (a knight for the e7 pawn, then 16.Nxg5) names the trade the line makes, never "a piece"', () => {
  const { game: g } = fx('phg747y-26'), fens = fensOf(g), me = g.color;
  const t = whyNotText({ fen: fens[1], uci: g.uci[1], me, line: g.ev[2].l[0], bestW: winFor(g.ev[1].l[0], me) });
  assert.equal(t, 'Nxe7+? He answers Nxe7 and wins two knights for four pawns.'); // Nxe7 Qxd6 g5 Nxg5 hxg5 Bxg5
  assert.equal(whyNotText({ fen: fens[1], uci: g.uci[1], me, line: { ...g.ev[2].l[0], pv: g.ev[2].l[0].pv.slice(0, 1) }, bestW: winFor(g.ev[1].l[0], me) }), 'Nxe7+? He answers Nxe7 and wins a knight for a pawn.');
});

/* ---------- 2. the trade is named ---------- */
test('2: the trade helper names what changed hands', () => {
  // 1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d4 exd4 5.O-O Bc5? 6.Bxf7+ Kxf7: White gave a bishop for a pawn
  const fen = 'r1bqk2r/pppp1Bpp/2n2n2/2b5/3pP3/5N2/PPP2PPP/RNBQ1RK1 b kq - 0 6';
  const t = tradeOf(fen, ['e8f7'], 'w', 6, 'p');
  assert.equal(t.net, 2); assert.equal(wonWords(t), 'a bishop for a pawn');
  assert.equal(endWords(t, true), 'In the end you get only a pawn for your bishop.');
  assert.equal(endWords(t, false), 'In the end he wins a bishop for a pawn.');
  const ex = { mine: { q: 0, r: 1, b: 0, n: 0, p: 0 }, his: { q: 0, r: 0, b: 0, n: 1, p: 0 }, net: 2, promo: false };
  assert.equal(wonWords(ex), 'the exchange (a rook for a knight)');
  assert.equal(wonWords({ mine: { q: 0, r: 0, b: 1, n: 0, p: 1 }, his: { q: 0, r: 0, b: 0, n: 1, p: 0 }, net: 1, promo: false }), 'a pawn', 'a bishop for a knight cancels');
  assert.equal(wonWords({ mine: { q: 0, r: 0, b: 0, n: 1, p: 0 }, his: { q: 0, r: 0, b: 0, n: 0, p: 0 }, net: 3, promo: false }), 'a piece', 'a clean win keeps its words');
  assert.ok(isEven({ mine: { q: 0, r: 0, b: 1, n: 0, p: 0 }, his: { q: 0, r: 0, b: 0, n: 1, p: 0 }, net: 0, promo: false }));
});
test('2: 4204c2d6 7.Bxf7+: "you get only a pawn for your bishop", never "he wins two pawns" nor "beyond what you can see"', () => {
  // The repaired line (fix-pv) is 7...Kxf7 8.d5 Nxf2 9.Kxf2 Nb4 (-1.32; SF19 depth 20: -1.22, the same moves): Black gives the knight back on
  // move 8, so a sum over the whole line is even, but after the forced reply he has simply given a bishop for a pawn: the loss he can see at the
  // end of the capture sequence (explain.js visibleLoss) is told and counted, and the rest of the line comes after it
  const g = game('4204c2d6'), x = explain(g, ev(g, 12)), fens = fensOf(g);
  assert.equal(g.san[12], 'Bxf7+');
  // then what he gives back (8...Nxf2 9.Kxf2: a knight for a pawn) and where the whole line ends, so the first capture's amount is never the
  // last word (CLSV 6 counts it: a miscount); the later line and its bands follow the stored data
  assert.equal(ev(g, 12).kind, 'miscount', 'counted, not "deep"');
  assert.deepEqual(x.lines.slice(0, 5), ['Here is what happens:', 'Kxf7 takes your bishop.', 'In the end you get only a pawn for your bishop.',
    'Later he gives back a knight for a pawn.', 'At the end of the line the material is even.']);
  assert.match(x.lines[5], /^After Bxf7\+, the line Kxf7 \S+ Nxf2 Kxf2 .* leaves you /); assert.equal(x.lines.length, 6);
  assert.doesNotMatch(all(x), /two pawns|beyond what you can be expected to see|not counted/);
  assert.equal(whyNotText({ fen: fens[12], uci: g.uci[12], me: g.color, line: g.ev[13].l[0], bestW: winFor(g.ev[12].l[0], g.color) }), 'Bxf7+? He answers Kxf7 and wins a bishop for a pawn. He gives some of it back later.');
  // e5eded9b 7.Bxf7+ was told the same way from a 2-ply line (Kxf7 Ng5+). Its repaired line 7...Kxf7 8.Ng5+ Kg8 9.Qxg4 wins the piece back by
  // force (SF19 depth 20: -0.09, the same moves; stored +0.63 -> -0.34, an 8.9% mistake), so the move loses no material and the coach claims none
  const h = game('e5eded9b'), y = explain(h, ev(h, 12));
  assert.equal(h.san[12], 'Bxf7+');
  assert.ok(!y.lines.some(l => /you get only|he wins|wins him/.test(l)), all(y));
  assert.doesNotMatch(all(y), /two pawns/);
});
test('2: 95d2ff79 23...Reb8: the rook he takes at once, then the exchange he gives back, and the end result (a piece), never "a rook" alone', () => {
  const g = game('95d2ff79'), x = explain(g, ev(g, 45));
  assert.equal(g.san[45], 'Reb8'); // Bxb8 b5 Bd6 Bf7 Rxf7 Kxf7: a rook at once, the exchange back later, a piece in the end
  assert.ok(x.lines.includes('Later he gives back the exchange (a rook for a bishop).') && x.lines.includes('At the end of the line he has won a piece.'), all(x));
});
test('2: every visible loss that the line partly gives back ends with where the line ends (seed events)', () => {
  let n = 0;
  for (const s of seed) for (const e of classifyGame(s).events) {
    const ls = explain(s, e).lines, i = ls.findIndex(l => /^Later he gives back /.test(l)); if (i < 0) continue;
    assert.match(ls[i + 1] || '', /^At the end of the line (he has won .+|the material is even|you are ahead in material)\.$/, `${s.id} ${e.ply}: ${ls.join(' | ')}`); n++;
  }
  assert.ok(n >= 2, `${n} give-backs told`);
});
test('2: "not counted against you" is said only of events classifyGame does not count (kind deep, CLSV 6)', () => {
  let n = 0;
  for (const s of seed) for (const e of classifyGame(s).events) if (explain(s, e).lines.some(l => /not counted against you/.test(l))) { assert.equal(e.kind, 'deep', `${s.id} ${e.ply}`); n++; }
  assert.ok(n > 5, `${n} deep events say it`);
});
test('2: p19bv8s0 20...Nf6: he wins the exchange (Nxf8 took a rook, a knight came back)', () => {
  const { game: g, event: e } = fx('p19bv8s0-39'), x = explain(g, e);
  assert.ok(x.lines.includes('Nxf8 takes your rook.') && x.lines.includes('In the end he wins the exchange (a rook for a knight).'), all(x));
  assert.doesNotMatch(all(x), /two pawns/);
});
test('2: 8492d411 25.Qg4: Bxf1 takes a rook, and the end names the trade, not "a pawn"', () => {
  const { game: g, event: e } = fx('8492d411-48'), x = explain(g, e);
  assert.ok(x.lines.includes('In the end he wins a rook for a bishop and a pawn.'), all(x));
});
test('2: the closing words equal the material the line really changes, on every seed event', () => {
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  let n = 0;
  for (const g of seed) for (const e of classifyGame(g).events) {
    for (const l of explain(g, e).lines) {
      const m = /^In the end you get only (.+) for your (.+)\.$/.exec(l); if (!m) continue;
      // you gave the pieces after "your" and got the ones before: never the same value (that would be an even trade)
      const N = { a: 1, your: 1, two: 2, three: 3, four: 4 }, P = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q' };
      const val = s => s.split(' and ').reduce((a, w) => { const x = w.replace(/^your /, '').split(' '); const n = N[x[0]] || 1, k = P[x[x.length - 1].replace(/s$/, '')]; assert.ok(k, w); return a + n * VAL[k]; }, 0);
      assert.ok(val(m[2].replace(/^your /, 'a ')) > val(m[1]), l); n++;
    }
  }
  assert.ok(n >= 3, `${n} trades told from your side`);
});

/* ---------- 3. his idea is not his recapture ---------- */
test('3: "It takes away his idea" never names a capture on the square of the move just played', () => {
  const cases = [['4204c2d6', 12, 'Kxf7'], ['e5eded9b', 12, 'Kxf7'], ['e5eded9b', 28, 'dxc3'], ['e5eded9b', 60, 'Qxc5'], ['56f05a46', 40, 'Rxd5'], ['4204c2d6', 14, 'Bxe4'], ['1f7972bd', 21, 'dxc3'], ['18eb1c15', 36, 'Rxe1+']];
  for (const [id, ply, san] of cases) {
    const g = game(id), b = better(g, ev(g, ply));
    assert.ok(!b.some(l => /takes away his idea/.test(l)), `${id} ${ply}: ${b.join(' | ')}`);
    assert.ok(!b.some(l => l.includes(san) && /no longer possible|allowed/.test(l)), `${id} ${ply}: ${b.join(' | ')}`);
  }
  const { game: g, event: e } = fx('phg747y-36'), b = better(g, e);
  assert.ok(!b.some(l => /Rexd8 is no longer possible/.test(l)), b.join(' | '));
  // over every seed event: the reply it names is never a capture on the square the played move went to
  let kept = 0;
  for (const s of seed) {
    const fens = fensOf(s);
    for (const e of classifyGame(s).events) {
      const aft = s.ev[e.ply + 1]; if (!aft || !aft.l[0]) continue;
      if (!better(s, e).some(l => /takes away his idea|^Your move allowed/.test(l))) continue;
      const c = new Chess(fens[e.ply + 1]), u = aft.l[0].pv[0], m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
      assert.ok(!(m.captured && m.to === s.uci[e.ply].slice(2, 4)), `${s.id} ${e.ply}: ${m.san} takes back on ${m.to}`); kept++;
    }
  }
  assert.ok(kept > 5, `${kept} real "his idea" sentences are still told`);
});
test('3: a reply your move made possible is not "his idea" (3803dffc 12.e5 opens the b7 bishop to f3)', () => {
  const g = game('3803dffc'); if (!g) return; // the seed game is optional
  const e = classifyGame(g).events.find(x => x.ply === 22); if (!e) return;
  const b = better(g, e);
  assert.ok(b.includes('Your move allowed Bxf3. Bd2 does not.'), b.join(' | '));
});

/* ---------- 4. absolute bands ---------- */
test('4: phg747y 19.Qxd8 "leaves you still winning", never "leaves you worse"', () => {
  const { game: g, event: e } = fx('phg747y-36'), x = explain(g, e);
  assert.ok(x.lines.includes('After Qxd8, the line Rexd8 Bxe7 Rdc8 Rbd1 leaves you still winning, but 4.4 up instead of 7.8.'), all(x));
});
test('4: 18eb1c15 19.Rxe1 (a queen won for a rook): "only clearly better, instead of winning"', () => {
  const g = game('18eb1c15'), x = explain(g, ev(g, 36));
  assert.ok(x.lines.includes('After Rxe1, Rxe1+ comes with check, and the follow-up leaves you only clearly better, instead of winning.'), all(x));
});
test('4: 8492d411 23.Qh4: still worse after the best move, so it does not "punish" anything', () => {
  const { game: g, event: e } = fx('8492d411-44'), x = explain(g, e);
  assert.doesNotMatch(all(x), /punishes it/);
  assert.ok(x.lines.includes('His last move, Kh7, was a mistake.') && x.lines.includes('Rxf5 was the best answer: it leaves you a bit worse instead of clearly worse.'), all(x));
});
test('4: no seed explanation says a bare "worse", or "punishes it" while you stay worse', () => {
  for (const g of seed) for (const e of classifyGame(g).events) {
    const x = explain(g, e), t = all(x);
    assert.doesNotMatch(t, /leaves you worse\./, `${g.id} ${e.ply}`);
    if (/punishes it/.test(t)) assert.doesNotMatch(t, /After the line .* you are (a bit worse|clearly worse|losing|getting mated)/, `${g.id} ${e.ply}: ${t}`);
    for (const l of x.lines) { const m = /leaves you (only |still )?(winning|clearly better|a bit better|about equal|a bit worse|clearly worse|losing)/.exec(l); if (!m || !/^After |^He answers /.test(l)) continue;
      const band = m[2], v = (g.color === 'w' ? 1 : -1) * (g.ev[e.ply + 1].l[0].t === 'm' ? 0 : g.ev[e.ply + 1].l[0].v) / 100;
      if (g.ev[e.ply + 1].l[0].t !== 'm') assert.ok({ winning: v >= 3, 'clearly better': v >= 1.5 && v < 3, 'a bit better': v >= 0.5 && v < 1.5, 'about equal': v > -0.5 && v < 0.5, 'a bit worse': v > -1.5 && v <= -0.5, 'clearly worse': v > -3 && v <= -1.5, losing: v <= -3 }[band], `${l} at ${v}`); }
  }
});
test('4: worseWords in every case', () => {
  const L = v => ({ t: 'c', v, pv: [] });
  assert.equal(worseWords(L(780), L(440), 'w', null, null), 'still winning, but 4.4 up instead of 7.8');
  assert.equal(worseWords(L(392), L(217), 'w', null, null), 'only clearly better, instead of winning');
  assert.equal(worseWords(L(-50), L(-500), 'w', null, null), 'losing, instead of a bit worse');
  assert.equal(worseWords(L(-400), L(-800), 'w', null, null), 'losing, 8.0 down instead of 4.0');
  assert.equal(worseWords(L(-400), L(-800), 'b', null, null), 'still winning, but 8.0 up instead of 4.0');
});

/* ---------- 10. a defended queen is a trade ---------- */
test('10: e5eded9b 31.Qc5+ is a queen trade, and the rook on e4 is what falls', () => {
  const g = game('e5eded9b'), x = explain(g, ev(g, 60));
  assert.doesNotMatch(all(x), /queen on c5 can be taken/);
  // a clean win names its pieces: "a rook", not "a rook's worth of material" (decided 2026-12-17)
  assert.deepEqual(x.lines, ['After Qc5+, he can take your queen on c5, but you take back: Qxc5 Bxc5.', 'Then Rxe4 takes your rook on e4, and the line wins him a rook.']);
});

/* ---------- 5 and 7. lesson facts on the board ---------- */
const file = sq => sq.charCodeAt(0) - 97, rank = sq => +sq[1];
const NAME = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
// Every claim template the data files use, checked on the board after the move. -> list of the claims that are false.
function falseClaims(fen, uci, text) {
  const bad = [], c = new Chess(fen), me = c.turn(), him = me === 'w' ? 'b' : 'w';
  const kingOf = (b, col) => b.board().flat().find(p => p && p.type === 'k' && p.color === col).square;
  const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }), to = m.to;
  const hits = (b, sq) => attacksFrom(b, to).includes(sq);
  const his = (b, sq, t) => { const p = b.get(sq); return p && p.color === him && (!t || p.type === t); };
  const mine = (b, sq, t) => { const p = b.get(sq); return p && p.color === me && (!t || p.type === t); };
  const after = c.fen();
  // a sentence "When his king moves, ..." holds after every king move he has
  const boards = s => /^When his king moves/.test(s) ? new Chess(after).moves({ verbose: true }).filter(x => x.piece === 'k').map(x => { const b = new Chess(after); b.move(x); return b; }) : [new Chess(after)];
  for (const s of text.split(/(?<=\.)\s+/)) for (const b of boards(s)) {
    const no = why => bad.push(`${why}: ${s}`);
    for (const x of s.matchAll(/attacks his (pawn|knight|bishop|rook|queen) on ([a-h][1-8])/g)) if (!his(b, x[2], NAME[x[1]]) || !hits(b, x[2])) no(`no attack on his ${x[1]} on ${x[2]}`);
    for (const x of s.matchAll(/attacks his ([a-h][1-8]) (?:and ([a-h][1-8]) )?pawns?/g)) for (const q of [x[1], x[2]].filter(Boolean)) if (!his(b, q, 'p') || !hits(b, q)) no(`no attack on his ${q} pawn`);
    if (/attacks his pawns from the side/.test(s) && !/a rook attacks his pawns/.test(s)) if (!attacksFrom(b, to).some(q => his(b, q, 'p') && rank(q) === rank(to))) no('no pawn attacked from the side');
    for (const x of s.matchAll(/(?:guards|protects) your (?:([a-h][1-8]) pawn|(pawn|knight|bishop|rook|queen) on ([a-h][1-8]))/g)) { const q = x[1] || x[3]; if (!mine(b, q, x[1] ? 'p' : NAME[x[2]]) || !hits(b, q)) no(`does not protect ${q}`); }
    if (/keeps his king on the back rank/.test(s)) { // on his back rank, and every free square in front of it is covered (the rook on the 7th, with any help)
      const k = kingOf(b, him), r8 = him === 'w' ? 1 : 8, r7 = him === 'w' ? 2 : 7;
      const front = []; for (let f = file(k) - 1; f <= file(k) + 1; f++) if (f >= 0 && f < 8) { const q = String.fromCharCode(97 + f) + r7; if (!b.get(q)) front.push(q); }
      if (rank(k) !== r8 || !front.length || !front.every(q => b.isAttacked(q, me)) || !attacksFrom(b, to).some(q => rank(q) === r7)) no('his king is not kept on the back rank'); }
    if (/with check|It gives check/.test(s) && !b.inCheck()) no('no check');
    { const x = /When the (\w+) moves, the rook gives check/.exec(s); if (x) { const q = attacksFrom(b, to).find(q => mine(b, q, NAME[x[1]])); const t = q && new Chess(after); if (t) t.remove(q);
      if (!t || !attacksFrom(t, to).includes(kingOf(t, him))) no('no discovered check'); } }
    { const x = /with your other rook behind it on ([a-h][1-8])/.exec(s); if (x && (!mine(b, x[1], 'r') || !hits(b, x[1]))) no('no rook behind it'); }
    { const x = /(half-)?open ([a-h])-file/.exec(s); if (x) { const pawns = b.board().flat().filter(p => p && p.type === 'p' && p.square[0] === x[2] && (x[1] ? p.color === me : true)); if (pawns.length) no(`pawns on the ${x[2]}-file`); } }
    { const x = /your ([a-h][1-8]) pawn protects it/.exec(s); if (x && !(mine(b, x[1], 'p') && attacksFrom(b, x[1]).includes(to))) no('the pawn does not protect it'); }
    if (/no (?:black|white) pawn can ever chase it away|outpost that no pawn of his can attack/.test(s)) {
      const up = him === 'w' ? 1 : -1; // his pawns move this way
      if (b.board().flat().some(p => p && p.type === 'p' && p.color === him && Math.abs(file(p.square) - file(to)) === 1 && (rank(to) - rank(p.square)) * up >= 1)) no('a pawn of his can still attack the square'); }
    { const x = /isolated ([a-h][1-8]) pawn/.exec(s); if (x && (!his(b, x[1], 'p') || b.board().flat().some(p => p && p.type === 'p' && p.color === him && Math.abs(file(p.square) - file(x[1])) === 1))) no('not isolated'); }
    if (/on the 7th rank/.test(s) && m.piece === 'r' && rank(to) !== (me === 'w' ? 7 : 2)) no('not on the 7th rank');
    if (/With the kings on opposite sides/.test(s) && (file(kingOf(b, me)) < 4) === (file(kingOf(b, him)) < 4)) no('the kings are on the same side');
    if (/a check that gains time/.test(s) && !b.inCheck()) no('no check');
    { const x = /attacks his queen/.exec(s); if (x && !attacksFrom(b, to).some(q => his(b, q, 'q'))) no('no attack on his queen'); }
  }
  return bad;
}
test('5 and 7: every claim in data/positional.json is true on the board (the rook on the 7th included)', () => {
  const d = read('../data/positional.json'), bad = [];
  for (const x of d) for (const f of falseClaims(x.fen, x.best, x.why)) bad.push(`${x.id} ${x.bestSan}: ${f}`);
  assert.deepEqual(bad, []);
  // every rook-on-the-7th answer does put a rook there (the count changed when the sets were rebuilt to the lesson check)
  const r7 = d.filter(x => x.concept === 'rook7');
  assert.ok(r7.length >= 18, 'rook7 ' + r7.length);
  for (const x of r7) assert.ok(x.best[3] === (x.color === 'w' ? '7' : '2') && new Chess(x.fen).get(x.best.slice(0, 2)).type === 'r', 'a rook to the 7th: ' + x.id);
});
test('5 and 7: every claim in the model games\' notes is true on the board, and the quoted lines are legal', () => {
  const bad = [];
  for (const g of read('../data/models.json')) {
    const fens = fensOf(g);
    for (const m of g.moments) {
      for (const f of falseClaims(fens[m.ply], m.uci, m.note.split(' The engine')[0])) bad.push(`${g.w}-${g.b} ${m.san}: ${f}`);
      const q = /The engine's line: (.*)\.$/.exec(m.note); if (!q) continue;
      const c = new Chess(fens[m.ply]); for (const s of q[1].split(' ')) { try { c.move(s); } catch (e) { bad.push(`${g.w}-${g.b} ply ${m.ply}: illegal ${s} in ${q[1]}`); break; } }
      const nets = /nets about (a pawn|two pawns|a piece|a rook|a queen)/.exec(m.note);
      if (nets) { const c2 = new Chess(fens[m.ply]), uc = []; for (const s of q[1].split(' ')) { const mv = c2.move(s); uc.push(mv.from + mv.to + (mv.promotion || '')); }
        const gn = pvGain(fens[m.ply], uc, fens[m.ply].split(' ')[1], uc.length).gain, [lo, hi] = { 'a pawn': [1, 1], 'two pawns': [2, 2], 'a piece': [3, 4], 'a rook': [5, 8], 'a queen': [9, 99] }[nets[1]];
        if (gn < lo || gn > hi) bad.push(`${g.w}-${g.b} ${m.san}: nets ${gn}, not ${nets[1]}`); }
    }
  }
  assert.deepEqual(bad, []);
});
test('7: the board check finds the false claims the review found', () => {
  // mozahm2 before the fix: Rc2+ "attacks his pawns from the side" (it attacks only the king)
  assert.deepEqual(falseClaims('6k1/5p2/4pp1p/1p6/1PrR4/4PP1P/5KP1/8 b - - 2 33', 'c4c2', 'Rc2+ puts the rook on the 7th rank, where it attacks his pawns from the side.'), ['no pawn attacked from the side: Rc2+ puts the rook on the 7th rank, where it attacks his pawns from the side.']);
  assert.equal(falseClaims('6k1/1r3p2/3N2pp/3p3P/3P2P1/R3P3/3bK3/8 b - - 7 35', 'b7b2', 'Rb2 puts the rook on the 7th rank, where it attacks his pawns from the side.').length, 1);
  assert.equal(falseClaims('1r4k1/3n1ppp/ppR1p3/4P3/1P1B4/4P3/P5PP/6K1 w - - 1 31', 'c6c7', 'Rc7 puts the rook on the 7th rank, where it attacks his knight on d7 and keeps his king on the back rank.').length, 1, 'the d7 knight and his own pawns hide g8 from the rook');
});
test('5: the space course: after 7...Nxd4 8.Qxd4 Bg7 the f6 knight blocks the bishop, and the text says so; the Dragon is yours', async () => {
  const { COURSES } = await import('../js/courses.js');
  const cs = COURSES.find(x => x.id === 'cspace'), step = cs.steps[1];
  const c = new Chess(step.fen); for (const s of ['Nxd4', 'Qxd4', 'Bg7']) c.move(s);
  assert.ok(!attacksFrom(c, 'g7').includes('d4'), 'Bg7 does not see d4');
  c.remove('f6'); assert.ok(attacksFrom(c, 'g7').includes('d4'), 'it does once the knight moves');
  assert.doesNotMatch(step.why, /your bishop hits the queen/);
  assert.match(step.why, /behind the f6 knight: when the knight moves, it hits the queen/);
  assert.doesNotMatch(cs.steps[0].text.join(' '), /brother/);
});
test('5: "Max Lange" names only lines through 5...Bc5 6.e5; 5...Nxe4 6.Re1 d5 7.Bxd5 is the Anderssen Attack, as the review\'s opening panel names it', async () => {
  const { WPIECES } = await import('../js/white.js');
  const key = f => f.split(' ').slice(0, 4).join(' ');
  const at = moves => { const c = new Chess(); return moves.split(' ').map(s => { c.move(s); return key(c.fen()); }); };
  const ML = at('e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5').pop(), AA = at('e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3').pop();
  let ml = 0, aa = 0;
  for (const p of WPIECES) {
    if (/^Max Lange/.test(p.name)) { assert.ok(at(p.moves).includes(ML), `${p.id} "${p.name}" never reaches the Max Lange`); ml++; }
    if (/^Anderssen Attack/.test(p.name)) { assert.ok(at(p.moves).includes(AA), p.id); aa++; }
    if (at(p.moves).includes(AA)) assert.doesNotMatch(p.name, /Max Lange/, p.id);
  }
  assert.ok(ml >= 8 && aa === 9, `${ml} Max Lange, ${aa} Anderssen pieces`);
  const { openingName } = await import('../js/review.js');
  const c = new Chess(), san = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3'.split(' '), uci = san.map(s => { const m = c.move(s); return m.from + m.to; });
  assert.match(openingName({ san, uci }, read('../data/openings.json')), /Anderssen Attack/);
});

/* ---------- Hebrew ---------- */
const ph = s => (s.match(/⟦\d+⟧/g) || []).sort().join();
test('Hebrew: every key of i18n-he-facts keeps its placeholders and has Hebrew letters', () => {
  for (const [k, v] of Object.entries(HE_FACTS)) { assert.equal(ph(v), ph(k), k); assert.match(v, /[א-ת]/, k); }
});
test('Hebrew: every trade the helper can name, in every sentence that says it, has Hebrew', () => {
  const kinds = { q: [0, 1, 2], r: [0, 1, 2], b: [0, 1, 2], n: [0, 1, 2], p: [0, 1, 2, 3, 4, 5] };
  let sides = [{}];
  for (const k of ORDER) { const next = []; for (const s of sides) for (const n of kinds[k]) next.push({ ...s, [k]: n }); sides = next; }
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }, val = s => ORDER.reduce((a, k) => a + V[k] * s[k], 0);
  const won = new Set(), ends = new Set();
  for (const mine of sides) for (const his of sides) {
    const t = { mine, his, net: val(mine) - val(his), promo: false }; if (t.net < 1) continue;
    won.add(wonWords(t)); ends.add(endWords(t, true)); ends.add(endWords(t, false));
  }
  const frames = w => [`In the end he wins ${w}.`, `The line wins him ${w}.`, `He captures it with Qxd4, and the line wins him ${w}.`, `He captures it with Qxd4. You win some of it back, but the line wins him ${w}.`,
    `He answers Bd3, and the line Bd3 Bc4 Bxf1 wins him ${w}.`, `The line Nxe4 d5 Ng3 wins ${w}.`, `After Bf4, Nxd4+ comes with check, and the follow-up wins him ${w}.`, `After Bf4, Nd5+ is a discovered check, and he wins ${w} with the follow-up.`,
    `Nxd5? He answers Rxd5 and wins ${w}.`, `Then Rxe4 takes your rook on e4, and the line wins him ${w}.`];
  const miss = [...won].flatMap(frames).concat([...ends]).map(s => mask(s).t).filter(k => !HE[k]);
  assert.ok(won.size > 60 && ends.size > 100, `${won.size} phrases, ${ends.size} closing sentences`);
  assert.ok([...won].some(w => /^material worth \d+ pawns$/.test(w)) && won.has('two knights for four pawns'), 'the mixed trades and four pawns are among them');
  assert.deepEqual([...new Set(miss)].slice(0, 5), []);
});
test('Hebrew: the "leaves you" words, the missed lines, whyNotText and the lesson texts have Hebrew', () => {
  const L = v => ({ t: 'c', v, pv: [] }), M = v => ({ t: 'm', v, pv: [] }), lines = [...[900, 400, 200, 100, 0, -100, -200, -400, -900].map(L), M(3), M(-3)];
  const miss = [];
  const chk = s => { const k = mask(s).t; if (!HE[k]) miss.push(k); };
  for (const a of lines) for (const b of lines) for (const me of ['w', 'b']) {
    const w = worseWords(b, a, me, '8/8/8/8/8/8/8/K6k w - - 0 1', '8/8/8/8/8/8/8/K6k b - - 0 1');
    chk(`After Bf4, the line Nxd4 Qxd4 leaves you ${w}.`); chk(`After Bf4, Nxd4+ comes with check, and the follow-up leaves you ${w}.`); chk(`He answers Nxd4, and the line Nxd4 Qxd4 leaves you ${w}.`);
  }
  for (const s of ['His last move, Kh7, was a mistake.', 'Rxf5 was the best answer: it leaves you a bit worse instead of clearly worse.', 'Rxf5 was the best move, but you stay losing.', 'Rxf5 was the best answer: it leaves you getting mated in 4 instead of checkmated.',
    'Nxd5 is an even trade after exd5, but your chances fall from 37% to 22%.', 'Nxd5 is an even trade after exd5, but it leaves you a bit worse.', "Nxd5? He answers Rxd5 and wins a rook's worth of material.", 'Your move allowed Bxf3. Bd2 does not.',
    'After Qc5+, he can take your queen on c5, but you take back: Qxc5 Bxc5.', 'This moment is being double-checked with a deeper search. Its explanation comes when that is done.']) chk(s);
  for (const x of read('../data/positional.json').filter(x => x.concept === 'rook7')) chk(x.why);
  assert.deepEqual(miss, []);
});

/* ---------- what a move missed (2026-12-23): his answer wins nothing, so the reason is what the best move had ---------- */
const MISS = {
  gain: {"fen": "2r2rk1/pp2qppp/4p3/3nQ3/3P4/5N2/PP3PPP/2R1R1K1 w - - 2 18", "me": "w", "uci": "g2g3", "best": {"t": "c", "v": 483, "pv": ["c1c8", "f8c8", "e5d5", "e6d5", "e1e7", "c8c1", "f3e1"]}, "line": {"t": "c", "v": -18, "pv": ["e7b4", "e5e2", "h7h6", "f3e5", "d5f6", "a2a3", "b4b6", "e5f3"]}, "bestW": 85.6},
  trade: {"fen": "4r1k1/1p1q1p1p/p1n2Qp1/8/8/P7/BP3PPP/4R1K1 w - - 3 29", "me": "w", "uci": "e1e8", "best": {"t": "c", "v": 678, "pv": ["f6f7", "d7f7", "e1e8", "g8g7", "a2f7", "g7f7", "e8c8", "f7e6"]}, "line": {"t": "c", "v": 4, "pv": ["d7e8", "h2h3"]}, "bestW": 92.4},
  mate: {"fen":"2kr3r/pp2Qp2/2p2p2/2N4p/6bP/6P1/PPP2q2/2K1RB1R b - - 1 20","me":"b","uci":"g4d7","best":{"t":"m","v":-3,"pv":["f2d2","c1b1","d2d1","e1d1","d8d1"]},"line":{"t":"c","v":748,"pv":["f1h3","f6f5","c5d7","d8d7","e7e5","f7f6","e5f6","h8d8"]},"bestW":97.5},
  none: {"fen": "8/6p1/1pp5/5P2/1PK2kPp/7P/8/8 w - - 3 55", "me": "w", "uci": "c4d3", "best": {"t": "c", "v": 379, "pv": ["c4d4", "f4g5", "d4e5", "b6b5", "e5d6", "g5f4", "d6c5", "f4e5"]}, "line": {"t": "c", "v": 0, "pv": ["f4e5", "d3e3", "e5d5", "e3d2", "d5d4", "d2c2", "d4e4", "c2c3"]}, "bestW": 80.1},
};
test('missed: a move his answer does not punish says what it missed: material by its pieces, or a mate', () => {
  assert.match(whyNotText(MISS.gain), /^\S+ misses a move that wins a piece\.$/);
  assert.match(whyNotText(MISS.trade), /^\S+ misses a move that wins a rook and a pawn for a bishop\.$/);
  assert.match(whyNotText(MISS.mate), new RegExp(`^\\S+ misses a forced mate in ${Math.abs(MISS.mate.best.v)}\\.$`));
});
test('missed: nothing is claimed without the best line, when it wins nothing, when the played move wins as much, or when the chances barely move', () => {
  assert.match(whyNotText({ ...MISS.gain, best: null }), /is clearly weaker/);
  assert.equal(whyNotText({ ...MISS.gain, best: null, plain: false }), '', 'a caller with more reasons gets nothing vague');
  assert.match(whyNotText(MISS.none), /is clearly weaker/);
  // a capture he simply takes back wins nothing: the count stops after his answer
  const f = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  assert.doesNotMatch(whyNotText({ fen: f, uci: 'a2a3', me: 'w', force: true, bestW: 60, best: { t: 'c', v: 100, pv: ['e4d5', 'd8d5', 'b1c3'] }, line: { t: 'c', v: 0, pv: ['d5e4'] } }), /misses/);
  // the same line without the evaluation behind it: no claim
  assert.doesNotMatch(whyNotText({ ...MISS.gain, best: { ...MISS.gain.best, v: MISS.gain.line.v + 50 * (MISS.gain.me === 'w' ? 1 : -1) }, force: true }), /misses/);
  // the played move wins the same piece another way: it missed nothing
  assert.doesNotMatch(whyNotText({ ...MISS.gain, uci: MISS.gain.best.pv[0], line: { ...MISS.gain.line, pv: MISS.gain.best.pv.slice(1) }, force: true }), /misses/);
});
test('missed: the sentences have Hebrew', async () => {
  const { hasHebrew } = await import('../js/i18n.js');
  for (const s of ['a piece', 'a pawn', 'a rook', 'two pawns', 'a queen for a pawn', 'a rook and a pawn for a bishop', 'the exchange (a rook for a knight)', 'material worth 2 pawns', "a rook's worth of material"]) assert.ok(hasHebrew(`Bd2 misses a move that wins ${s}.`), s);
  for (const s of ['Bd2 misses a forced mate in 3.', 'O-O misses a move that wins a rook.', 'Kf7 misses a way to get a new queen.']) assert.ok(hasHebrew(s), s);
});

test('tellsWhy: a line that only names a move, or a general rule, is not a reason', () => {
  for (const s of ['His best answer is h6.', 'The problem only shows a few moves later: Qe2+ Be6 b4 Qc6 b5.', 'Then f6.', 'You play a6.',
    'His king walks towards the centre. In an endgame an active king is worth a lot.']) assert.equal(tellsWhy(s), false, s);
  for (const s of ['He answers Qd4, attacking your queen on f6.', 'He answers Bxe6, taking your bishop on e6.', 'You were winning. After g3 you are about equal.']) assert.equal(tellsWhy(s), true, s);
});

// winsSurely's own legality test (no history, no hash) against the published move counts of the standard positions: castling, en passant,
// promotions and pins are all in them. A check it reports is a check on the board.
test('winsSurely: its moves are chess.js\'s legal moves, and its checks are checks', () => {
  const nodes = (c, depth) => {
    let n = 0;
    for (const m of moveList(c)) {
      const l = moveLook(c, m, true);
      if (!l) continue;
      if (depth === 1) { n++; c._makeMove(m); assert.equal(l === 2, c.isCheck(), c.fen()); c._undoMove(); continue; }
      c._makeMove(m); n += nodes(c, depth - 1); c._undoMove();
    }
    return n;
  };
  for (const [fen, depth, want] of [
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ]) assert.equal(nodes(new Chess(fen), depth), want, fen);
});

// The work of one call is bounded, captures played out included. A board full of pieces, whose proof would take more: "not sure". The same
// answer every time (positions are counted, not milliseconds), and the next call starts afresh.
test('winsSurely: a proof bigger than the work allowed is "not sure"', () => {
  const big = () => winsSurely('1n1n4/4R3/1BR5/1k2nRB1/1B2rb2/3Rb3/3Q1q2/5QnK w - - 0 1', 'd3d5', 12);
  assert.equal(big(), false);
  assert.equal(big(), false);
  assert.equal(winsSurely('4k3/8/8/3r4/8/8/8/3QK3 w - - 0 1', 'd1d5', 5), true);
});
