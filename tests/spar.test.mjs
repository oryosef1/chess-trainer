// Opening sparring v2 (docs/specs/2026-12-18-sparring.md, acceptance tests 1-10): scopes, move orders, end lines, the draw, the coach's
// weights, grading, the calibrated "Like your opponents" level, the play-out verdict, book depth, and the Hebrew.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json adds the backup's learned set and games (else a fixture copy of its markers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const SP = await import('../js/spar.js');
const { classifyGame } = await import('../js/core.js');
const { explain } = await import('../js/explain.js');
const CD = await import('../js/cards.js');
const { WPIECES, WORDER } = await import('../js/white.js');
const { DRPIECES } = await import('../js/dragon.js');
const { GPIECES } = await import('../js/grunfeld.js');
const { binifyRep } = await import('../js/rep_bini.js');
const { Chess } = await import('../lib/chess.js');

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const WHITE = { key: 'white', name: 'White with 1.e4', P: WPIECES, side: 'w' };
const DRAGON = { key: 'dragon', name: 'Accelerated Dragon', P: DRPIECES, side: 'b' };
const GR = { key: 'gr', name: 'Grünfeld', P: GPIECES, side: 'b' };
const B = binifyRep({ WPIECES, WORDER });
const BWHITE = { key: 'white', name: B.white.name, P: B.white.P, side: 'w' };
const byId = (T, id) => T.P.find(P => P.id === id);
const groupScopes = T => SP.scopesOf(T).filter(s => s.kind === 'group');
const posAfter = sans => { const c = new Chess(); for (const m of sans) c.move(m); return CD.posKey(c); };
// the backup's learned markers (Dec 15), as a fixture copy when CT_BACKUP is not there
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')) : null;
const K_FIXTURE = 'adv-h4 adv-nc3 adv1 adv2 c-main-long c-main-ne2 c-main-nf3 c-nc5 d-london d-slav d-slav-main d-trunk exch fantasy main-nd2 main1 main2 panov side-c4 side-d3 trunk two-knights w-al-d5 w-al-d6 w-al-e6 w-al-g6 w-al-g6-bg7 w-al-nc6 w-al-nf6 w-fr-adv w-tk-d4 w-trunk'.split(' ');

/* ---------- 1. scopes ---------- */
test('1. scopes: the tree screen\'s groups, the start scope and the line scope', () => {
  const dg = groupScopes(DRAGON);
  // 19 main-line pieces, not 15 (this test predates them; checked 2026-12-17: all 49 Dragon lines end in different positions, all in this group):
  // 4f39f2e (the Accelerated main lines) replaced 8 pieces (ad-bc4, -f3, -h3, -h4, ad-be2, ad-be2-d4, ad-nb3, ad-nb3-oo) with 11 (ad-bb3, -a4, -bxd5,
  // -f3, -oo, -qd2, ad-be2-d5, ad-be2-nxc6, ad-nb3-a5, -exd5, -f3): +3; 58eed26 added ad-bb3-oo-nxc6 (the answer to 10.Nxc6): +1.
  assert.deepEqual(dg.map(s => s.pieceIds.length), [3, 20, 15, 11, 5, 5, 4, 2, 8, 6, 1], 'the Dragon has 11 groups of 3, 20, 15, 11, 5, 5, 4, 2, 8, 6 and 1 lines');
  // 2026-12-21: the Anti-Sicilians are four groups of their own (Grand Prix 5, Alapin 5, Closed Sicilian 4, King's Indian Attack 2) and the 3 other second moves (2.Bc4, 2.b3, 2.b4); 2.f4 d5 is gone (2...Nc6 replaces it): 65 lines.
  // 2026-12-20: the Smith-Morra Gambit is its own group of 7 (ad-morra, ad-morra2 and 5 new), so the Anti-Sicilians keep 9 and the tree has 54 lines; 2026-12-20: ad-6nxc6-bg5 (the 9.Bg5 pin trap) makes the other-fifth-and-sixth group 9 lines and the tree 55.
  assert.equal(dg[1].id, 'dragon-g1'); assert.equal(dg[1].name, 'Main line: 5.Nc3 Bg7 6.Be3 Nf6');
  for (const id of ['ad-bb3', 'ad-bb3-a4', 'ad-bb3-bxd5', 'ad-bb3-f3', 'ad-bb3-oo', 'ad-bb3-qd2', 'ad-be2-d5', 'ad-be2-nxc6', 'ad-nb3-a5', 'ad-nb3-exd5', 'ad-nb3-f3', 'ad-bb3-oo-nxc6']) assert.ok(dg[1].pieceIds.includes(id), id);
  const all = SP.scopesOf(DRAGON);
  // 2026-12-29: four short lines for common moves that had no answer: 69 lines.
  // 2026-12-29: six more short lines for common moves: 75 lines.
  // 2026-12-29: five more (7.Qd2, 3.c3 d5 4.e5, 3.Bc4 e6 4.c3, the Rossolimo 5.c3, the Smith-Morra after 2.Nf3): 80 lines.
  assert.equal(all[0].kind, 'tree'); assert.equal(all[0].pieceIds.length, 80);
  assert.equal(all.filter(s => s.kind === 'line').length, 80, 'one line scope per line');
  const sic = groupScopes(WHITE).find(s => /Sicilian/.test(s.name));
  assert.equal(sic.pieceIds.length, 19);
  for (const id of sic.pieceIds) assert.ok(byId(WHITE, id).moves.startsWith('e4 c5 c3'), id);
  const st = SP.scopeOfStart(WHITE, ['e4', 'c5']);
  assert.deepEqual([...st.pieceIds].sort(), [...sic.pieceIds].sort(), 'the lines after 1.e4 c5 are the Sicilian group');
  assert.equal(st.id, sic.id, 'the same lines give the group\'s own scope id');
  const bs = groupScopes(BWHITE).find(s => s.name === 'Against the Sicilian (2.Nf3)');
  assert.ok(bs, "the second profile's White has its own Sicilian group"); assert.equal(bs.pieceIds.length, 14);
  const ls = SP.lineScope(WHITE, byId(WHITE, 'w-fr-adv'));
  assert.ok(ls.pieceIds.includes('w-fr-adv') && ls.pieceIds.includes('w-al-e6'), 'w-al-e6 reaches the French Advance end by the Alapin move order');
  assert.equal(ls.id, 'white-p-w-fr-adv');
});

