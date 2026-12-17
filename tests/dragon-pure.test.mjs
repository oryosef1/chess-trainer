// The Dragon stays truly Accelerated (2026-12-17): the lines that played ...d6 after 7.Bc4 O-O 8.Bb3, 7.Be2 O-O 8.O-O and
// 7.Nb3 O-O 8.Qd2 were replaced by ...a5 / ...d5 lines under new ids. Saved progress that still has the old ids must load cleanly:
// the old pieces' learned markers and cards are kept as orphans (never counted, never asked), the new pieces come in as new.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CD from '../js/cards.js';
const { DRPIECES, DRORDER } = await import('../js/dragon.js');

const NC3 = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6';
// the removed pieces as they were before the change
const OLD = [
  { id: 'ad-bc4', requires: ['ad-nc3'], moves: NC3 + ' Bc4 O-O Bb3 d6', from: 12 },
  { id: 'ad-bc4-f3', requires: ['ad-bc4'], moves: NC3 + ' Bc4 O-O Bb3 d6 f3 Bd7 Qd2 Rc8 O-O-O Nxd4 Bxd4 b5', from: 16 },
  { id: 'ad-bc4-h4', requires: ['ad-bc4-f3'], moves: NC3 + ' Bc4 O-O Bb3 d6 f3 Bd7 h4 h5 Qd2 Rc8 O-O-O Ne5 Bh6 Qa5 Kb1 Nc4', from: 19 },
  { id: 'ad-bc4-h3', requires: ['ad-bc4'], moves: NC3 + ' Bc4 O-O Bb3 d6 h3 Na5 O-O a6 f4 Qc7', from: 17 },
  { id: 'ad-be2', requires: ['ad-nc3'], moves: NC3 + ' Be2 O-O O-O d6 Qd2 Bd7', from: 12 },
  { id: 'ad-be2-d4', requires: ['ad-be2'], moves: NC3 + ' Be2 O-O O-O d6 Qd2 Bd7 Rfd1 Nxd4 Bxd4 Bc6 Bf3 Nd7 Bxg7 Kxg7', from: 19 },
  { id: 'ad-nb3', requires: ['ad-nc3'], moves: NC3 + ' Nb3 O-O Qd2 d6 f3 Be6', from: 12 },
  { id: 'ad-nb3-oo', requires: ['ad-nb3'], moves: NC3 + ' Nb3 O-O Qd2 d6 f3 Be6 O-O-O Qc7 g4 Rfc8 Kb1 Ne5', from: 19 },
];
const NEW = ['ad-bb3', 'ad-bb3-f3', 'ad-bb3-bxd5', 'ad-bb3-a4', 'ad-bb3-oo', 'ad-bb3-oo-nxc6', 'ad-bb3-qd2', 'ad-be2-d5', 'ad-be2-nxc6', 'ad-nb3-a5', 'ad-nb3-exd5', 'ad-nb3-f3'];
const OLDREQ = { 'ad-bc4-qd2': ['ad-bc4'], 'ad-be2-qd2': ['ad-be2'] };
const NOW = new Date(2026, 11, 17, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW);
const tree = P => ({ key: 'dragon', P, side: 'b' });
const byId = new Map(DRPIECES.map(P => [P.id, P]));

test('the tree has no ...d6 lines left after 8.Bb3, 7.Be2 O-O 8.O-O and 7.Nb3 O-O 8.Qd2, and no old id anywhere', () => {
  for (const o of OLD) { assert.ok(!byId.has(o.id), `${o.id} is still a piece`); assert.ok(!DRORDER.includes(o.id), `${o.id} is still in DRORDER`); }
  for (const id of NEW) assert.ok(byId.has(id), `${id} is missing`);
  assert.deepEqual([...DRORDER].sort(), DRPIECES.map(P => P.id).sort(), 'DRORDER lists every piece once');
  for (const P of DRPIECES) for (const r of P.requires) assert.ok(byId.has(r), `${P.id} requires ${r}, which is gone`);
  for (const P of DRPIECES) for (const bad of [' Bb3 d6', ' Be2 O-O O-O d6', ' Nb3 O-O Qd2 d6']) assert.ok(!(P.moves + ' ').includes(bad + ' '), `${P.id} still plays${bad}`);
});

