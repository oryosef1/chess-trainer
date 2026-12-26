// Line ends (docs/notes/2026-12-18-line-ends.md): pieces that stopped right before the opponent's forcing reply were extended
// through that reply to a quiet position (tools/check_line_ends.py). An extended piece keeps its id, so saved progress must stay:
// the cards of the old moves keep their schedule, and only the new moves get new cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CD from '../js/cards.js';
const { DRPIECES, BINI_DRPIECES } = await import('../js/dragon.js');
const { WPIECES, WORDER } = await import('../js/white.js');
const { GPIECES } = await import('../js/grunfeld.js');
const { BINI_PIECES, binifyRep } = await import('../js/rep_bini.js');

const TREES = {
  dragon: { key: 'dragon', P: DRPIECES, side: 'b' },
  'bini-dragon': { key: 'dragon', P: BINI_DRPIECES, side: 'b' },
  white: { key: 'white', P: WPIECES, side: 'w' },
  gr: { key: 'gr', P: GPIECES, side: 'b' },
  'bini-d': { key: 'd', P: BINI_PIECES.D_PIECES, side: 'b' },
  'bini-white': { key: 'white', P: binifyRep({ WPIECES, WORDER }).white.P, side: 'w' },
};
// the extended pieces: their line before (old) and the moves the extension must show (shows)
export const EXTENDED = [
  { trees: ['dragon', 'bini-dragon'], id: 'ad-f3-bc4', old: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Bc4 Qb6 Bb3 Nxe4 Nd5 Qa5+ c3 Nc5',
    shows: 'Nxc6 dxc6 Nxe7+ Kh8 Nxc8 Raxc8' },
  { trees: ['white', 'bini-white'], id: 'w-fr-cxd4', old: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 cxd4 cxd4 Nge7 Nc3 Nf5 h4 Qb6 Na4 Bb4+ Bd2',
    shows: 'Bxd2+ Qxd2' },
  { trees: ['white', 'bini-white'], id: 'w-ml-ng4-nf6', old: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng4 Bf4 d6 exd6 Bxd6 Re1+ Kf8 Bxd6+ Qxd6 h3 Nf6 Nbd2 Bf5 Bb5 Rd8 Nb3 Bd7 Bxc6',
    shows: 'Bxc6 Nfxd4' },
  { trees: ['gr', 'bini-d'], id: 'd-gr-ex-13bg5', old: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1 O-O Be2 cxd4 cxd4 Qa5+ Bd2 Qxa2 O-O Bg4 Bg5 h6 Be3 Nc6 d5 Ne5 Rxb7 a5',
    shows: 'Rxe7 a4' },
];
// The owner's Grünfeld is the second profile's d tree under ids with a 'g' in front (js/grunfeld.js)
const idIn = (tree, id) => (tree === 'gr' ? 'g' + id : id);
// The 2...g6 Dragon reaches the owner's lines through its own move order (2...g6 3.d4 cxd4 4.Nxd4 Bg7 5.Nc3 Nc6): the same position, other moves
const viaBini = (tree, moves) => (tree === 'bini-dragon' ? moves.replace('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7', 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nc3 Nc6') : moves);
const NOW = new Date(2026, 11, 18, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW);

for (const x of EXTENDED) for (const t of x.trees) {
  const T = TREES[t], P = T.P.find(p => p.id === idIn(t, x.id)), old = viaBini(t, x.old);
  test(`${t}/${x.id}: the line goes on through his forcing reply (${x.shows})`, () => {
    assert.ok(P, `${x.id} is in ${t}`);
    assert.ok(P.moves.startsWith(old + ' '), `${x.id} still starts with its old line`);
    assert.ok((P.moves + ' ').includes(' ' + x.shows + ' '), `${x.id} shows ${x.shows}`);
    const n = P.moves.split(' ').length, mine = P.moves.split(' ').filter((m, i) => i >= P.from && CD.isMine(T.side, i));
    for (const m of mine) assert.ok(P.why[m], `${x.id}: a why for ${m}`);
    assert.ok(n - old.split(' ').length <= 12, `${x.id}: the extension stays short (${n - old.split(' ').length} plies)`);
  });
}

for (const t of Object.keys(TREES)) {
  const ext = EXTENDED.filter(x => x.trees.includes(t));
  if (!ext.length) continue;
  test(`${t}: saved progress on the extended pieces keeps its schedule, and only the new moves get cards`, () => {
    const T = TREES[t];
    const oldP = T.P.map(P => { const x = ext.find(e => idIn(t, e.id) === P.id); return x ? { ...P, moves: viaBini(t, x.old) } : P; });
    const oldReg = CD.buildRegistry({ ...T, P: oldP }), reg = CD.buildRegistry(T);
    // the save as it was: every piece learned 20 days ago, each card at its own place in the schedule
    const deck = Object.fromEntries(oldP.map(P => ['k-' + P.id, { id: 'k-' + P.id, piece: P.id, learnedAt: NOW - 20 * 864e5 }]));
    const cards = {};
    for (const P of oldP) CD.learnPiece({ reg: oldReg, cards, P, today: TODAY, now: NOW - 20 * 864e5 });
    let i = 0;
    for (const c of Object.values(cards)) { c.due = CD.addDays(TODAY, (i % 9) - 3); delete c.at; c.reps = 1 + (i % 4); c.S = 2 + (i % 13); c.last = NOW - (i % 7) * 864e5; i++; }
    const saved = JSON.parse(JSON.stringify(cards));

    const r = CD.ensureCards({ trees: [{ ...T, reg }], deck, cards: { [T.key]: cards }, cardsV: 1, today: TODAY, now: NOW });
    for (const [id, c] of Object.entries(saved)) assert.deepEqual(cards[id], c, `card ${id} keeps its schedule`);
    const made = Object.keys(cards).filter(id => !saved[id]);
    assert.equal(r.created, made.length);
    // the new cards are exactly the new moves of the extended pieces
    const want = new Set();
    for (const x of ext) {
      const P = T.P.find(p => p.id === idIn(t, x.id)), oldN = viaBini(t, x.old).split(' ').length;
      for (const id of CD.pieceCardIds(reg, P)) { const ply = reg.cards.get(id).pieces.find(p => p.P === P).ply; if (ply >= oldN && !saved[id]) want.add(id); }
    }
    assert.ok(want.size > 0, 'the extension adds moves to learn');
    assert.deepEqual(made.sort(), [...want].sort());
    for (const id of made) assert.equal(cards[id].due, CD.addDays(TODAY, 1), `new card ${id} comes up tomorrow`);
    // every old card is still in today's tree, so nothing becomes an orphan
    for (const id of Object.keys(saved)) assert.ok(reg.cards.has(id), `card ${id} is still on a line`);
  });
}

test('sw.js SHELL has the Hebrew of the extensions', async () => {
  const { readFileSync } = await import('node:fs');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL'))).includes("'./js/i18n-he-ends.js'"));
});

test('the Hebrew of the extensions keeps every move, square and piece, and no Hebrew ending sticks to one', async () => {
  const { HE_ENDS } = await import('../js/i18n-he-ends.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  assert.ok(Object.keys(HE_ENDS).length >= 20);
  for (const [k, v] of Object.entries(HE_ENDS)) {
    assert.ok(keepsPlaceholders(k, v), `placeholders: ${k}`);
    assert.match(v, /[֐-׿]/, k);
    assert.doesNotMatch(v, /⟧[א-ת]/, `a Hebrew ending on a placeholder: ${v}`);
  }
});

// The why of 11.Qxd2 in w-fr-cxd4 says what 11.Kxd2? costs. Checked on the board (lines from Stockfish, depth 22): after 11...Qb4+
// every reply loses material. 12.Kc1 is best, and there the knight on a4 is still guarded by the queen on d1 (12...Qxa4?? 13.Qxa4),
// so Black takes the d4 pawn instead; 12.Nc3 drops the rook on a1 and 12.Kc2 the knight.
test('w-fr-cxd4: 11.Kxd2? Qb4+ loses material whatever White does, as its why says', async () => {
  const { Chess } = await import('../lib/chess.js');
  const P = WPIECES.find(p => p.id === 'w-fr-cxd4');
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const mat = c => c.board().flat().filter(Boolean).reduce((a, x) => a + (x.color === 'w' ? 1 : -1) * VAL[x.type], 0);
  const c = new Chess(); for (const m of P.moves.split(' ').slice(0, -1)) c.move(m);
  c.move('Kxd2'); c.move('Qb4+');
  assert.equal(c.fen().split(' ').slice(0, 4).join(' '), 'r1b1k2r/pp3ppp/2n1p3/3pPn2/Nq1P3P/5N2/PP1K1PP1/R2Q1B1R w kq -');
  assert.ok(c.inCheck());
  const lines = { Kc1: 'Kc1 Nfxd4 Nxd4 Nxd4 Nc3', Nc3: 'Nc3 Qxb2+ Qc2 Qxa1', Kc2: 'Kc2 Qxa4+ b3 Qb4', Kd3: 'Kd3 Ncxd4 Nc3 Bd7 Nxd4 Qxd4+', Ke2: 'Ke2 Bd7 g4 Ncxd4+ Nxd4 Nxd4+' };
  assert.deepEqual(c.moves().sort(), Object.keys(lines).sort(), 'these are all of White\'s replies');
  const start = mat(c);
  for (const [reply, line] of Object.entries(lines)) {
    const x = new Chess(c.fen()); for (const m of line.split(' ')) assert.ok(x.move(m), `${line}: ${m}`);
    assert.ok(mat(x) <= start - 1, `${reply}: White loses material (${mat(x) - start})`);
  }
  const k = new Chess(c.fen()); k.move('Kc1'); k.move('Qxa4');
  assert.ok(k.move('Qxa4'), 'after 12.Kc1 the a4 knight is guarded: 12...Qxa4?? 13.Qxa4');
  assert.match(P.why.Qxd2, /12\.Kc1 Nfxd4/); assert.match(P.why.Qxd2, /12\.Nc3 Qxb2\+/);
});