/* ---------- 2. move orders ---------- */
test('2. move orders: the set-up moves are each target\'s own', () => {
  // a fixture copy of the Dragon with a 2...g6 move order in the "Main line: 5.Nc3" group
  const X = { id: 'ad-x-g6', name: 'Hyper-Accelerated order', group: 'Main line: 5.Nc3 Bg7 6.Be3 Nf6', requires: ['ad-nc3'], from: 12, moves: 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6 Nc3 Bg7 Be3 Nf6 Bc4', why: {}, plan: { text: '' } };
  const T = { ...DRAGON, P: [...DRPIECES, X] };
  const g = groupScopes(T)[1];
  assert.ok(g.pieceIds.includes('ad-x-g6'));
  const s = SP.setup(X, g.startSet);
  assert.equal(s.ply, 8, 'set up to 4...g6 (ply 8)');
  assert.deepEqual(s.moves, ['e4', 'c5', 'Nf3', 'g6', 'd4', 'cxd4', 'Nxd4', 'Nc6'], 'its own moves, 2...g6 first');
  // w-al-e6 in the French Advance line scope: 1.e4 is set, then 1...c5 and he is asked 2.c3
  const ls = SP.lineScope(WHITE, byId(WHITE, 'w-fr-adv'));
  const e6 = SP.setup(byId(WHITE, 'w-al-e6'), ls.startSet);
  assert.deepEqual(e6.moves, ['e4']); assert.equal(byId(WHITE, 'w-al-e6').moves.split(' ')[e6.ply + 1], 'c3');
  // the plain groups
  for (const id of g.pieceIds.filter(id => id !== 'ad-x-g6')) assert.equal(SP.startPly(byId(DRAGON, id), g.startSet), 8, id);
  const sic = groupScopes(WHITE).find(s => /Sicilian/.test(s.name));
  for (const id of sic.pieceIds) assert.equal(SP.startPly(byId(WHITE, id), sic.startSet), 1, id);
  // a tree (and Everything) starts from move 1
  assert.equal(SP.startPly(byId(WHITE, 'w-al-e6'), SP.scopesOf(WHITE)[0].startSet), 0);
});

/* ---------- 3. end lines ---------- */
test('3. end lines on the backup\'s learned set', () => {
  const ks = BACKUP ? Object.keys(BACKUP.deck).filter(k => k.startsWith('k-')).map(k => k.slice(2)) : K_FIXTURE;
  if (BACKUP) assert.deepEqual([...ks].sort(), [...K_FIXTURE].sort(), 'the fixture copy matches the backup');
  const learned = new Set(ks);
  const ends = SP.endLines(WPIECES, P => learned.has(P.id));
  assert.deepEqual(ends.map(P => P.id).sort(), ['w-tk-d4', 'w-al-d5', 'w-al-nf6', 'w-al-nc6', 'w-al-d6', 'w-al-e6', 'w-fr-adv', 'w-al-g6', 'w-al-g6-bg7'].sort());
  // none is continued by another; w-fr-adv and w-al-e6 end on one position and both stay
  for (const P of ends) for (const Q of ends) if (P !== Q) assert.ok(!SP.continues(Q, P), `${Q.id} continues ${P.id}`);
  assert.equal(CD.walkPiece(byId(WHITE, 'w-fr-adv')).pos.at(-1), CD.walkPiece(byId(WHITE, 'w-al-e6')).pos.at(-1));
  assert.equal(SP.endLines(DRPIECES, P => learned.has(P.id)).length, 0, 'no Dragon line learned by Dec 15');
});

/* ---------- 4. the draw ---------- */
test('4. shares: even with no game counts, blended with 3 or more games', () => {
  const sic = groupScopes(WHITE).find(s => /Sicilian/.test(s.name));
  const at = posAfter(['e4', 'c5', 'c3']);
  const even = SP.branchShares(WHITE, sic.pieceIds, new Map()).get(at);
  const moves = Object.keys(even);
  assert.ok(moves.length >= 5, 'Black has several replies to 2.c3 in the tree');
  for (const m of moves) assert.ok(Math.abs(even[m] - 1 / moves.length) < 1e-12, m);
  // 2 games: still even; 4 games (3 of them 2...d5): blended evenly with his opponents' choices
  const two = SP.branchShares(WHITE, sic.pieceIds, new Map([[at, { d5: 2 }]])).get(at);
  assert.ok(Math.abs(two.d5 - 1 / moves.length) < 1e-12, 'fewer than 3 games: even');
  const four = SP.branchShares(WHITE, sic.pieceIds, new Map([[at, { d5: 3, Nf6: 1, e5: 7 }]])).get(at);
  assert.ok(Math.abs(four.d5 - (0.5 / moves.length + 0.5 * 3 / 4)) < 1e-12, 'd5: half even, half 3 of the 4 games in the tree');
  assert.ok(Math.abs(four.Nf6 - (0.5 / moves.length + 0.5 * 1 / 4)) < 1e-12);
  assert.ok(Math.abs(four.e6 - 0.5 / moves.length) < 1e-12, 'a move his opponents never played keeps half of an even share');
  assert.ok(Math.abs(Object.values(four).reduce((a, b) => a + b, 0) - 1) < 1e-12, 'the shares add to 1');
  // his own move points are not shares
  assert.equal(SP.branchShares(WHITE, sic.pieceIds, new Map()).get(posAfter(['e4', 'c5'])), undefined);
});
test('4. reach is the product along the path from the start, with the floor 0.5 / targets', () => {
  const sic = groupScopes(WHITE).find(s => /Sicilian/.test(s.name));
  const sh = SP.branchShares(WHITE, sic.pieceIds, new Map());
  const P = byId(WHITE, 'w-al-g6-bg7'), w = CD.walkPiece(P), m = P.moves.split(' ');
  let prod = 1; for (let i = 1; i < m.length; i++) { const x = sh.get(w.pos[i]); if (x) prod *= x[m[i]]; }
  assert.ok(Math.abs(SP.reach(P, 1, sh) - prod) < 1e-12);
  assert.ok(prod < 1 && prod > 0);
  const ws = SP.targetWeights([P, byId(WHITE, 'w-al-d5')], sh, new Map([['w-al-g6-bg7', 1], ['w-al-d5', 1]]));
  assert.ok(Math.abs(ws.get('w-al-g6-bg7') - Math.max(prod, 0.25)) < 1e-12, 'the floor: half of an even share among 2 targets');
});
test('4. the draw: no repeat until every target has come once; weakest first; the session size', () => {
  let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const targets = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, w: [0.7, 0.1, 0.1, 0.1][i] }));
  for (let run = 0; run < 30; run++) {
    const out = SP.drawLines({ targets, n: 10, mode: 'mixed', weightOf: t => t.w, statsOf: () => null, rng, now: 0 });
    assert.equal(out.length, 10);
    assert.equal(new Set(out.slice(0, 4).map(t => t.id)).size, 4, 'the first 4 rounds are 4 different lines');
    assert.equal(new Set(out.slice(4, 8).map(t => t.id)).size, 4, 'then every line again before any third time');
  }
  // never sparred counts double, 7 days or more 1.5 times: a line sparred yesterday comes first less often
  const now = Date.UTC(2026, 11, 18), day = 864e5;
  const st = { a: { last: { at: now - day } }, b: { last: null }, c: { last: { at: now - 8 * day } } };
  const first = { a: 0, b: 0, c: 0 };
  for (let run = 0; run < 3000; run++) first[SP.drawLines({ targets: targets.slice(0, 3).map(t => ({ ...t, w: 1 })), n: 1, mode: 'mixed', weightOf: t => t.w, statsOf: t => st[t.id], rng, now })[0].id]++;
  assert.ok(first.b > first.c && first.c > first.a, JSON.stringify(first));
  assert.ok(Math.abs(first.b / first.a - 2) < 0.35 && Math.abs(first.c / first.a - 1.5) < 0.3, JSON.stringify(first));
  // weakest first: slipped last session, then the highest mean D, then the lowest recall
  const W = { p: { last: { slips: 0 }, D: 7, recall: 0.9 }, q: { last: { slips: 1 }, D: 3, recall: 0.99 }, r: { last: null, D: 7, recall: 0.5 }, s: { last: { slips: 0 }, D: 9, recall: 0.95 } };
  const wk = SP.drawLines({ targets: ['p', 'q', 'r', 's'].map(id => ({ id })), n: 4, mode: 'weakest', weightOf: () => 1, statsOf: t => W[t.id], rng, now });
  assert.deepEqual(wk.map(t => t.id), ['q', 's', 'r', 'p']);
  assert.deepEqual([1, 2, 5, 9].map(t => SP.sessionSize('recall', t)), [2, 4, 10, 10]);
  assert.deepEqual([1, 2, 5].map(t => SP.sessionSize('spar', t)), [2, 3, 3]);
});
test('4. a line\'s own cards: mean D and recall from P.from on', () => {
  const reg = CD.buildRegistry(WHITE), P = byId(WHITE, 'w-al-d5'), today = '2026-12-18';
  const own = SP.ownCardIds(reg, P);
  assert.ok(own.length > 0 && own.every(id => reg.cards.get(id).pieces.some(x => x.P.id === P.id && x.ply >= P.from)));
  assert.ok(!own.includes(CD.cardIdAt(reg, CD.walkPiece(P).pos[0], 'e4')), '1.e4 is w-trunk\'s card, before w-al-d5\'s from');
  const cards = Object.fromEntries(own.map((id, i) => [id, { S: 10, D: i ? 6 : 8, due: today, reps: 1, lapses: 0, last: Date.UTC(2026, 11, 8) }]));
  const s = SP.lineStats(reg, cards, P, today);
  assert.ok(Math.abs(s.D - (8 + 6 * (own.length - 1)) / own.length) < 1e-9);
  assert.ok(s.recall > 0 && s.recall < 1);
});

