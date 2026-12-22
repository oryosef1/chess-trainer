// The structure of one of his games (docs/specs/2026-12-22-structures.md, "His games"; js/gamestruct.js): the definitions agree with the
// course's checked positions (tools/check_struct.py holds them to the same ones), what counts as a structure that stood, the plan for his
// side, what the board alone proves, the words of the review's end and their Hebrew, and the list of his games with one structure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as ST from '../js/struct.js';
import * as G from '../js/gamestruct.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_STRUCT } = await import('../js/i18n-he-struct.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const DATA = Object.fromEntries(ST.STRUCTS.map(s => [s.id, read('../' + s.file)]));

// which definition of shapes() is the structure's (Dragon and Najdorf share the Open Sicilian's)
const KEY = { sicilian: 'sicilian', sicblack: 'sicilian', iqp: 'iqp', caro: 'caro', chain: 'chain', carlsbad: 'carlsbad' };
let N = 0;
const game = (san, color = 'w', extra = {}) => {
  const c = new Chess(), moves = [], uci = [];
  for (const m of san.split(/\s+/).filter(x => !/^\d+\.$/.test(x))) { const mv = c.move(m); moves.push(mv.san); uci.push(mv.from + mv.to + (mv.promotion || '')); }
  return { id: `t${N++}`, color, san: moves, uci, end: 0, ...extra };
};

test('the definitions agree with every position the course holds to them (the checker does the same in Python)', () => {
  for (const s of ST.STRUCTS) {
    const D = DATA[s.id], fens = [...D.day1.steps, ...D.day4, D.day5, D.day6, ...D.check].map(x => x.fen);
    assert.ok(fens.length >= 20, s.id);
    for (const fen of fens) assert.ok(G.shapes(fen)[KEY[s.id]], `${s.id} ${fen}`);
    // the master games of days 2 and 3: at least half of each game's explained positions stand in the structure
    for (const m of [...D.games.d2, ...D.games.d3]) {
      const c = new Chess(), hits = [];
      m.san.forEach((san, i) => { if (m.moments.some(x => x.ply === i)) hits.push(!!G.shapes(c.fen())[KEY[s.id]]); c.move(san); });
      assert.equal(hits.length, m.moments.length);
      assert.ok(hits.filter(Boolean).length * 2 >= hits.length, `${s.id} ${m.w}-${m.b}: ${hits.filter(Boolean).length} of ${hits.length}`);
    }
  }
});

test('a position of one structure is not taken for another kind, and the start of a game is none', () => {
  const s = G.shapes(new Chess().fen());
  assert.deepEqual(s, { sicilian: false, iqp: null, caro: false, chain: false, carlsbad: false });
  for (const x of DATA.iqp.day4) assert.equal(G.shapes(x.fen).carlsbad, false);
  for (const x of DATA.carlsbad.day4) assert.equal(G.shapes(x.fen).iqp, null);
});

test('the quick board replay gives the same positions as chess.js, on the built-in games (castling, en passant, promotion included)', () => {
  const d = read('../data/games-seed.json'), games = (Array.isArray(d) ? d : d.games).filter(g => g.uci);
  assert.ok(games.length > 100);
  for (const g of games) {
    const c = new Chess(g.startFen || undefined), boards = G.boardsOf(g);
    assert.equal(boards.length, g.san.length + 1);
    g.san.forEach((san, i) => { c.move(san); assert.deepEqual(boards[i + 1], G.boardOf(c.fen()), `${g.id} after ${i + 1}`); });
  }
});

// the Caro-Kann: the structure from 10...e6 (position 20) on
const CARO = '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5 5. Ng3 Bg6 6. h4 h6 7. Nf3 Nd7 8. h5 Bh7 9. Bd3 Bxd3 10. Qxd3 e6';

test('a structure counts when it stood for 8 half-moves in a row, not 7', () => {
  const more = ['Bf4', 'Qa5+', 'Bd2', 'Qc7', 'O-O-O', 'Ngf6', 'Kb1', 'O-O-O'];
  const at = n => G.structureOf(game(`${CARO} ${more.slice(0, n).join(' ')}`));
  assert.equal(G.MIN, 8);
  assert.equal(at(6), null); // positions 20 … 26: seven
  assert.deepEqual(at(7), { id: 'caro', from: 20, to: 27, owner: null });
});

