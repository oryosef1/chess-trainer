// Bini's Dragon (Or, 2026-12-18): Bini plays 1.e4 c5 2.Nf3 g6 (the Hyper-Accelerated order), Or keeps 2...Nc6.
// His tree is Or's through his own order (js/dragon.js binisDragon): Or's tree does not change at all, his starts 2...g6 and has his own
// tries (4.Qxd4, 3.c4, 3.c3, 3.Nc3, 3.Bc4), the 2...Nc6-only lines are gone, and the pieces that start at the trunk position share their cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as CD from '../js/cards.js';
const { DRPIECES, DRORDER, BINI_DR, BINI_DRPIECES, BINI_DRORDER, binisDragon, binisOrder } = await import('../js/dragon.js');

const OR_TRUNK = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', HIS_TRUNK = 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6';
const fen = moves => CD.walkPiece({ id: 'x', moves, from: 0 }).pos.at(-1);
const or = new Map(DRPIECES.map(P => [P.id, P])), his = new Map(BINI_DRPIECES.map(P => [P.id, P]));
const NOW = new Date(2026, 11, 18, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW);
const orReg = CD.buildRegistry({ key: 'dragon', P: DRPIECES, side: 'b' }), hisReg = CD.buildRegistry({ key: 'dragon', P: BINI_DRPIECES, side: 'b' });

test("Or's tree is exactly what it was: the same pieces, the same order, untouched by building Bini's", () => {
  // the fingerprint of DRPIECES and DRORDER at bcd0f39 (before Bini's tree existed): change it only when Or's own tree is meant to change
  const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  const before = JSON.stringify([DRPIECES, DRORDER]);
  const again = binisDragon(DRPIECES); binisOrder(DRORDER, again);
  assert.equal(JSON.stringify([DRPIECES, DRORDER]), before, 'building Bini\'s tree changes nothing of Or\'s');
  assert.equal(sha([DRPIECES, DRORDER]), 'eb6c9d4fb3b2a97bc25e4016019f05100ec8d95f5b108f440c7acfe8415c7332', "Or's Dragon changed");
  assert.equal(or.get('ad-nf3').moves, 'e4 c5 Nf3 Nc6'); assert.equal(or.get('ad-trunk').moves, OR_TRUNK);
  for (const P of BINI_DRPIECES) if (or.get(P.id) && P.moves !== or.get(P.id).moves) assert.notEqual(P, or.get(P.id), `${P.id}: Bini's copy is a new object`);
  assert.deepEqual(JSON.parse(JSON.stringify(binisDragon(DRPIECES))), JSON.parse(JSON.stringify(BINI_DRPIECES)), 'the transform is pure: the same input gives the same tree');
});

test("Bini's tree starts 1.e4 c5 2.Nf3 g6 and teaches 4...Nc6 into the shared trunk", () => {
  assert.equal(BINI_DRPIECES[0].id, 'ad-start'); assert.equal(BINI_DRPIECES[0].moves, 'e4 c5');
  assert.equal(BINI_DRPIECES[1].moves, 'e4 c5 Nf3 g6'); assert.deepEqual(BINI_DRPIECES[1].requires, ['ad-start']);
  const trunk = his.get('adg-trunk');
  assert.equal(trunk.moves, HIS_TRUNK); assert.equal(trunk.quiz.before, 'Nc6'); assert.ok(/Nc6/.test(trunk.why.Nc6 + trunk.quiz.q) && !trunk.why.g6, 'his trunk speaks about 4...Nc6');
  assert.equal(fen(HIS_TRUNK), fen(OR_TRUNK), 'the same position after 8 plies');
  assert.deepEqual(BINI_DRORDER.slice(0, 3), ['ad-start', 'adg-nf3', 'adg-trunk']);
  assert.deepEqual([...BINI_DRORDER].sort(), BINI_DRPIECES.map(P => P.id).sort(), 'his order lists every piece once');
});

test("Bini's tree has his own tries against 2...g6: 4.Qxd4, 3.c4, 3.c3, 3.Nc3 and 3.Bc4", () => {
  const has = pre => BINI_DRPIECES.filter(P => P.moves.startsWith(pre + ' ') && P.id.startsWith('adg-'));
  for (const pre of ['e4 c5 Nf3 g6 d4 cxd4 Qxd4 Nf6', 'e4 c5 Nf3 g6 c4', 'e4 c5 Nf3 g6 c3 Bg7 d4 cxd4 cxd4 d5', 'e4 c5 Nf3 g6 Nc3 Bg7', 'e4 c5 Nf3 g6 Bc4 Bg7']) assert.ok(has(pre).length, `no piece of his starts ${pre}`);
  for (const P of BINI_DR) {
    assert.ok(P.id.startsWith('adg-') && !or.has(P.id), `${P.id}: his own pieces have their own ids`);
    assert.ok(P.moves.startsWith('e4 c5 Nf3 g6'), `${P.id}: his pieces start 2...g6`);
    for (const r of P.requires) assert.ok(his.has(r), `${P.id} requires ${r}, which is not in his tree`);
  }
});