/* ---------- 5. the coach's weights ---------- */
test('5. oppWeights keeps today\'s oppPick formula (3 golden cases)', () => {
  const e4 = { e5: 35, c5: 25, e6: 10, c6: 8, d5: 7, d6: 4, g6: 3, Nf6: 3, Nc6: 2, b6: 1 };
  assert.deepEqual(SP.oppWeights(['e5', 'c5', 'e6', 'c6', 'd5', 'Nf6'], e4, { c5: 1, d5: 1 }), [8, 9, 3, 2.6, 5.4, 1.6]);
  assert.deepEqual(SP.oppWeights(['d6', 'Nc6', 'e6', 'g6'], { d6: 40, Nc6: 30, e6: 20, g6: 6, Nf6: 4 }, { Nc6: 2 }), [9, 13, 5, 2.2]);
  assert.deepEqual(SP.oppWeights(['a6', 'h6', 'Nf6'], {}, {}), [1, 1, 1]);
});

/* ---------- 6. judge ---------- */
test('6. judge: the target\'s move, a slip, the second learned move, one grade a session', () => {
  const reg = CD.buildRegistry(WHITE), today = '2026-12-18', now = Date.UTC(2026, 11, 18, 12);
  const P = byId(WHITE, 'w-al-d5'), ids = CD.pieceCardIds(reg, P), w = CD.walkPiece(P);
  const fresh = { S: 3, D: 5, due: '2026-12-25', reps: 1, lapses: 0, last: now - 864e5 };
  const cards = Object.fromEntries(ids.map(id => [id, { ...fresh }]));
  const c3 = CD.cardIdAt(reg, w.pos[2], 'c3');
  let r = SP.judge({ reg, cards, target: P, ply: 2, san: 'c3', today, now, graded: new Set() });
  assert.equal(r.ok, true); assert.equal(r.grade, null, 'right, but not due: left alone');
  cards[c3] = { ...fresh, due: today };
  r = SP.judge({ reg, cards, target: P, ply: 2, san: 'c3', today, now, graded: new Set() });
  assert.deepEqual(r.grade, { id: c3, G: 3 }, 'right on a due card: Good');
  r = SP.judge({ reg, cards, target: P, ply: 2, san: 'Nf3', today, now, graded: new Set() });
  assert.equal(r.ok, false); assert.equal(r.right, 'c3'); assert.deepEqual(r.grade, { id: c3, G: 1 }, 'a slip: Again on the target\'s exact card');
  r = SP.judge({ reg, cards, target: P, ply: 2, san: 'Nf3', today, now, graded: new Set([c3]) });
  assert.equal(r.grade, null, 'a card is graded once a session');
  // the White position with more than one move of his: the other learned move is right and switches the target
  const A = byId(WHITE, 'w-bc5-h6'), Bp = byId(WHITE, 'w-bc5-d6-h6');
  const aw = CD.walkPiece(A), bw = CD.walkPiece(Bp), am = A.moves.split(' '), bm = Bp.moves.split(' ');
  let k = -1; for (let i = 0; i < am.length; i++) { const j = bw.pos.indexOf(aw.pos[i]); if (i % 2 === 0 && j >= 0 && bm[j] !== am[i]) { k = i; break; } }
  assert.ok(k > 0, 'w-bc5-h6 and w-bc5-d6-h6 part at a move of his');
  const alts = SP.altsAt([A, Bp], A, k);
  assert.equal(alts.length, 1); assert.equal(alts[0].P, Bp);
  const kb = bw.pos.indexOf(aw.pos[k]);
  r = SP.judge({ reg, cards: {}, target: A, ply: k, san: bm[kb], learnedAlt: alts, today, now, graded: new Set() });
  assert.equal(r.ok, true); assert.equal(r.switchTo.P, Bp); assert.equal(r.switchTo.ply, kb);
});

