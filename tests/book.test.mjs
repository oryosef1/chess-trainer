// Your hand against your book, part A and B (docs/specs/2026-12-16-your-book.md): the game note on a card, the look-alike line, the changed quiz option.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as CD from '../js/cards.js';
import { winW } from '../js/core.js';
const { PIECES } = await import('../js/caro.js');

const T = { key: 'caro', P: PIECES, side: 'b' }, reg = CD.buildRegistry(T);
const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW), END = NOW / 1000;
const TK = ['e4', 'c6', 'Nc3', 'd5', 'Nf3', 'dxe4', 'Nxe4']; // the position of the tk-dxe4 card (...Nf6)
const posAfter = san => { const c = new Chess(); for (const m of san) c.move(m); return CD.posKey(c); };
const tkId = CD.cardIdAt(reg, posAfter(TK), 'Nf6');
const learn = (ids, at) => Object.fromEntries(ids.map(id => [id, { ...CD.learningCard({ today: TODAY, now: at, wait: false }), learnedAt: at }]));
// an eval list for a game: one entry per position, white-POV centipawns, with a best line
const evs = (n, cp, pv = {}) => Array.from({ length: n + 1 }, (_, i) => ({ l: [{ t: 'c', v: Array.isArray(cp) ? cp[i] : cp, ...(pv[i] ? { pv: pv[i] } : {}) }] }));
const game = (id, san, end, extra = {}) => ({ id, san, end, color: 'b', opp: 'Opp' + id, ...extra });

test('a left learned line gives a note on the graded card, with win percentages and a UCI line', () => {
  const san = [...TK, 'Bf5', 'Ng3', 'Bg6'];
  const cp = Array(12).fill(0); cp[7] = 20; cp[8] = 150; // Black's chances fall after ply 7
  const g = game('a', san, END - 3600, { ev: evs(10, cp, { 8: ['f1b5', 'c8d7', 'b5d7', 'b8d7', 'e1g1', 'e7e6', 'a2a3'] }) });
  const learned = learn([tkId], (END - 86400) * 1000);
  const devs = {};
  const r = CD.walkGame({ reg, cards: learned, g, today: TODAY, now: NOW, devs });
  assert.deepEqual(r.grades.map(x => x.G), [1]);
  assert.deepEqual(Object.keys(devs), [tkId]);
  const n = devs[tkId];
  assert.equal(n.ply, 7); assert.equal(n.played, 'Bf5'); assert.equal(n.playedUci, 'c8f5'); assert.equal(n.gid, 'a'); assert.equal(n.learned, true);
  assert.equal(n.n, 1); assert.equal(n.first, n.end); assert.equal(n.shown, 0); assert.equal(n.opp, 'Opp' + 'a');
  assert.equal(n.wb, Math.round(100 - winW(20)));
  assert.ok(n.wb - n.wa > 8);
  assert.deepEqual(n.pv, ['f1b5', 'c8d7', 'b5d7', 'b8d7', 'e1g1', 'e7e6']); // up to 6 plies, UCI
});

test('a line that is not learned (or learned after the game) gives learned: false on the first card at the position', () => {
  const g = game('b', [...TK, 'Bf5'], END - 3600, { ev: evs(9, 10) });
  for (const cards of [{}, learn([tkId], NOW)]) {
    const devs = {}; CD.walkGame({ reg, cards, g, today: TODAY, now: NOW, devs });
    assert.equal(devs[tkId].learned, false); assert.equal(devs[tkId].ply, 7);
  }
  assert.equal(reg.byPos.get(posAfter(TK))[0], tkId);
});

test('no note: the opponent leaves, his first move, a game that stays in the book', () => {
  const devs = {}, cards = learn([...reg.cards.keys()], (END - 86400) * 1000);
  CD.walkGame({ reg, cards, g: game('c', ['e4', 'c6', 'a3', 'd5'], END), today: TODAY, now: NOW, devs }); // he plays c6; the opponent leaves the tree at a3
  CD.walkGame({ reg, cards, g: game('d', ['e4', 'Nf6', 'e5', 'Nd5'], END), today: TODAY, now: NOW, devs }); // his own deviation at ply 1: the opening choice
  CD.walkGame({ reg, cards, g: game('e', ['e4', 'c6', 'd4', 'd5', 'e5', 'c5'], END), today: TODAY, now: NOW, devs }); // in the book to the end
  assert.deepEqual(devs, {});
  // a coach game has no opponent to name
  CD.walkGame({ reg, cards: {}, g: game('coach-1', [...TK, 'Bf5'], END), today: TODAY, now: NOW, devs });
  assert.deepEqual(devs, {});
});

test('missing evals give nulls and no line', () => {
  const devs = {};
  CD.walkGame({ reg, cards: {}, g: game('f', [...TK, 'Bf5'], END), today: TODAY, now: NOW, devs });
  const n = devs[tkId]; assert.equal(n.wb, null); assert.equal(n.wa, null); assert.deepEqual(n.pv, []);
  const half = game('g', [...TK, 'Bf5'], END - 5, { ev: [...evs(6, 0), { l: [{ t: 'c', v: 10 }] }] }); // evals up to the position before the move only
  const d2 = {}; CD.walkGame({ reg, cards: {}, g: half, today: TODAY, now: NOW, devs: d2 });
  assert.notEqual(d2[tkId].wb, null); assert.equal(d2[tkId].wa, null);
});