// shapes by position, by hand: the rule for one half-move out, the endgame and the longer stay
const board = fen => G.boardOf(fen);
const IQP = '2rq1rk1/pp2bppp/2n2n2/8/3P4/2N2N2/PP2QPPP/R1B2RK1 w - - 0 1';
const NONE = '2rq1rk1/pp2bppp/2n2n2/3p4/3P4/2N2N2/PP2QPPP/R1B2RK1 w - - 0 1';
const ENDING = '6k1/pp3ppp/8/8/3P4/8/PP3PPP/6K1 w - - 0 1';
const run = (spec, color = 'w') => G.structureOf({ color }, color, {}, spec.split('').map(c => board(c === 'i' ? IQP : c === 'e' ? ENDING : NONE)));

test('one half-move out (an exchange being answered) does not break the stay, two do; the endgame is not counted', () => {
  assert.ok(G.shapes(IQP).iqp === 'w' && G.shapes(NONE).iqp === null);
  assert.deepEqual(run('iiii.iii'), { id: 'iqp', from: 0, to: 7, owner: 'w' });
  assert.equal(run('iiii..iiii'), null);
  assert.equal(run('.iiiiiii.'), null); // seven
  assert.deepEqual(run('iiiiiiii..ii'), { id: 'iqp', from: 0, to: 7, owner: 'w' });
  assert.equal(run('iiiiieeeeeeeeee'), null); // it stands, but in the ending
  assert.equal(run('eeeeeeeeeeee'), null);
});

test('the Sicilian goes by his colour, and only for a player who has one', () => {
  const najdorf = '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7';
  assert.equal(G.structureOf(game(najdorf, 'w')).id, 'sicilian');
  assert.equal(G.structureOf(game(najdorf, 'b')).id, 'sicblack');
  assert.equal(G.structureOf(game(najdorf, 'w'), 'w', { sicilian: false }), null);
  assert.equal(G.reviewStructure(game(najdorf, 'b'), 'b', { sicilian: false }), null);
});

test('the plan is for his side; the break or the outpost is named only when the board shows it', () => {
  // the Caro-Kann, White: a knight to e5 that stays
  const white = G.reviewStructure(game(`${CARO} 11. Bf4 Qa5+ 12. Bd2 Qc7 13. O-O-O Ngf6 14. Ne4 O-O-O 15. g3 Nxe4 16. Qxe4 Nf6 17. Qe2 Be7 18. Ne5 Rhe8 19. f4 Kb8 20. Kb1 Ka8 21. a3 a6`, 'w'));
  assert.equal(white.id, 'caro'); assert.equal(white.owner, null);
  assert.equal(white.plan, 'Get a knight to e5 and keep it there.');
  assert.equal(white.did, 'Your knight reached e5 and stayed.');
  // Black, who played ...c5
  const black = G.reviewStructure(game(`${CARO} 11. Bf4 Qa5+ 12. Bd2 Qc7 13. O-O-O Ngf6 14. Ne4 c5 15. d5 Nxe4`, 'b'));
  assert.equal(black.plan, 'c5 is the move that usually frees you.');
  assert.equal(black.did, 'You played the c5 break.');
  // the same game seen by White: the knight never reached e5, so nothing is said about it
  assert.equal(G.reviewStructure(game(`${CARO} 11. Bf4 Qa5+ 12. Bd2 Qc7 13. O-O-O Ngf6 14. Ne4 c5 15. d5 Nxe4`, 'w')).did, '');
  // the pawn chain, Black: ...c5 was played
  const chain = G.reviewStructure(game('1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. a3 Bd7 7. b4 cxd4 8. cxd4 Rc8', 'b'));
  assert.equal(chain.id, 'chain'); assert.equal(chain.plan, 'Attack d4, the pawn at the back of the chain.'); assert.equal(chain.did, 'You played the c5 break.');
});

// the Tarrasch: Black has the isolated pawn from 9. dxc5 (position 17)
const TARRASCH = '1. d4 d5 2. c4 e6 3. Nc3 c5 4. cxd5 exd5 5. Nf3 Nc6 6. g3 Nf6 7. Bg2 Be7 8. O-O O-O 9. dxc5 Bxc5 10. Bg5';