/* ---------- 7. calibration ---------- */
test('7. "Like your opponents": clubProbs over the 161 positions gives his opponents\' numbers', () => {
  const F = read('./fixtures/spar-opp.json');
  assert.equal(F.positions.length, 161); assert.equal(F.multipv, 10); assert.equal(F.nodes, 120000);
  let L = 0, p10 = 0, p20 = 0;
  for (const pos of F.positions) {
    const side = pos.fen.split(' ')[1], ps = SP.clubProbs(pos.lines, side);
    assert.ok(Math.abs(ps.reduce((a, x) => a + x.p, 0) - 1) < 1e-9);
    for (const x of ps) { assert.ok(x.loss <= SP.CAP, 'no move above cap has any chance'); L += x.p * x.loss; if (x.loss >= 10) p10 += x.p; if (x.loss >= 20) p20 += x.p; }
  }
  const n = F.positions.length; L /= n; p10 = p10 / n * 100; p20 = p20 / n * 100;
  console.log(`   calibration (tau ${SP.TAU}, cap ${SP.CAP}): loss ${L.toFixed(2)} a move, ${p10.toFixed(1)}% on moves losing 10+, ${p20.toFixed(1)}% on 20+`);
  assert.ok(L >= 3.5 && L <= 4.8, 'mean loss ' + L);
  assert.ok(p10 >= 8 && p10 <= 15, '10+ ' + p10);
  assert.ok(p20 >= 3 && p20 <= 8, '20+ ' + p20);
  const above = F.positions.reduce((a, pos) => { const side = pos.fen.split(' ')[1], best = Math.max(...pos.lines.map(l => SP.winOf(l, side))); return a + pos.lines.filter(l => best - SP.winOf(l, side) > SP.CAP).length; }, 0);
  assert.ok(above > 0, 'the fixture has moves above cap, and they get no chance');
  // clubPick follows the chances
  let s = 3; const rng = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pos = F.positions[0], probs = SP.clubProbs(pos.lines, pos.fen.split(' ')[1]), cnt = {};
  for (let i = 0; i < 4000; i++) { const u = SP.clubPick(pos.lines, pos.fen.split(' ')[1], rng); cnt[u] = (cnt[u] || 0) + 1; }
  for (const x of probs) assert.ok(Math.abs((cnt[x.uci] || 0) / 4000 - x.p) < 0.04, x.uci);
});