test('saved Dragon progress with the old ids loads without errors and without orphan due cards', () => {
  // the save as it was: the old tree learned up to every removed piece, every card overdue
  const oldP = [...DRPIECES.filter(P => !NEW.includes(P.id)).map(P => (OLDREQ[P.id] ? { ...P, requires: OLDREQ[P.id] } : P)), ...OLD];
  const oldReg = CD.buildRegistry(tree(oldP));
  const learnedIds = ['ad-start', 'ad-nf3', 'ad-trunk', 'ad-nc3', 'ad-f3', 'ad-bc4-qd2', 'ad-be2-qd2', ...OLD.map(o => o.id)];
  const deck = Object.fromEntries(learnedIds.map(id => ['k-' + id, { id: 'k-' + id, kind: 'caro2', piece: id, due: TODAY, step: -1, reps: 0, lapses: 0, learnedAt: NOW - 20 * 864e5 }]));
  const cards = {};
  for (const id of learnedIds) CD.learnPiece({ reg: oldReg, cards, P: oldP.find(P => P.id === id), today: TODAY, now: NOW - 20 * 864e5 });
  for (const c of Object.values(cards)) { c.due = CD.addDays(TODAY, -2); delete c.at; c.reps = 2; c.last = NOW - 10 * 864e5; }
  const saved = JSON.stringify(cards);

  // load it with today's tree
  const reg = CD.buildRegistry(tree(DRPIECES));
  const r = CD.ensureCards({ trees: [{ ...tree(DRPIECES), reg }], deck, cards: { dragon: cards }, cardsV: 1, today: TODAY, now: NOW });
  assert.equal(r.created, 0, 'no card is made for a line he has not learned');
  assert.equal(JSON.stringify(cards), saved, 'nothing saved is changed or dropped');

  const orphans = Object.keys(cards).filter(id => !reg.cards.has(id)), kept = Object.keys(cards).filter(id => reg.cards.has(id));
  // 8...d6 after 8.Bb3 is one of the orphans; 7...O-O after 7.Bc4 is shared with the new line and keeps its schedule
  const at = (moves, san) => { const P = { id: 'x', moves, from: 0 }; return CD.posKey(CD.walkPiece(P).fen[moves.split(' ').length]) + ' ' + san; };
  const d6 = [...oldReg.cards.values()].find(c => c.pos + ' ' + c.san === at(NC3 + ' Bc4 O-O Bb3', 'd6'));
  assert.ok(d6 && orphans.includes(d6.id), 'the old 8...d6 card is an orphan');
  const oo = CD.cardIdAt(reg, at(NC3 + ' Bc4', 'O-O').split(' ').slice(0, 3).join(' '), 'O-O');
  assert.ok(oo && kept.includes(oo), 'the shared 7...O-O card is kept');
  assert.ok(orphans.length >= 20, 'the removed lines leave their cards as orphans: ' + orphans.length);

  // what is due: only cards of today's tree; the orphans are never counted or asked
  const due = CD.dueIds(reg, cards, { today: TODAY, now: NOW });
  assert.deepEqual([...due].sort(), [...kept].sort());
  for (const id of orphans) assert.ok(!due.includes(id));
  const learned = new Set(Object.values(deck).map(x => x.piece));
  const runs = CD.buildRuns({ regs: [reg], cards: { dragon: cards }, learned, today: TODAY, now: NOW });
  const asked = runs.runs.flatMap(x => x.asks.map(a => a.id));
  assert.deepEqual([...asked].sort(), [...due].sort());
  for (const x of runs.runs) assert.ok(byId.get(x.P.id) === x.P, `a run uses ${x.P.id}, which is not a piece`);

  // the app's unlock rule finds every required piece; the new lines are unlocked and not learned, so they come in as new
  const item = P => P && deck['k-' + P.id];
  for (const id of ['ad-bb3', 'ad-be2-d5', 'ad-nb3-a5']) {
    const P = byId.get(id);
    assert.ok(P.requires.every(q => item(byId.get(q))), `${id} is unlocked`);
    assert.ok(!item(P), `${id} is not learned yet`);
  }
  // learning a new line makes cards only for its new moves: 8...a5, not the 7...O-O he already knows
  const made = CD.learnPiece({ reg, cards, P: byId.get('ad-bb3'), today: TODAY, now: NOW });
  assert.equal(made.length, 1); assert.equal(reg.cards.get(made[0]).san, 'a5');
});