test("no piece of Bini's goes through 2...Nc6: the Rossolimo, 3.c3 d5, 3.Nc3 g6 and 3.Bc4 e6 lines are left out", () => {
  for (const P of BINI_DRPIECES) {
    assert.ok(!P.moves.startsWith('e4 c5 Nf3 Nc6'), `${P.id} plays 2...Nc6`);
    if (P.trap) assert.ok(!P.trap.start.startsWith('e4 c5 Nf3 Nc6'), `${P.id}: its trap starts with 2...Nc6`);
  }
  for (const id of ['ad-nf3', 'ad-trunk', 'ad-ross', 'ad-ross-2', 'ad-ross-oo', 'ad-ross-oo-2', 'ad-ross-e5', 'ad-c3', 'ad-3nc3', 'ad-3bc4']) assert.ok(!his.has(id), `${id} is in Bini's tree`);
  // the anti-Sicilians (2.c3, 2.Nc3, 2.d4, 2.Bc4, 2.f4, 2.b3, 2.b4) are the same for both
  for (const P of DRPIECES) if (!P.moves.startsWith('e4 c5 Nf3') && P.id !== 'ad-start') assert.equal(his.get(P.id), P, `${P.id} is shared as it is`);
});

test("every piece of Or's that starts at the trunk is Bini's too, through his order, with its id, texts and later moves", () => {
  const moved = DRPIECES.filter(P => P.moves.startsWith(OR_TRUNK + ' '));
  assert.ok(moved.length >= 25, 'pieces after the trunk: ' + moved.length);
  for (const P of moved) {
    const Q = his.get(P.id);
    assert.ok(Q, `${P.id} is missing from Bini's tree`);
    assert.equal(Q.moves, HIS_TRUNK + P.moves.slice(OR_TRUNK.length), P.id);
    assert.equal(Q.from, P.from); assert.ok(Q.from >= 8, `${P.id} teaches only after the trunk`);
    assert.deepEqual(Q.requires, P.requires.map(r => (r === 'ad-trunk' ? 'adg-trunk' : r)));
    for (const k of ['name', 'why', 'quiz', 'plan', 'group']) assert.deepEqual(Q[k], P[k], `${P.id}.${k}`);
    if (P.trap) { assert.equal(Q.trap.start, HIS_TRUNK + P.trap.start.slice(OR_TRUNK.length)); assert.equal(fen(Q.trap.start), fen(P.trap.start)); }
  }
});

test('a transposed piece has the same cards in both trees from the trunk on: a card is a position and a move', () => {
  const moved = DRPIECES.filter(P => P.moves.startsWith(OR_TRUNK + ' '));
  const plyOf = (reg, id, P) => reg.cards.get(id).pieces.find(x => x.P.id === P.id).ply;
  const from8 = (reg, P) => CD.pieceCardIds(reg, P).filter(id => plyOf(reg, id, P) >= 8), before8 = (reg, P) => CD.pieceCardIds(reg, P).filter(id => plyOf(reg, id, P) < 8);
  const hisTrunk = CD.pieceCardIds(hisReg, his.get('adg-trunk')), orTrunk = CD.pieceCardIds(orReg, or.get('ad-trunk'));
  let n = 0;
  for (const P of moved) {
    const Q = his.get(P.id), a = from8(orReg, P), b = from8(hisReg, Q);
    assert.ok(a.length > 0, P.id); assert.deepEqual(b, a, `${P.id}: the same card ids from move 5 on`); n += a.length;
    for (const id of a) assert.equal(hisReg.cards.get(id).pos + ' ' + hisReg.cards.get(id).san, orReg.cards.get(id).pos + ' ' + orReg.cards.get(id).san);
    // every taught move is one of the shared cards; the moves before the trunk position are each player's own start
    for (const id of CD.pieceCardIds(hisReg, Q)) if (plyOf(hisReg, id, Q) >= Q.from) assert.ok(a.includes(id), `${P.id}: taught card ${hisReg.cards.get(id).san} is shared`);
    assert.deepEqual(before8(hisReg, Q), hisTrunk, `${P.id}: its first four moves are Bini's trunk`);
    assert.deepEqual(before8(orReg, P), orTrunk, `${P.id}: its first four moves are Or's trunk`);
  }
  assert.ok(n >= 50, 'shared cards: ' + n);
  // the move order's own cards differ: 2...Nc6 and 4...g6 are Or's, 2...g6 and 4...Nc6 are Bini's; 1...c5 is one card for both
  assert.ok(CD.cardIdAt(orReg, fen('e4 c5 Nf3'), 'Nc6') && !CD.cardIdAt(hisReg, fen('e4 c5 Nf3'), 'Nc6'));
  assert.ok(CD.cardIdAt(hisReg, fen('e4 c5 Nf3'), 'g6') && !CD.cardIdAt(orReg, fen('e4 c5 Nf3'), 'g6'));
  assert.ok(CD.cardIdAt(hisReg, fen('e4 c5 Nf3 g6 d4 cxd4 Nxd4'), 'Nc6') && !CD.cardIdAt(hisReg, fen('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4'), 'g6'));
  assert.equal(CD.cardIdAt(orReg, fen('e4'), 'c5'), CD.cardIdAt(hisReg, fen('e4'), 'c5'));
  // a transposition inside his own tree shares too: 3.c4 Bg7 4.d4 cxd4 5.Nxd4 Nc6 reaches the Maroczy of 3.d4 cxd4 4.Nxd4 Nc6 5.c4 Bg7
  assert.equal(fen(his.get('adg-c4').moves), fen(his.get('ad-maroczy').moves.split(' ').slice(0, 10).join(' ')));
  assert.equal(fen(his.get('adg-nc3').moves), fen(his.get('ad-nc3').moves.split(' ').slice(0, 10).join(' ')));
});