/* ---------- 8. the verdict ---------- */
test('8. verdict on records with real searches', () => {
  const V = read('./fixtures/spar-verdict.json');
  const clean = SP.verdict(V.clean, null);
  assert.equal(clean.myMoves, 10);
  assert.equal(clean.sentence, 'No mistakes in 10 moves');
  assert.equal(clean.mistakes.length, 0);
  const one = SP.verdict(V.one, null);
  assert.equal(one.mistakes.length, 1);
  assert.match(one.sentence, /^1 mistake: \d+\.(\.\.)?\S+ \(−\d+%\)$/);
  assert.ok(one.sentence.includes(one.worst.text) && one.sentence.includes(`−${Math.round(one.worst.loss)}%`));
  const many = SP.verdict(V.plural, null);
  assert.ok(many.mistakes.length >= 3);
  assert.match(many.sentence, /^\d mistakes; the worst: \S+ \(−\d+%\)$/);
  // the worst move is the largest loss of his
  for (const v of [one, many]) assert.equal(v.worst.loss, Math.max(...v.labels.filter(e => e.color === v.color && !e.beyond).map(e => e.loss)));
  // his opponent's errors: an engine move losing 10 or more; punished only when his next move is Best, Excellent or Good (or better)
  for (const v of [clean, one, many]) for (const e of v.oppErrors) {
    assert.ok(e.loss >= 10 && v.labels[e.i].color !== v.color);
    const nx = v.labels[e.i + 1];
    assert.equal(e.punished, ['brilliant', 'great', 'best', 'excellent', 'good'].includes(nx.label));
  }
  assert.ok(clean.oppErrors.length >= 1 && clean.oppErrors.every(e => e.punished), 'the clean record punished both of his errors');
  assert.ok(one.oppErrors.some(e => !e.punished), 'the one-mistake record let one go');
  assert.match(clean.oppSentence, /punished/);
  assert.ok(Number.isFinite(clean.startW) && Number.isFinite(clean.endW));
  assert.equal(clean.labels[0].text, '9.' + V.clean.plies[0].san, 'move numbers count from the game start');
});

