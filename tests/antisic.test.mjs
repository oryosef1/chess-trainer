// The Anti-Sicilian section of the Accelerated Dragon: 2.f4 (Grand Prix), 2.c3 (Alapin), 2.Nc3 (Closed Sicilian), 2.d3 (King's Indian Attack),
// five groups of their own, a plan in each root piece, and his two game notes (game 190330060698 and game 189779252308).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
const { DRPIECES, DRORDER, BINI_DRPIECES } = await import('../js/dragon.js');
const byId = new Map(DRPIECES.map(P => [P.id, P]));
const GROUPS = {
  'Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6': ['ad-f4', 'ad-f4-c3', 'ad-f4-h4', 'ad-f4-bb5', 'ad-f4-d4'],
  'Alapin: 2.c3 d5': ['ad-alapin', 'ad-alapin-2', 'ad-alapin-e5', 'ad-alapin-nf3', 'ad-alapin-dxc5'],
  'Closed Sicilian: 2.Nc3 Nc6 3.g3 or 3.f4': ['ad-closed', 'ad-gp', 'ad-closed-oo', 'ad-closed-nge2'],
  "King's Indian Attack: 2.d3": ['ad-d3', 'ad-d3-f4'],
  'Other second moves: 2.Bc4, 2.b3, 2.b4': ['ad-2bc4', 'ad-2b3', 'ad-2b4'],
};
const play = (moves) => { const c = new Chess(); for (const m of moves.split(' ')) assert.ok(c.move(m), `${m} in ${moves}`); return c; };

test('Anti-Sicilians: five groups with the lines that belong to them, all in the learning order, 2.f4 d5 gone', () => {
  for (const [g, ids] of Object.entries(GROUPS)) {
    assert.deepEqual(DRPIECES.filter(P => P.group === g).map(P => P.id).sort(), [...ids].sort(), g);
    for (const id of ids) assert.ok(DRORDER.includes(id), `${id} is in DRORDER`);
  }
  assert.ok(!byId.has('ad-2f4') && !DRORDER.includes('ad-2f4'), 'one move per position: 2...Nc6 replaces 2...d5 against 2.f4');
  assert.deepEqual([...DRORDER].sort(), DRPIECES.map(P => P.id).sort());
  assert.equal(DRPIECES.length, 65);
  for (const g of Object.keys(GROUPS)) assert.ok(DRPIECES.findIndex(P => P.group === g) >= 0);
  for (const [g, ids] of Object.entries(GROUPS)) for (const id of ids) assert.ok(BINI_DRPIECES.some(P => P.id === id), `Bini shares ${id} (${g})`);
});
test('each second move has its own setup: ...Nc6 against 2.f4, ...d5 against 2.c3, ...Nc6 against 2.Nc3 and 2.d3', () => {
  const at = (id) => byId.get(id).moves.split(' ');
  assert.deepEqual(at('ad-f4').slice(0, 6), ['e4', 'c5', 'f4', 'Nc6', 'Nf3', 'g6']);
  assert.deepEqual(at('ad-alapin').slice(0, 4), ['e4', 'c5', 'c3', 'd5']);
  assert.deepEqual(at('ad-closed').slice(0, 4), ['e4', 'c5', 'Nc3', 'Nc6']);
  assert.deepEqual(at('ad-d3').slice(0, 4), ['e4', 'c5', 'd3', 'Nc6']);
  for (const id of ['ad-f4-c3', 'ad-f4-bb5', 'ad-f4-d4']) assert.equal(byId.get(id).requires[0], 'ad-f4');
  assert.ok(byId.get('ad-f4-h4').moves.startsWith('e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 h4 d5 '), 'the h-pawn rush is met with ...d5');
});
test('every Grand Prix root piece and group carries a plan in plain words (one paragraph), and the f4 root names the break', () => {
  for (const id of ['ad-f4', 'ad-alapin', 'ad-closed', 'ad-d3']) { const p = byId.get(id).plan; assert.ok(p.text.length > 200 && !p.text.includes('\n'), id); }
  assert.ok(byId.get('ad-f4').plan.text.includes('...d5') && byId.get('ad-f4').plan.text.includes('h4-h5'));
  assert.ok(byId.get('ad-alapin').plan.text.includes('2...d5, not 2...g6'));
});
test('game note, game 190330060698: his move 14 castling blunder, 5...d5! and 14...Na5!, all legal, from his own game', () => {
  const P = byId.get('ad-f4-h4'), T = P.trap;
  assert.equal(T.start.split(' ').slice(-1)[0], 'Ng5');
  assert.equal(T.start.split(' ').length, 27, '14.Ng5 is ply 27');
  assert.ok(T.start.startsWith('e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 h4 d6 h5 Nf6 hxg6 fxg6 Bc4 Nxe4 d3 Ng3 Rh2 Bg4 Kf2 Nf5 Qb3 d5 Bxd5 Qd7 Ng5'), 'his game');
  assert.deepEqual(T.moves.split(' ').slice(0, 2), ['O-O-O', 'Be6']);
  for (const w of ['190330060698', '5...d6', '5...d5!', '14...O-O-O??', '15.Be6!', '14...Na5!']) assert.ok(T.text.includes(w), w);
  play(`${T.start} ${T.moves}`);
  const g = play(T.start); assert.ok(g.move('Na5'), '14...Na5 is legal');
  const h = play('e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 h4'); assert.ok(h.move('d5'), '5...d5 is legal');
});
test('game note, game 189779252308: 2.c3 g6 3.d4 c4? 4.Bxc4, and the quiz of 2...d5 has ...g6 as a wrong option', () => {
  const P = byId.get('ad-alapin'), T = P.trap;
  assert.equal(T.start, 'e4 c5 c3 g6 d4');
  assert.deepEqual(T.moves.split(' ').slice(0, 2), ['c4', 'Bxc4']);
  for (const w of ['189779252308', '3...c4?', '4.Bxc4', '2...d5']) assert.ok(T.text.includes(w), w);
  play(`${T.start} ${T.moves}`);
  assert.ok(P.quiz.options.some(o => o.san === 'g6') && P.quiz.options[P.quiz.answer].san === 'd5');
  // the old 8...Nxd4? trap moved with its line
  assert.ok(byId.get('ad-alapin-2').trap.start.endsWith('Nc6 Be3'));
});