test("Bini's saved Dragon progress keeps its schedule: shared moves keep their cards, 2...Nc6 and 4...g6 wait as orphans", () => {
  // what he could have learned since 2026-12-16 in Or's order, every card overdue
  const learned = ['ad-start', 'ad-nf3', 'ad-trunk', 'ad-nc3', 'ad-bb3', 'ad-maroczy', 'ad-alapin'];
  const deck = Object.fromEntries(learned.map(id => ['k-' + id, { id: 'k-' + id, kind: 'caro2', piece: id, due: TODAY, step: -1, reps: 0, lapses: 0, learnedAt: NOW - 2 * 864e5 }]));
  const cards = {};
  for (const id of learned) CD.learnPiece({ reg: orReg, cards, P: or.get(id), today: TODAY, now: NOW - 2 * 864e5 });
  for (const c of Object.values(cards)) { c.due = CD.addDays(TODAY, -1); delete c.at; c.reps = 1; c.last = NOW - 864e5; }
  const saved = JSON.stringify(cards);

  const before = new Set(Object.keys(cards));
  const r = CD.ensureCards({ trees: [{ key: 'dragon', P: BINI_DRPIECES, side: 'b', reg: hisReg }], deck, cards: { dragon: cards }, cardsV: 1, today: TODAY, now: NOW });
  // his learned lines now start 2...g6 3.d4 cxd4 4.Nxd4 Nc6: those three moves come in as new cards for tomorrow, nothing else is made
  const made = Object.keys(cards).filter(id => !before.has(id));
  assert.equal(r.created, 3); assert.deepEqual(made.map(id => hisReg.cards.get(id).san).sort(), ['Nc6', 'cxd4', 'g6']);
  for (const id of made) assert.ok(CD.pieceCardIds(hisReg, his.get('adg-trunk')).includes(id) && cards[id].due === CD.addDays(TODAY, 1), 'a new start card, due tomorrow');
  for (const id of made) delete cards[id];
  assert.equal(JSON.stringify(cards), saved, 'nothing saved is changed or dropped');
  const kept = Object.keys(cards).filter(id => hisReg.cards.has(id)), orphans = Object.keys(cards).filter(id => !hisReg.cards.has(id));
  const taught = P => CD.pieceCardIds(orReg, P).filter(c => orReg.cards.get(c).pieces.find(x => x.P === P).ply >= P.from);
  for (const id of ['ad-nc3', 'ad-bb3', 'ad-maroczy', 'ad-alapin', 'ad-start']) for (const c of taught(or.get(id))) assert.ok(kept.includes(c), `${id}: card ${orReg.cards.get(c).san} keeps its schedule`);
  assert.deepEqual(orphans.map(id => orReg.cards.get(id).san).sort(), ['Nc6', 'cxd4', 'g6'], 'only 2...Nc6, 3...cxd4 (with the knight on c6) and 4...g6 are left behind');
  const due = CD.dueIds(hisReg, cards, { today: TODAY, now: NOW });
  assert.deepEqual([...due].sort(), [...kept].sort(), 'what is due: only his tree\'s cards; the orphans are never asked');
  // his new start pieces come in as new: unlocked by 1...c5, not learned
  const item = P => P && deck['k-' + P.id];
  assert.ok(his.get('adg-nf3').requires.every(q => item(his.get(q))) && !item(his.get('adg-nf3')), 'adg-nf3 is next to learn');
  const learnt = CD.learnPiece({ reg: hisReg, cards, P: his.get('adg-trunk'), today: TODAY, now: NOW });
  assert.deepEqual(learnt.map(id => hisReg.cards.get(id).san).sort(), ['Nc6', 'cxd4', 'g6'], 'learning his trunk makes cards for his own start only, not 1...c5 again');
});