// A move the explanation says is beyond what he can be expected to see is not counted: not in the number, not the worst, not in the chips
const UNSEEN = 'This one is beyond what you can be expected to see, so it is not counted against you.';
test('8b. a move the app does not count is neither in the number nor the worst', () => {
  const V = read('./fixtures/spar-verdict.json');
  const said = (rec, e) => {
    const x = rec.plies[e.i], mini = SP.miniGame(x, rec.color), ev = classifyGame(mini).events[0];
    return !!ev && explain(mini, ev).lines.includes(UNSEEN);
  };
  for (const [name, rec] of [['unseen', V.unseen], ['mixed', V.many]]) {
    const v = SP.verdict(rec, null), out = v.labels.filter(e => e.beyond);
    assert.ok(out.length >= 1 && out.every(e => e.color === v.color && ['mistake', 'miss', 'blunder'].includes(e.label) && said(rec, e)), name + ': the uncounted moves are the ones the explanation says so of');
    assert.ok(v.mistakes.every(e => !e.beyond && !said(rec, e)), name + ': none of them is in the number');
    assert.ok(!v.worst || !v.worst.beyond, name + ': nor the worst');
    const bad = v.labels.filter(e => e.color === v.color && ['mistake', 'miss', 'blunder'].includes(e.label));
    assert.equal(['mistake', 'miss', 'blunder'].reduce((a, l) => a + (v.mine[l] || 0), 0), bad.length - out.length, name + ': nor in the chips');
    if (name === 'unseen') { assert.equal(v.mistakes.length, 0); assert.equal(v.sentence, 'No mistakes are counted against you.'); }
    else { assert.ok(v.mistakes.length >= 1); assert.match(v.sentence, /^(1 mistake: |\d+ mistakes; the worst: )/); assert.ok(v.sentence.includes(v.mistakes.slice().sort((a, b) => b.loss - a.loss)[0].text)); }
  }
});