test('the newest game by end wins whatever the order; n and first count all; shown resets', () => {
  const san = [...TK, 'Bf5'], mk = (id, end) => game(id, san, end, { ev: evs(9, 0) });
  const games = [mk('x1', END - 3 * 86400), mk('x2', END - 2 * 86400), mk('x3', END - 1 * 86400)];
  const run = order => { const devs = {}; for (const g of order) { const first = !devs[tkId]; CD.walkGame({ reg, cards: {}, g, today: TODAY, now: NOW, devs }); if (first) devs[tkId].shown = 1; } return devs; };
  const a = run(games), b = run([games[2], games[0], games[1]]), c = run([games[1], games[2], games[0]]);
  for (const d of [a, b, c]) { assert.equal(d[tkId].gid, 'x3'); assert.equal(d[tkId].n, 3); assert.equal(d[tkId].first, END - 3 * 86400); }
  assert.equal(a[tkId].shown, 0); // the newest came last: reset
  assert.equal(b[tkId].shown, 1); // newer first, then older ones: the shown count of the newest stays
  // the same game twice is not counted twice
  const devs = run([games[0]]); CD.walkGame({ reg, cards: {}, g: games[0], today: TODAY, now: NOW, devs }); assert.equal(devs[tkId].n, 1);
});

test('unknown card ids give no explanation', () => {
  assert.equal(CD.noteBranch({ reg, id: 'c-caro-gone', note: { played: 'a3', playedUci: 'a2a3' } }), null);
});

test('the 200 cap drops the oldest by end', () => {
  const devs = {}; for (let i = 0; i < 200; i++) devs['id' + i] = { end: 1000 + i, gid: 'g' + i, n: 1, first: 1000 + i, shown: 0 };
  CD.addNote(devs, 'new', { gid: 'gn', end: 5000 });
  assert.equal(Object.keys(devs).length, 200); assert.ok(!devs.id0 && devs.id1 && devs.new);
  CD.addNote(devs, 'older', { gid: 'go', end: 10 }); // older than all: it is the one dropped
  assert.equal(Object.keys(devs).length, 200); assert.ok(!devs.older && devs.id1);
});

test('the backfill covers the last 14 days, grades nothing and counts a game once', () => {
  const cards = learn([tkId], (END - 90 * 86400) * 1000), before = JSON.stringify(cards);
  const games = [game('r1', [...TK, 'Bf5'], END - 86400, { ev: evs(9, 0) }), game('r2', [...TK, 'Bf5'], END - 20 * 86400, { ev: evs(9, 0) }), game('r3', ['e4', 'c6', 'a3'], END - 86400)];
  const devs = {};
  const seen = CD.backfillNotes({ games, pick: () => ({ reg, cards }), devs, today: TODAY, now: NOW });
  assert.deepEqual([...seen].sort(), ['r1', 'r3']); // r2 is older than 14 days
  assert.equal(JSON.stringify(cards), before); // no card was graded
  assert.equal(devs[tkId].n, 1); assert.equal(devs[tkId].gid, 'r1'); assert.equal(devs[tkId].learned, true);
});

test('fixture: the 15 Dec Two Knights game gives a note on the tk-dxe4 card through the backfill (not learned yet)', () => {
  const g = JSON.parse(readFileSync(new URL('./fixtures/two-knights-15dec.json', import.meta.url)));
  const now = (g.end + 3600) * 1000, today = CD.localDate(now);
  const devs = {}, cards = learn([tkId], now); // the card is newer than the game
  CD.backfillNotes({ games: [g], pick: () => ({ reg, cards }), devs, today, now });
  const n = devs[tkId];
  assert.ok(n, 'a note on the tk-dxe4 card'); assert.equal(n.learned, false); assert.equal(n.played, 'Bf5'); assert.equal(n.ply, 7); assert.equal(n.opp, 'Charlie_Barry');
  assert.ok(n.wb >= 40 && n.wb <= 60 && n.wa >= 40 && n.wa <= 60, `${n.wb} ${n.wa}`); assert.deepEqual(n.pv, []);
  const b = CD.noteBranch({ reg, id: tkId, note: n });
  assert.equal(b.kind, 'quiz'); assert.match(b.why, /^Natural, because \.\.\.Bf5 is your move after 3\.Nc3 dxe4 4\.Nxe4\./);
  assert.deepEqual(b.look.diffs, ['his knight is on f3, not g1', 'his pawn is on d2, not d4']);
});