test('the isolated pawn says who had it, and the plan and the fact follow', () => {
  const mine = G.reviewStructure(game(`${TARRASCH} Be6 11. Rc1 Be7 12. a3 h6 13. Bf4 Rc8 14. h3 a6 15. Re1 d4 16. Na4 Nd5`, 'b'));
  assert.equal(mine.id, 'iqp'); assert.equal(mine.owner, 'me');
  assert.equal(mine.plan, 'Do not swap pieces without a reason.');
  assert.equal(mine.did, 'You pushed the pawn to d4.');
  // the same game from White's side: the pawn is his, and nothing shows that White held the square in front of it
  const other = G.reviewStructure(game(`${TARRASCH} Be6 11. Rc1 Be7 12. a3 h6 13. Bf4 Rc8 14. h3 a6 15. Re1 d4 16. Na4 Nd5`, 'w'));
  assert.equal(other.owner, 'him'); assert.equal(other.did, '');
  const his = G.reviewStructure(game(`${TARRASCH} Be6 11. Rc1 Be7 12. Nd4 h6 13. Bf4 Rc8 14. a3 a6 15. h3 Re8`, 'w'));
  assert.equal(his.owner, 'him'); assert.equal(his.plan, 'Put a piece in front of the pawn first.');
  assert.equal(his.did, 'You kept a piece on d4, in front of the pawn.');
});

test('the words: what does not fit the end screen is left out, the fact first', () => {
  const r = { name: 'the isolated pawn', owner: 'me', plan: 'Do not swap pieces without a reason.', did: 'You pushed the pawn to d5.' };
  assert.equal(G.lineOf(r), 'Pawns: the isolated pawn (you had it).');
  assert.equal(G.lineOf({ name: 'the pawn chain', owner: null }), 'Pawns: the pawn chain.');
  assert.deepEqual(G.fitWords(r, 10), { line: G.lineOf(r), plan: r.plan, did: r.did });
  assert.deepEqual(G.fitWords(r, 24), { line: G.lineOf(r), plan: r.plan, did: '' });
  assert.deepEqual(G.fitWords(r, 33), { line: G.lineOf(r), plan: '', did: '' }); // (the link to the structure stays)
});

test('every sentence that can show has Hebrew that keeps its moves and squares', () => {
  const all = [...G.allSentences(), 'Your games with it', 'Your games with it: 12', 'The last 60 days'];
  assert.ok(all.length > 30);
  const missing = all.filter(s => { const { t } = mask(s); return !HE[t] || !hasHebrew(HE[t]); });
  assert.deepEqual(missing, []);
  for (const [k, v] of Object.entries(HE_STRUCT)) { assert.ok(hasHebrew(v), k); assert.ok(keepsPlaceholders(k, v) || k.startsWith('Pawns: the ⟦0⟧ chain'), k); }
});

test('his games with a structure: the last 60 days, newest first, in slices that let the page breathe, each game looked at once', async () => {
  const now = Date.UTC(2026, 11, 22), day = 86400;
  const caro = `${CARO} 11. Bf4 Qa5+ 12. Bd2 Qc7 13. O-O-O Ngf6 14. Kb1 O-O-O`;
  const games = [game(caro, 'w', { end: now / 1000 - 3 * day }), game(caro, 'b', { end: now / 1000 - day }), game(caro, 'w', { end: now / 1000 - 61 * day }),
    game('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6', 'w', { end: now / 1000 - day })];
  assert.equal(G.WINDOW_DAYS, 60);
  let t = 0, pauses = 0;
  const got = await G.gamesWith(games, 'caro', { now, budget: 10, clock: () => (t += 6), pause: async () => { pauses++; } });
  assert.deepEqual(got, [games[1], games[0]]);
  assert.ok(pauses >= 1, 'it gave the page a turn');
  assert.deepEqual(await G.gamesWith(games, 'iqp', { now }), []);
  // a game whose moves cannot be replayed has no structure, and breaks nothing
  assert.equal(G.structureIdOf({ id: 'bad', color: 'w', san: ['Ke9'] }), null);
});