/* ---------- 9. book depth ---------- */
test('9. bookWalk: how far his real games stay in book', () => {
  const run = (T, games) => {
    const rs = games.filter(g => g.color === 'w' && g.san[0] === 'e4').map(g => SP.bookWalk(T, g.san)).filter(Boolean);
    const L = rs.map(r => r.L).sort((a, b) => a - b);
    return { n: rs.length, median: L[L.length >> 1], me: rs.filter(r => r.who === 'me').length };
  };
  const seed = read('../data/games-seed.json');
  assert.deepEqual(run({ ...WHITE }, seed), { n: 110, median: 4, me: 89 });
  if (BACKUP) { const ids = new Set(seed.map(g => g.id)); const r = run({ ...WHITE }, [...seed, ...BACKUP.games.filter(g => !ids.has(g.id))]); assert.equal(r.n, 119); assert.equal(r.me, 96); }
  assert.equal(run({ ...BWHITE }, read('../data/games-seed-bi-p.json').filter(g => parseInt(g.tc, 10) >= 600 && g.end <= 1797170984)).median, 7, "the second profile's White on its seed as of Dec 13 (rapid games; the seed has since taken in blitz)");
  // the walk itself: a game that leaves at his own 2.Nf3 (the tree plays 2.c3)
  const r = SP.bookWalk({ ...WHITE }, ['e4', 'c5', 'Nf3', 'd6']);
  assert.equal(r.L, 2); assert.equal(r.who, 'me'); assert.equal(r.played, 'Nf3'); assert.equal(r.book, 'c3');
  assert.equal(SP.bookStay({ ...WHITE }, seed.filter(g => g.color === 'w' && g.san[0] === 'e4').slice(0, 20)).n, 20);
});

test('the day plan knows a sparring line: 330 s, the Openings block, 2 idle minutes (D9)', async () => {
  const PL = await import('../js/plan.js');
  assert.equal(PL.START_PACE.spar, 330); assert.equal(PL.KIND_BLOCK.spar, 'openings'); assert.equal(PL.idleOf('spar'), 120);
  // the 30-minute day drops the plain entry and keeps a sparring must-do
  const p = PL.plan({ hours: 0.5, queues: { openings: [{ id: 'cards', kind: 'card', n: 10 }, { id: 'spar', kind: 'spar', n: 3, act: 'spar' }] }, mustDos: [] });
  assert.ok(!p.blocks.find(b => b.id === 'openings').entries.some(e => e.id === 'spar'));
  const q = PL.plan({ hours: 5, queues: { openings: [{ id: 'cards', kind: 'card', n: 10 }, { id: 'sur', kind: 'card', n: 0 }, { id: 'spar', kind: 'spar', n: 3, act: 'spar' }, { id: 'new', kind: 'newmove', n: 5 }] }, mustDos: [] });
  const ids = q.blocks.find(b => b.id === 'openings').entries.map(e => e.id);
  assert.ok(ids.indexOf('spar') > ids.indexOf('cards') && ids.indexOf('spar') < ids.indexOf('new'));
  assert.equal(q.blocks.find(b => b.id === 'openings').entries.find(e => e.id === 'spar').planned, 3);
});

/* ---------- 10. Hebrew and the service worker ---------- */
test('10. every sparring sentence has Hebrew with its placeholders; the service worker caches the new files', async () => {
  const { mask } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  const { HE_SPAR } = await import('../js/i18n-he-spar.js');
  const { allSamples } = await import('../js/spartext.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t + '   e.g. ' + s); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 60);
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_SPAR)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k), 'unused key ' + k);
    assert.ok(!/\bקו\b|הקו/.test(v), 'a line is וריאנט: ' + k);
  }
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/spar.js', './js/spartext.js', './js/i18n-he-spar.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.ok(readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8').includes('HE_SPAR'), 'merged in js/i18n-he.js');
});