test('the look-alike line: ...Bf5 at the Two Knights position is your move in the Classical', () => {
  const l = CD.lookAlike({ reg, id: tkId, playedUci: 'c8f5', learned: () => false });
  assert.ok(l); assert.deepEqual(l.diffs, ['his knight is on f3, not g1', 'his pawn is on d2, not d4']);
  const names = new Set(PIECES.filter(P => P.moves.startsWith('e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5') || P.moves.startsWith('e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5')).map(P => P.name));
  assert.ok(names.has(l.P.name) || /Bf5/.test(l.P.moves), l.P.name + ' / ' + l.P.moves);
  assert.equal(new Chess(reg.cards.get(l.id).fenBefore).move(reg.cards.get(l.id).san).san, 'Bf5');
  // a learned piece wins a tie, then the lower ply
  const all = [...reg.cards.get(l.id).pieces]; if (all.length > 1) {
    const pick = all[all.length - 1].P.id, r = CD.lookAlike({ reg, id: tkId, playedUci: 'c8f5', learned: P => P.id === pick });
    assert.equal(r.P.id, pick);
  }
});

test('a pair with 4 differences gives no line; from-to matching treats Nf6 and Ngf6 as one move', () => {
  const far = CD.buildRegistry({ key: 't', side: 'b', P: [
    { id: 'a', moves: 'e4 e5 Nf3 Nc6', from: 0 }, { id: 'b', moves: 'd4 d5 c4 e6 Nc3 Nc6', from: 0 },
  ] });
  const a = [...far.cards.values()].find(c => c.san === 'Nc6' && c.pieces[0].P.id === 'a');
  assert.equal(CD.lookAlike({ reg: far, id: a.id, playedUci: 'b8c6' }), null);
  const four = CD.differences('rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 'rnbqkbnr/ppp2ppp/4p3/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR b KQkq - 1 3', 'b');
  assert.ok(four === null || four.length > 3);
  // Nf6 and Ngf6: the same from and to squares
  const fake = { side: 'b', cards: new Map([
    ['h', { id: 'h', pos: 'H', san: 'Nf6', fenBefore: 'r1bqkbnr/pppppppp/2n5/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 1 2', pieces: [{ P: { id: 'p' }, ply: 3 }] }],
    ['o', { id: 'o', pos: 'O', san: 'Ngf6', fenBefore: 'r1bqkbnr/pppnpppp/3p4/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2', pieces: [{ P: { id: 'q' }, ply: 5 }] }],
  ]) };
  const r = CD.lookAlike({ reg: fake, id: 'h', playedUci: 'g8f6' });
  assert.ok(r && r.id === 'o', JSON.stringify(r));
});

test('the Advance and a quiet move: the box says "not your line" and never a look-alike', () => {
  const adv = ['e4', 'c6', 'd4', 'd5', 'e5'], id = CD.cardIdAt(reg, posAfter(adv), 'c5'); assert.ok(id);
  const base = { played: 'Bf5', playedUci: 'c8f5', wb: 50, wa: 48, pv: [] };
  const b = CD.noteBranch({ reg, id, note: base });
  assert.equal(b.kind, 'line'); assert.equal(b.look, null); assert.equal(b.book, 'c5'); assert.ok(b.bookWhy && b.bookWhy.length > 10);
  assert.equal(CD.noteBranch({ reg, id, note: { ...base, wb: null, wa: null } }).look, null);
});

test('a costly move gets the cost branch with the opponent best answer in SAN', () => {
  const adv = ['e4', 'c6', 'd4', 'd5', 'e5'], id = CD.cardIdAt(reg, posAfter(adv), 'c5');
  const b = CD.noteBranch({ reg, id, note: { played: 'h6', playedUci: 'h7h6', wb: 52, wa: 38, pv: ['f1b5', 'c8d7'] } });
  assert.equal(b.kind, 'cost'); assert.deepEqual(b.pvSan, ['Bb5', 'Bd7']); assert.ok(b.after);
});

test('part B: the tk-dxe4 quiz offers ...Bf5 instead of ...Qd5', () => {
  const P = PIECES.find(p => p.id === 'tk-dxe4'), q = P.quiz;
  assert.equal(q.options.length, 3); assert.ok(!q.options.some(o => o.san === 'Qd5'));
  const o = q.options.find(x => x.san === 'Bf5');
  assert.equal(o.t, '...Bf5, your move in the main line');
  assert.equal(o.why, 'Natural, because ...Bf5 is your move after 3.Nc3 dxe4 4.Nxe4. But after Ng3 Bg6 h4 h6, as in your main line, his knight is already on f3 and jumps to e5, hitting g6 and f7. Hit the knight with ...Nf6.');
  assert.equal(q.options[q.answer].san, 'Nf6');
});

test('every sentence of the note has Hebrew (one template per colour; the piece name is a placeholder)', async () => {
  globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
  const { mask } = await import('../js/i18n.js'), { HE } = await import('../js/i18n-he.js');
  const texts = ['In your game against', 'on', 'you played Bf5 here.', 'you played Bf5 here, in 3 games.', 'Bf5 dropped your chances from 75% to 52%.', 'His best answer: Qh5 g6.',
    'Bf5 is not your line here. Your line is Nf6:', 'Bf5 is not your line here. Your line is Nf6.', 'Bf5 is your move in', 'Here', 'Line',
    ...['his', 'your'].flatMap(w => ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'].map(p => `${w} ${p} is on f3, not g1`))];
  const missing = texts.filter(t => !HE[mask(t).t]);
  assert.deepEqual(missing, []);
});
