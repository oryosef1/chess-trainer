// Prep for an opponent (docs/specs/2026-12-18-prep.md): the weighted walk, gaps, readiness, sampling, his style from his openings, the
// expectimax choosing a prep tree, his habit in the player's own games, where he goes wrong, the round's end, the opening search, and the Hebrew.
// No network: tests/fixtures/prep-games.json holds 20 synthetic games of his as Black against 1.e4 c5 2.c3 (and 3 as White).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { V as VJS } from '../js/version.js'; // the one version (bumped at each release); tests compare to it, never to a literal
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const PR = await import('../js/prep.js');
const CD = await import('../js/cards.js');
const { WPIECES } = await import('../js/white.js');
const { Chess } = await import('../lib/chess.js');

const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const FIX = read('./fixtures/prep-games.json');
const ROWS = read('../data/opening-lines.json').l;
const WHITE = { key: 'white', name: 'White with 1.e4', P: WPIECES, side: 'w', slot: 'w' };
const posAfter = sans => { const c = new Chess(); for (const m of sans) c.move(m); return CD.posKey(c); };
const sp = s => s.split(' ');
// a fixture prep tree against the Najdorf (the English Attack, to move 12), as the najdorf lane's tree is shaped: side White, slot 'prep'
const NAJ_LINES = [
  ['naj-e5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5 g5 b4'],
  ['naj-e6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e6 f3 b5 g4 h6 Qd2 Nbd7 O-O-O Bb7 h4 b4'],
  ['naj-ng4', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 Ng4 Bg5 h6 Bh4 g5 Bg3 Bg7 h3 Ne5 f3 Nbc6'],
];
const NAJ = { key: 'najfix', name: 'English Attack', side: 'w', slot: 'prep', P: NAJ_LINES.map(([id, moves], i) => ({ id, name: id, group: 'Najdorf', requires: i ? ['naj-e5'] : [], moves, from: i ? 10 : 0, why: {}, quiz: null, plan: null })) };
const BLACK = PR.pickGames(FIX.games, 'b').games; // all 20 (16 slow ones are fewer than 20)
const BOOK = PR.hisBook(BLACK);
const najdorf = () => PR.openLinesFor(ROWS, ['Sicilian Defense: Najdorf Variation']);

/* ---------- his games ---------- */
test('pickGames: his colour only; only the slow games when 20 or more, else all', () => {
  assert.equal(FIX.games.length, 23);
  const all = PR.pickGames(FIX.games, 'b');
  assert.equal(all.all, 20); assert.equal(all.slow, false); assert.equal(all.games.length, 20); // 16 slow ones are fewer than 20
  const slow = PR.pickGames(FIX.games, 'b', 10);
  assert.equal(slow.slow, true); assert.equal(slow.games.length, 16); assert.ok(slow.games.every(g => g.speed !== 'blitz'));
  assert.equal(PR.pickGames(FIX.games, 'w').games.length, 3);
});
test('hisBook: his moves after 1.e4 c5 2.c3, with the games and his points', () => {
  const e = BOOK.get(posAfter(sp('e4 c5 c3')));
  assert.equal(e.n, 20);
  assert.deepEqual(Object.fromEntries(Object.entries(e.moves).map(([k, v]) => [k, v.n])), { d5: 9, Nf6: 5, a6: 2, d6: 2, e6: 2 });
  assert.equal(e.moves.d5.pts, 1 + 0.5 + 1 + 0 + 1 + 1 + 0 + 0 + 0);
});

/* ---------- the weighted walk ---------- */
test('predict: the replies weighted by his frequencies; the top line is his most frequent one; probabilities multiply', () => {
  const r = PR.predict({ trees: [WHITE], side: 'w', book: BOOK, style: PR.styleFromGames(BLACK, 'b') });
  assert.ok(r.lines.length >= 3 && r.lines.length <= 6, r.lines.length);
  const top = r.lines[0];
  // 2...d5 in 9 of 20 games, then 6...e6 (in the tree) in 6 of those 9: 0.45 x 6/9 = 0.30
  assert.deepEqual(top.san.slice(0, 12), sp('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6'));
  assert.ok(Math.abs(top.p - 0.3) < 1e-9, top.p);
  // the most frequent: more of his games followed it to move 6 than any other line
  const follow = L => BLACK.filter(g => L.san.slice(0, 12).every((m, i) => g.san[i] === m)).length;
  for (const L of r.lines.slice(1)) assert.ok(follow(top) >= follow(L), L.san.join(' '));
  for (const L of r.lines.slice(1)) assert.ok(L.p <= top.p);
  // 2...Nf6: 5 of 20
  const nf6 = r.lines.find(L => L.san[3] === 'Nf6'); assert.ok(nf6 && Math.abs(nf6.p - 0.25) < 1e-9, nf6 && nf6.p);
  // his games reached the top line to move 10 (6 games, he scored 4.5 of 6), no further
  assert.ok(top.reach.last.n === 6 && top.reach.last.ply === 19 && top.reach.last.pts === 4.5, JSON.stringify(top.reach));
  // he never plays 2...g6 or 2...Nc6 here: no line for them
  assert.ok(!r.lines.some(L => ['g6', 'Nc6'].includes(L.san[3])));
  assert.ok(r.lines.every(L => L.trees.includes('white') && !L.prep));
});
test('predict: gap detection: 2...a6 (10% of his games) and 6...Nc6 (3 of 9), each with its share and path', () => {
  const r = PR.predict({ trees: [WHITE], side: 'w', book: BOOK, style: null });
  const a6 = r.gaps.find(g => g.san === 'a6');
  assert.ok(a6, JSON.stringify(r.gaps.map(g => g.san)));
  assert.deepEqual(a6.path, sp('e4 c5 c3')); assert.equal(a6.n, 2); assert.ok(Math.abs(a6.share - 0.1) < 1e-9);
  assert.deepEqual(a6.replies.slice().sort(), ['Nc6', 'Nf6', 'd5', 'd6', 'e6', 'g6']);
  const nc6 = r.gaps.find(g => g.san === 'Nc6');
  assert.ok(nc6 && nc6.path.join(' ') === 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2' && Math.abs(nc6.share - 3 / 9) < 1e-9 && Math.abs(nc6.p - 0.15) < 1e-9, JSON.stringify(nc6));
  // a move he played once is no gap (2 games or more)
  const one = PR.predict({ trees: [WHITE], side: 'w', book: PR.hisBook(BLACK.filter((g, i) => g.san[3] !== 'a6' || i === 14)) });
  assert.ok(!one.gaps.some(g => g.san === 'a6'));
});

/* ---------- his openings (no username) ---------- */
test('the opening search, the short name and the lines of a chosen opening', () => {
  const hits = PR.searchOpenings(ROWS, 'najdorf');
  assert.equal(hits[0].name, 'Sicilian Defense: Najdorf Variation'); assert.equal(hits[0].eco, 'B90');
  assert.ok(PR.searchOpenings(ROWS, 'sicilian najdorf english').every(h => /Najdorf.*English/.test(h.name)));
  assert.equal(PR.shortName('Sicilian Defense: Najdorf Variation'), 'Najdorf');
  assert.equal(PR.shortName('French Defense'), 'French');
  assert.equal(PR.shortName('Sicilian Defense: Najdorf Variation, English Attack'), 'English Attack');
  const ol = najdorf();
  assert.equal(ol.filter(l => l.main).length, 1);
  assert.equal(ol.find(l => l.main).moves, 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6');
  assert.ok(ol.length > 20 && ol.every(l => l.name.startsWith('Sicilian Defense: Najdorf Variation')));
});
test('style: a Najdorf player against 2.c3 gets 2...d6 and 2...Nf6 first, then 2...d5, then the rest', () => {
  const ol = najdorf(), style = PR.styleOf(ol, 'b');
  assert.ok(style.get('d6') > style.get('Nf6') && style.get('Nf6') > (style.get('e6') || 0));
  const idx = PR.unionIndex([WHITE]), e = idx.get(posAfter(sp('e4 c5 c3')));
  const w = PR.replyWeights({ replies: e.his, at: null, style });
  assert.equal(w.how, 'style');
  assert.deepEqual(w.w.slice(0, 3).map(x => x.san), ['d6', 'Nf6', 'd5']);
  // a guess leaves a share for moves outside the tree; the lines (other: 0) share the tree's replies among themselves
  const sum = ws => ws.w.reduce((a, x) => a + x.p, 0);
  assert.ok(sum(w) < 0.95 && sum(w) > 0.5, sum(w));
  assert.ok(Math.abs(sum(PR.replyWeights({ replies: e.his, at: null, style, other: 0 })) - 1) < 1e-9);
  // the walk: his opening's own moves where its lines go (1...c5), then the style at 2.c3; the top line is 2...d6
  const r = PR.predict({ trees: [WHITE], side: 'w', book: PR.linesBook(ol, 'b'), style, minN: 1, gapN: 1, games: false });
  assert.equal(r.lines[0].san.slice(0, 4).join(' '), 'e4 c5 c3 d6');
  assert.ok(r.lines.slice(0, 3).every(L => ['d6', 'Nf6'].includes(L.san[3])), r.lines.map(L => L.san[3]).join(','));
  assert.equal(r.lines[0].reach, null);
});

/* ---------- several trees: the expectimax and a prep tree ---------- */
test('a prep tree: a Najdorf player meets it (6...e5, 6...e6, 6...Ng4); a 2...e6 player still meets 2.c3; without it, 2.c3', () => {
  const ol = najdorf(), book = PR.linesBook(ol, 'b'), style = PR.styleOf(ol, 'b');
  const withPrep = PR.predict({ trees: [WHITE, NAJ], side: 'w', book, style, minN: 1, gapN: 1, blend: 0.3, games: false });
  assert.ok(withPrep.lines.every(L => L.san.slice(0, 11).join(' ') === 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3'), withPrep.lines.map(L => L.san.slice(0, 12).join(' ')).join(' | '));
  assert.deepEqual([...new Set(withPrep.lines.map(L => L.san[11]))].sort(), ['Ng4', 'e5', 'e6']);
  assert.ok(withPrep.lines.every(L => L.prep && L.trees.includes('najfix') && L.prepKeys.join() === 'najfix'));
  // a move of his opening that the prep tree does not have is a gap: 7...Be7 (half of his lines after 6...e5 7.Nb3; the tree has 7...Be6)
  assert.deepEqual(withPrep.gaps.map(g => g.path.join(' ') + ' ' + g.san), ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be7']);
  const without = PR.predict({ trees: [WHITE], side: 'w', book, style, minN: 1, gapN: 1, games: false });
  assert.ok(without.lines.every(L => L.san[2] === 'c3'));
  // a player who answers 2.Nf3 with 2...e6 every time: the Najdorf tree does not cover him, so 2.c3
  const e6games = Array.from({ length: 6 }, () => ({ color: 'b', score: 0.5, speed: 'rapid', san: sp('e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6') }))
    .concat(Array.from({ length: 4 }, () => ({ color: 'b', score: 0.5, speed: 'rapid', san: sp('e4 c5 c3 e6 d4 d5 e5 Nc6 Nf3 Qb6 a3') })));
  const e6 = PR.predict({ trees: [WHITE, NAJ], side: 'w', book: PR.hisBook(e6games), style: PR.styleFromGames(e6games, 'b') });
  assert.ok(e6.lines.every(L => L.san[2] === 'c3' && !L.prep), e6.lines.map(L => L.san.slice(0, 4).join(' ')).join(' | '));
});

test('the book depth: a transposition reached late never caps the same position reached early', () => {
  // X = 1.e4 e5 2.Nf3 Nc6, reached at ply 6 by 1.e3 e6 2.e4 e5 3.Nf3 Nc6 (looked at first) and at ply 4 by 1.e4 e5 2.Nf3 Nc6
  const mk = (id, moves) => ({ id, name: id, group: '', requires: [], moves, from: 0, why: {}, quiz: null, plan: null });
  const T = { key: 'tp', name: 'tp', side: 'w', slot: 'w', P: [mk('slow', 'e3 e6 e4 e5 Nf3 Nc6'), mk('main', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7')] };
  // his games follow both lines, so every reply of his is his own (no guesses)
  const games = ['e3 e6 e4 e5 Nf3 Nc6', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'].flatMap(m => [0, 1].map(() => ({ color: 'b', score: 0.5, speed: 'rapid', san: sp(m) })));
  const r = PR.predict({ trees: [T], side: 'w', book: PR.hisBook(games), maxPly: 10 });
  const root = r.choices.find(x => x.path.length === 0), v = san => root.opts.find(o => o.san === san).v;
  // by 1.e3: 5 plies to X at ply 6, then 4 before ply 10; by 1.e4: 3 plies to X at ply 4, then all 6 of its moves (a memo by position alone
  // kept X's 4 from ply 6, and gave 1.e4 only 8)
  assert.equal(v('e3'), 10); assert.equal(v('e4'), 10);
  assert.equal(r.depth, 10);
});
test('a prep tree is never played for nothing: his own replies there leave it at once, so the tree with book after its move goes first', () => {
  const mk = (id, moves) => ({ id, name: id, group: '', requires: [], moves, from: 0, why: {}, quiz: null, plan: null });
  const W = { key: 'w', name: 'w', side: 'w', slot: 'w', P: [mk('w1', 'e4 e5 Nf3 Nc6'), mk('w2', 'e4 c5 c3 d5')] };
  const P = { key: 'p', name: 'p', side: 'w', slot: 'prep', P: [mk('p1', 'e4 c5 Nf3 d6 d4 cxd4')] };
  const games = Array.from({ length: 4 }, () => ({ color: 'b', score: 0.5, speed: 'rapid', san: sp('e4 c5 Nf3 Nc6') }));
  const r = PR.predict({ trees: [W, P], side: 'w', book: PR.hisBook(games), style: null });
  const at = r.choices.find(x => x.path.join(' ') === 'e4 c5');
  // 2.c3: no games of his there, a guess (2...d5, with a share left for other moves: half a ply); 2.Nf3: he answers 2...Nc6, outside the
  // prep tree (nothing after the move itself)
  assert.deepEqual(at.opts.map(o => [o.san, o.v]).sort(), [['Nf3', 1], ['c3', 1.5]]);
  assert.equal(at.pick, 'c3');
  assert.ok(r.lines.every(L => L.san[2] === 'c3' && !L.prep), r.lines.map(L => L.san.join(' ')).join(' | '));
});

test('the real Najdorf prep tree (js/najdorf.js, slot prep): a Najdorf player\'s lines go 2.Nf3 into it, 6...e5, 6...e6 and 6...Ng4', async () => {
  const { NPIECES } = await import('../js/najdorf.js');
  const NAJDORF = { key: 'najdorf', name: 'vs the Najdorf: English Attack', side: 'w', slot: 'prep', P: NPIECES };
  const ol = najdorf();
  const r = PR.predict({ trees: [WHITE, NAJDORF], side: 'w', book: PR.linesBook(ol, 'b'), style: PR.styleOf(ol, 'b'), minN: 1, gapN: 1, blend: 0.3, games: false });
  assert.ok(r.lines.length >= 3 && r.lines.every(L => L.san.slice(0, 11).join(' ') === 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3' && L.prepKeys.includes('najdorf')), r.lines.map(L => L.san.slice(0, 12).join(' ')).join(' | '));
  for (const m of ['e5', 'e6', 'Ng4']) assert.ok(r.lines.some(L => L.san[11] === m), m);
  // and his games of 2.c3 lines only (the fixture): no data of his after 2.Nf3, so the prep tree gets no preference and 2.c3 stays
  const g = PR.predict({ trees: [WHITE, NAJDORF], side: 'w', book: BOOK, style: PR.styleFromGames(BLACK, 'b') });
  assert.ok(g.lines.every(L => L.san[2] === 'c3' && !L.prep));
});

/* ---------- readiness ---------- */
test('readiness: the share of the line\'s moves known and not due; a move in two trees counts once', () => {
  const reg = CD.buildRegistry(WHITE), san = sp('e4 c5 c3 d6 d4 Nf6 Bd3 cxd4 cxd4 Nc6 Ne2 e5 d5');
  const moves = PR.lineCards({ white: reg }, san, 'w');
  assert.deepEqual(moves.map(m => m.san), ['e4', 'c3', 'd4', 'Bd3', 'cxd4', 'Ne2', 'd5']);
  assert.ok(moves.every(m => m.cards.length === 1));
  const today = '2026-12-17', now = new Date(2026, 11, 17, 12).getTime();
  const card = due => ({ S: 5, D: 5, due, reps: 1, lapses: 0, learnedAt: now - 5 * 864e5 });
  const cards = { white: {} };
  cards.white[moves[0].cards[0].id] = card('2026-12-20');
  cards.white[moves[1].cards[0].id] = card('2026-12-25');
  cards.white[moves[2].cards[0].id] = card('2026-12-16'); // due
  cards.white[moves[3].cards[0].id] = card('2026-12-30');
  const r = PR.readiness(moves, cards, today, now);
  assert.deepEqual(r, { total: 7, known: 4, due: 1, ready: 3, pct: 43 });
  // a second tree with the same first move (1.e4): still 7 moves; 1.e4 is ready when either tree's card is
  const reg2 = CD.buildRegistry(NAJ), both = PR.lineCards({ white: reg, najfix: reg2 }, san, 'w');
  assert.equal(both[0].cards.length, 2); assert.ok(both.slice(1).every(m => m.cards.length === 1));
  cards.white[moves[0].cards[0].id] = card('2026-12-01'); // due in White
  assert.deepEqual(PR.readiness(both, cards, today, now), { total: 7, known: 4, due: 2, ready: 2, pct: 29 });
  cards.najfix = { [both[0].cards.find(x => x.key === 'najfix').id]: card('2026-12-30') }; // not due in the prep tree
  assert.deepEqual(PR.readiness(both, cards, today, now), { total: 7, known: 4, due: 1, ready: 3, pct: 43 });
  // the drill: one card per known move, each move once (of two cards, the one due first)
  const dc = PR.drillCards([...both, ...both], cards);
  assert.equal(dc.length, 4); assert.equal(dc[0].key, 'white');
  assert.equal(PR.readiness([], cards, today, now).pct, 0);
});

/* ---------- Spar: sampling his move ---------- */
test('sampleMove: by his frequencies, the same with the same seed', () => {
  const ws = BOOK.get(posAfter(sp('e4 c5 c3'))).moves;
  const seq = rng => Array.from({ length: 30 }, () => PR.sampleMove(ws, rng));
  assert.deepEqual(seq(PR.rngOf(7)), seq(PR.rngOf(7)));
  assert.notDeepEqual(seq(PR.rngOf(7)), seq(PR.rngOf(8)));
  const rng = PR.rngOf(2026), n = 4000, cnt = {};
  for (let i = 0; i < n; i++) { const m = PR.sampleMove(ws, rng); cnt[m] = (cnt[m] || 0) + 1; }
  for (const [m, x] of Object.entries(ws)) assert.ok(Math.abs(cnt[m] / n - x.n / 20) < 0.03, `${m}: ${cnt[m] / n} vs ${x.n / 20}`);
  assert.equal(PR.sampleMove([{ san: 'c5', p: 1 }], PR.rngOf(1)), 'c5');
  assert.equal(PR.sampleMove([], PR.rngOf(1)), null);
});
test('prepLimit: 8 of his moves after the game leaves the prep\'s lines (after the longest line it is still on)', () => {
  const lines = [{ san: sp('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6') }, { san: sp('e4 c5 c3 Nf6 e5 Nd5') }];
  assert.equal(PR.prepLimit(lines, sp('e4'), 'w'), 4 + 8);             // on both: the longest has 4 of his moves
  assert.equal(PR.prepLimit(lines, sp('e4 c5 c3 Nf6'), 'w'), 3 + 8);   // only on the second: 3 of his moves
  assert.equal(PR.prepLimit(lines, sp('e4 c5 Nf3'), 'w'), 1 + 8);      // he left with his own 2nd move: 1 move on the lines, then 8 (2.Nf3 the first)
  assert.equal(PR.prepLimit(lines, sp('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4'), 'w'), 4 + 8);
  assert.equal(PR.prepLimit([{ san: sp('e4 c5 c3 d6') }], sp('e4'), 'b'), 2 + 8);
});

/* ---------- his habit: the player's own games ---------- */
test('habit: his tree plays 2.c3, his games 2.Nf3 (27 of 33): the warning, his answer to 2.Nf3 and the player\'s score after it', () => {
  const ol = najdorf(), his = PR.linesBook(ol, 'b');
  const r = PR.predict({ trees: [WHITE], side: 'w', book: his, style: PR.styleOf(ol, 'b'), minN: 1, gapN: 1, games: false });
  const mine = [
    ...Array.from({ length: 12 }, (_, i) => ({ san: sp('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'), score: i < 4 ? 1 : 0 })),
    ...Array.from({ length: 15 }, () => ({ san: sp('e4 c5 Nf3 Nc6 d4 cxd4'), score: 0.5 })),
    ...Array.from({ length: 6 }, () => ({ san: sp('e4 c5 c3 d5 exd5 Qxd5'), score: 1 })),
    ...Array.from({ length: 10 }, () => ({ san: sp('e4 e5 Nf3 Nc6'), score: 1 })),
  ];
  const h = PR.habit({ games: mine, lines: r.lines, side: 'w', his });
  assert.ok(h, 'a habit');
  assert.equal(h.ply, 2); assert.equal(h.prep, 'c3'); assert.equal(h.usual, 'Nf3'); assert.equal(h.n, 27); assert.equal(h.total, 33);
  assert.deepEqual(h.path, ['e4', 'c5']);
  assert.equal(h.reply.san, 'd6'); assert.ok(h.reply.share > 0.9, h.reply.share);
  assert.deepEqual(h.score, { n: 12, pts: 4 });
  // fewer than 5 games there, or a habit that is the prep's move: no warning
  assert.equal(PR.habit({ games: mine.slice(0, 3), lines: r.lines, side: 'w', his }), null);
  assert.equal(PR.habit({ games: mine.slice(27), lines: r.lines, side: 'w', his }), null);
});

/* ---------- where he goes wrong ---------- */
test('wrongCands and wrongRank: his moves on the lines and past their end; a losing move or a bad score, worst first', () => {
  const r = PR.predict({ trees: [WHITE], side: 'w', book: BOOK, style: PR.styleFromGames(BLACK, 'b') });
  const cands = PR.wrongCands({ games: BLACK, lines: r.lines, side: 'w' });
  const k = (path, san) => posAfter(sp(path)) + ' ' + san;
  const byKey = new Map(cands.map(x => [x.key, x]));
  assert.ok(!byKey.has(k('e4', 'c5')), 'his first move is an opening choice');
  // the ones he lost most after first: the 2...d5 line (9 games, 4.5 points), deepest first; then 6...Nc6 (3 games, 0 points)
  assert.deepEqual(cands.slice(0, 5).map(x => x.san), ['Bg4', 'Nf6', 'Qxd5', 'd5', 'Nc6']);
  assert.equal(byKey.get(k('e4 c5 c3', 'a6')).n, 2); // his move off the lines (the position is on them)
  assert.equal(byKey.get(k('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2', 'Nc6')).n, 3);
  assert.ok(!cands.some(x => x.path.slice(0, 12).join(' ') === 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 Nc6'), 'past a gap that is not a line end: not counted');
  assert.ok(cands.every(x => x.n >= 2));
  const evals = new Map([
    [k('e4 c5 c3', 'a6'), { loss: 12, bestSan: 'd4' }],
    [k('e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2', 'Nc6'), { loss: 2, bestSan: 'O-O' }], // he scored 0 of 3: counts by the score
    [k('e4', 'c5'), { loss: 1, bestSan: 'c3' }],                                       // 20 games, 50%: no
    [k('e4 c5 c3', 'Nf6'), { loss: 3, bestSan: 'e5' }],                                // 5 games, 60%: no
  ]);
  const w = PR.wrongRank(cands, evals);
  assert.deepEqual(w.map(x => x.san), ['Nc6', 'a6']);
  assert.ok(w.length <= 5);
});

/* ---------- the Hebrew and the service worker ---------- */
test('every prep sentence has Hebrew with its placeholders; the service worker caches the new files', async () => {
  const { mask } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  const { HE_PREP } = await import('../js/i18n-he-prep.js');
  const { allSamples } = await import('../js/preptext.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t + '   e.g. ' + s); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 50, n);
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_PREP)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k), 'unused key ' + k);
    assert.ok(!/\bקו\b|הקו/.test(v), 'a line is וריאנט: ' + k);
  }
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['./js/prep.js', './js/preptext.js', './js/i18n-he-prep.js']) assert.ok(shell.includes(`'${f}'`), f);
  // the openings' lines (366 KB) are fetched on first use only, and kept by the runtime cache of /data/ (stale-while-revalidate)
  assert.ok(!shell.includes('opening-lines.json'), 'not precached');
  const route = sw.split('\n').find(l => l.includes(String.raw`/\/data\/|`));
  assert.ok(route && route.includes('staleWhileRevalidate(req,'), 'the /data/ route is stale-while-revalidate');
  assert.equal((/const V = '([\w-]+)'/.exec(sw) || [])[1], VJS, 'sw.js V is js/version.js V'); assert.match(sw, /const ART = 'art-ct-4'/);
  assert.ok(readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8').includes('HE_PREP'), 'merged in js/i18n-he.js');
});

/* ---------- after the game's date ---------- */
test('after the date: no share of its own, asked until answered; put away and bring back change nothing else', () => {
  const today = '2026-12-22';
  const mk = () => [
    { id: 'today', date: today, name: 'a' }, { id: 'ahead', date: '2026-12-30', name: 'b' }, { id: 'none', date: null, name: 'c' },
    { id: 'old', date: '2026-12-10', name: 'd', parts: [1], wrong: { w: [] }, drilled: '2026-12-09' }, { id: 'yesterday', date: '2026-12-21', name: 'e', dismissed: true },
  ];
  const preps = mk(), by = id => preps.find(p => p.id === id);
  assert.deepEqual(PR.upcoming(preps, today).map(p => p.id), ['today', 'ahead'], 'the extra share of the day ends with the date');
  assert.deepEqual(PR.upcoming(preps, '2026-12-31').map(p => p.id), []);
  assert.deepEqual(PR.askable(preps, today).map(p => p.id), ['yesterday', 'old'], 'latest first; never one without a date, never before the day is over');
  PR.setAnswer(by('old'), 'away', 5);
  assert.deepEqual(by('old'), { ...mk()[3], answer: 'away', answerAt: 5 }, 'put away: nothing deleted, the date and the history stay');
  assert.ok(PR.isAway(by('old')));
  assert.deepEqual(PR.askable(preps, today).map(p => p.id), ['yesterday']);
  PR.setAnswer(by('yesterday'), 'keep', 6);
  assert.equal(by('yesterday').date, null, 'kept: an ordinary set of lines');
  assert.deepEqual(PR.askable(preps, today), []);
  PR.setAnswer(by('old'), 'keep', 7);   // bring back
  assert.ok(!PR.isAway(by('old')) && by('old').date === null);
  assert.deepEqual([by('old').parts, by('old').drilled], [[1], '2026-12-09']);
  PR.setDate(by('old'), '2026-12-01', 8);
  assert.deepEqual(PR.askable(preps, today).map(p => p.id), ['old'], 'a new date is a new question after it');
});

test('nothing learned: the line to learn is the one that follows his line, from its start', async () => {
  const { NPIECES } = await import('../js/najdorf.js');
  const najdorf = sp('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3');
  const learn = (san, known = []) => PR.firstToLearn(san, NPIECES, 'w', P => known.includes(P.id))?.id ?? null;
  assert.equal(learn(najdorf), 'nj-trunk'); // not the Accelerated Dragon, though 2.Nf3 is in that line too
  assert.equal(learn(najdorf, ['nj-trunk']), 'nj-e5');
  assert.equal(learn(sp('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3')), 'nj-acc');
  assert.equal(learn(sp('d4 d5 c4')), null);
  // as Black, a line that never gets to a reply of his teaches nothing
  const black = [{ id: 'b1', moves: 'e4 c5 Nf3 d6', requires: [] }];
  assert.equal(PR.firstToLearn(sp('e4 e5 Nf3'), black, 'b', () => false), null);
  assert.equal(PR.firstToLearn(sp('e4 c5 Nc3'), black, 'b', () => false)?.id, 'b1');
});
