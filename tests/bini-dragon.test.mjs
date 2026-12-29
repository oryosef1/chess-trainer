// The second profile's Dragon (2026-12-18): it plays 1.e4 c5 2.Nf3 g6 (the Hyper-Accelerated order), the owner profile keeps 2...Nc6.
// Its tree is the owner's through its own order (js/dragon.js binisDragon): the owner's tree does not change at all, it starts 2...g6 3.d4 cxd4 4.Nxd4 Bg7
// (his own games) and has his own tries (4.Qxd4, 3.c3 d5, 3.Nc3, 3.Bc4, 3.c4, 5.Be3, 5.Nb3), the 2...Nc6-only lines are gone, and the pieces that
// go on from 5...Nc6 (the owner's 5...Bg7) share their cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as CD from '../js/cards.js';
const { DRPIECES, DRORDER, BINI_DR, BINI_FIFTH, BINI_DRPIECES, BINI_DRORDER, binisDragon, binisOrder } = await import('../js/dragon.js');
const { leftAt } = await import('../js/opening.js');
const { readFileSync } = await import('node:fs');

const OR_TRUNK = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', HIS_TRUNK = 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7';
const fen = moves => CD.walkPiece({ id: 'x', moves, from: 0 }).pos.at(-1);
const or = new Map(DRPIECES.map(P => [P.id, P])), his = new Map(BINI_DRPIECES.map(P => [P.id, P]));
const NOW = new Date(2026, 11, 18, 12, 0, 0).getTime(), TODAY = CD.localDate(NOW);
const orReg = CD.buildRegistry({ key: 'dragon', P: DRPIECES, side: 'b' }), hisReg = CD.buildRegistry({ key: 'dragon', P: BINI_DRPIECES, side: 'b' });
// The owner's pieces after the trunk that the second profile reaches: the owner's "4...g6 5.X Bg7 ..." is its "4...Bg7 5.X Nc6 ..."
const moved = DRPIECES.filter(P => P.moves.startsWith(OR_TRUNK + ' ') && P.moves.split(' ')[9] === 'Bg7');
const hisMoves = m => { const a = m.split(' '); return [HIS_TRUNK, a[8], 'Nc6', ...a.slice(10)].join(' '); };
const plyOf = (reg, id, P) => reg.cards.get(id).pieces.find(x => x.P.id === P.id).ply;

test("the owner's tree is exactly what it was: the same pieces, the same order, untouched by building the 2...g6 one", () => {
  // the fingerprint of DRPIECES and DRORDER at bcd0f39 (before the 2...g6 tree existed): change it only when the owner's own tree is meant to change.
  // Changed on purpose 2026-12-18 (line ends, docs/notes/2026-12-18-line-ends.md): ad-f3-bc4 goes on through 12.Nxc6 dxc6 13.Nxe7+,
  // and the plans of ad-2bc4, ad-2f4, ad-ross-oo and ad-gp name White's forcing replies.
  // Changed on purpose 2026-12-21: the Anti-Sicilian section (2.f4 Grand Prix, 2.c3 Alapin, 2.Nc3 Closed Sicilian, 2.d3 King's Indian Attack: 11 new pieces, four groups, ad-2f4 replaced by 2.f4 Nc6, the 3...c4? game note on ad-alapin).
  // Changed on purpose 2026-12-20: the Smith-Morra Gambit section (ad-morra*: 5 new pieces, one group, the game note on ad-morra).
  // Changed on purpose 2026-12-20: ad-6nxc6-bg5 (6.Nxc6 bxc6 7.Be3 ... 9.Bg5 h6, the pin trap at 9...d5?).
  // Changed on purpose 2026-12-24: texts only, made true on the board ("pin" where nothing is pinned, "open" for half-open files; the 6...Bg4 Morra option no longer says White has the better game).
  // Changed on purpose 2026-12-24: one question (ad-alapin-e5) reworded, so that every option under it can answer it.
  // Changed on purpose 2026-12-25: texts only, neutral (they speak to any reader, not about one person's games); no piece, move or id changed.
  // Changed on purpose 2026-12-25: sentences made true on the board (plan and question texts), and quiz.fine on ad-3bc4; no piece, move or id changed.
  // Changed on purpose 2026-12-25: three sentences made true on the board (ad-morra-4bc4 and ad-f4-h4 moves, ad-f3-exd5 castling); no piece, move or id changed.
  // Changed on purpose 2026-12-29: one sentence made true on the board (a "g6" reason no longer says White's bishop already stands on g2); no piece, move or id changed.
  // Changed on purpose 2026-12-29: four new short lines for common moves that had no answer (ad-5nxc6-e5, ad-5be3-c3, ad-qxd4, ad-2bc4-nc3); no earlier piece, move or id changed.
  // Changed on purpose 2026-12-29: six more short lines for common moves (ad-3nc3-d4, ad-3bc4-d4, ad-2c4, ad-2bc4-d3, ad-3bc4-d3, ad-3nc3-bc4); no earlier piece, move or id changed.
  // Changed on purpose 2026-12-29: two sentences of those six made true on the board, and the group "Other second moves" now names 2.c4 too; no piece, move or id changed.
  // Changed on purpose 2026-12-29: five more short lines (ad-qd2-d5, ad-c3-e5, ad-3bc4-c3, ad-ross-c3, ad-morra-nf3); no earlier piece, move or id changed.
  const sha = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
  const before = JSON.stringify([DRPIECES, DRORDER]);
  const again = binisDragon(DRPIECES); binisOrder(DRORDER, again);
  assert.equal(JSON.stringify([DRPIECES, DRORDER]), before, 'building the 2...g6 tree changes nothing of the owner\'s');
  assert.equal(sha([DRPIECES, DRORDER]), '53ff8e574eafda89688ec77668f890c7334012dc5168de63273423e18041b68a', "the owner's Dragon changed");
  assert.equal(or.get('ad-nf3').moves, 'e4 c5 Nf3 Nc6'); assert.equal(or.get('ad-trunk').moves, OR_TRUNK);
  for (const P of BINI_DRPIECES) if (or.get(P.id) && P.moves !== or.get(P.id).moves) assert.notEqual(P, or.get(P.id), `${P.id}: the 2...g6 copy is a new object`);
  assert.deepEqual(JSON.parse(JSON.stringify(binisDragon(DRPIECES))), JSON.parse(JSON.stringify(BINI_DRPIECES)), 'the transform is pure: the same input gives the same tree');
});

test("the 2...g6 tree starts 1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Nxd4 Bg7, and 5...Nc6 brings it into the owner's lines", () => {
  assert.equal(BINI_DRPIECES[0].id, 'ad-start'); assert.equal(BINI_DRPIECES[0].moves, 'e4 c5');
  assert.equal(BINI_DRPIECES[1].moves, 'e4 c5 Nf3 g6'); assert.deepEqual(BINI_DRPIECES[1].requires, ['ad-start']);
  const trunk = his.get('adg-trunk');
  assert.equal(trunk.moves, HIS_TRUNK); assert.equal(trunk.quiz.before, 'Bg7'); assert.ok(trunk.why.Bg7 && !trunk.why.g6 && !trunk.why.Nc6, 'his trunk teaches 4...Bg7');
  for (const X of ['Nc3', 'c4', 'Be2']) assert.equal(fen(`${HIS_TRUNK} ${X} Nc6`), fen(`${OR_TRUNK} ${X} Bg7`), `4...Bg7 5.${X} Nc6 is the owner's 4...g6 5.${X} Bg7`);
  assert.deepEqual(BINI_DRORDER.slice(0, 4), ['ad-start', 'adg-nf3', 'adg-trunk', 'adg-qxd4']);
  assert.deepEqual([...BINI_DRORDER].sort(), BINI_DRPIECES.map(P => P.id).sort(), 'his order lists every piece once');
});

test("the 2...g6 tree has its own tries: 4.Qxd4, 3.c3 d5, 3.Nc3, 3.Bc4, 3.c4, and 5.Be3 and 5.Nb3 after 4...Bg7", () => {
  const has = pre => BINI_DRPIECES.filter(P => P.moves.startsWith(pre + ' ') && P.id.startsWith('adg-'));
  for (const pre of ['e4 c5 Nf3 g6 d4 cxd4 Qxd4 Nf6', 'e4 c5 Nf3 g6 c4 Bg7', 'e4 c5 Nf3 g6 c3 d5 exd5 Qxd5', 'e4 c5 Nf3 g6 c3 d5 e5', 'e4 c5 Nf3 g6 Nc3 Bg7', 'e4 c5 Nf3 g6 Bc4 Bg7', HIS_TRUNK + ' Be3 Nc6', HIS_TRUNK + ' Nb3 Nc6'])
    assert.ok(has(pre).length, `no piece of his starts ${pre}`);
  for (const P of BINI_DR) {
    assert.ok(P.id.startsWith('adg-') && !or.has(P.id), `${P.id}: his own pieces have their own ids`);
    assert.ok(P.moves.startsWith('e4 c5 Nf3 g6'), `${P.id}: his pieces start 2...g6`);
    for (const r of P.requires) assert.ok(his.has(r), `${P.id} requires ${r}, which is not in his tree`);
  }
});

test("no piece of the 2...g6 tree goes through 2...Nc6 or 4...g6: the Rossolimo, 3.c3 d5, 3.Nc3 g6, 3.Bc4 e6 and 5.Nxc6 lines are left out", () => {
  for (const P of BINI_DRPIECES) {
    assert.ok(!P.moves.startsWith('e4 c5 Nf3 Nc6') && !P.moves.startsWith('e4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6'), `${P.id} plays 2...Nc6 or 4...Nc6`);
    if (P.trap) assert.ok(!P.trap.start.startsWith('e4 c5 Nf3 Nc6'), `${P.id}: its trap starts with 2...Nc6`);
  }
  for (const id of ['ad-nf3', 'ad-trunk', 'ad-ross', 'ad-ross-2', 'ad-ross-oo', 'ad-ross-oo-2', 'ad-ross-e5', 'ad-c3', 'ad-3nc3', 'ad-3bc4', 'ad-5nxc6']) assert.ok(!his.has(id), `${id} is in the 2...g6 tree`);
  // the anti-Sicilians (2.c3, 2.Nc3, 2.d4, 2.Bc4, 2.f4, 2.b3, 2.b4) are the same for both
  for (const P of DRPIECES) if (!P.moves.startsWith('e4 c5 Nf3') && P.id !== 'ad-start') assert.equal(his.get(P.id), P, `${P.id} is shared as it is`);
});

test("every piece of the owner's that goes on from 5...Bg7 is in the 2...g6 tree too, from 5...Nc6, with its id and its texts from move 6 on", () => {
  assert.ok(moved.length >= 25, 'pieces after the trunk: ' + moved.length);
  const re = (s, P) => s.replace(`5.${P.moves.split(' ')[8]} Bg7`, `5.${P.moves.split(' ')[8]} Nc6`);
  for (const P of moved) {
    const Q = his.get(P.id), f = BINI_FIFTH[P.id];
    assert.ok(Q, `${P.id} is missing from the 2...g6 tree`);
    assert.equal(Q.moves, hisMoves(P.moves), P.id); assert.equal(fen(Q.moves), fen(P.moves), `${P.id}: the same line end`);
    assert.equal(Q.from, P.from); assert.deepEqual(Q.requires, P.requires.map(r => (r === 'ad-trunk' ? 'adg-trunk' : r)));
    assert.equal(Q.name, re(P.name, P)); assert.equal(Q.group, re(P.group, P));
    if (P.from >= 10) { for (const k of ['why', 'quiz', 'plan']) assert.deepEqual(Q[k], P[k], `${P.id}.${k}`); assert.ok(!f); }
    else { // the owner's piece teaches 5...Bg7: the 2...g6 one teaches 5...Nc6, the rest of its reasons are the owner's
      const { Bg7, ...rest } = P.why; void Bg7;
      assert.deepEqual(Q.why, { Nc6: f.Nc6, ...rest }, P.id);
      assert.deepEqual(Q.quiz, P.quiz.before === 'Bg7' ? f.quiz : P.quiz, `${P.id}.quiz`); assert.deepEqual(Q.plan, f.plan || P.plan);
    }
    if (P.trap) { assert.equal(Q.trap.start, hisMoves(P.trap.start)); assert.equal(fen(Q.trap.start), fen(P.trap.start)); }
  }
});

test('a transposed piece has the same cards in both trees from move 6 on: a card is a position and a move', () => {
  const from10 = (reg, P) => CD.pieceCardIds(reg, P).filter(id => plyOf(reg, id, P) >= 10), before10 = (reg, P) => CD.pieceCardIds(reg, P).filter(id => plyOf(reg, id, P) < 10);
  const hisTrunk = CD.pieceCardIds(hisReg, his.get('adg-trunk')), orTrunk = CD.pieceCardIds(orReg, or.get('ad-trunk'));
  let n = 0;
  for (const P of moved) {
    const Q = his.get(P.id), X = P.moves.split(' ')[8], a = from10(orReg, P), b = from10(hisReg, Q);
    assert.ok(a.length > 0, P.id); assert.deepEqual(b, a, `${P.id}: the same card ids from move 6 on`); n += a.length;
    for (const id of a) assert.equal(hisReg.cards.get(id).pos + ' ' + hisReg.cards.get(id).san, orReg.cards.get(id).pos + ' ' + orReg.cards.get(id).san);
    // the first five moves are each player's own: the second profile's trunk and 5...Nc6, the owner's trunk and 5...Bg7
    assert.deepEqual(before10(hisReg, Q), [...hisTrunk, CD.cardIdAt(hisReg, fen(`${HIS_TRUNK} ${X}`), 'Nc6')], `${P.id}: the second profile's first five moves`);
    assert.deepEqual(before10(orReg, P), [...orTrunk, CD.cardIdAt(orReg, fen(`${OR_TRUNK} ${X}`), 'Bg7')], `${P.id}: the owner's first five moves`);
  }
  assert.ok(n >= 50, 'shared cards: ' + n);
  // the move orders' own cards differ; 1...c5 is one card for both
  assert.ok(CD.cardIdAt(orReg, fen('e4 c5 Nf3'), 'Nc6') && !CD.cardIdAt(hisReg, fen('e4 c5 Nf3'), 'Nc6'));
  assert.ok(CD.cardIdAt(hisReg, fen('e4 c5 Nf3'), 'g6') && !CD.cardIdAt(orReg, fen('e4 c5 Nf3'), 'g6'));
  assert.ok(CD.cardIdAt(hisReg, fen('e4 c5 Nf3 g6 d4 cxd4 Nxd4'), 'Bg7') && !CD.cardIdAt(hisReg, fen('e4 c5 Nf3 g6 d4 cxd4 Nxd4'), 'Nc6'));
  assert.equal(CD.cardIdAt(orReg, fen('e4'), 'c5'), CD.cardIdAt(hisReg, fen('e4'), 'c5'));
  // transpositions inside his own tree share one card: 3.Nc3 Bg7 4.d4 cxd4 5.Nxd4 Nc6 and 4...Bg7 5.Nc3 Nc6; 3.c4 Bg7 4.d4 cxd4 5.Nxd4 Nc6 and 4...Bg7 5.c4 Nc6
  for (const [own, X] of [['adg-nc3', 'Nc3'], ['adg-c4', 'c4']]) {
    const P = his.get(own), last = P.moves.split(' ').length - 1;
    assert.equal(fen(P.moves), fen(`${HIS_TRUNK} ${X} Nc6`));
    assert.equal(CD.pieceCardIds(hisReg, P).find(id => plyOf(hisReg, id, P) === last), CD.cardIdAt(hisReg, fen(`${HIS_TRUNK} ${X}`), 'Nc6'), `${own}: its 5...Nc6 is the same card`);
  }
});

test("saved 2...g6 Dragon progress keeps its schedule: shared moves keep their cards, the owner's start moves wait as orphans", () => {
  // what he could have learned since 2026-12-16 in the owner's order, every card overdue
  const learned = ['ad-start', 'ad-nf3', 'ad-trunk', 'ad-nc3', 'ad-bb3', 'ad-maroczy', 'ad-alapin'];
  const deck = Object.fromEntries(learned.map(id => ['k-' + id, { id: 'k-' + id, kind: 'caro2', piece: id, due: TODAY, step: -1, reps: 0, lapses: 0, learnedAt: NOW - 2 * 864e5 }]));
  const cards = {};
  for (const id of learned) CD.learnPiece({ reg: orReg, cards, P: or.get(id), today: TODAY, now: NOW - 2 * 864e5 });
  for (const c of Object.values(cards)) { c.due = CD.addDays(TODAY, -1); delete c.at; c.reps = 1; c.last = NOW - 864e5; }
  const saved = JSON.stringify(cards);

  const before = new Set(Object.keys(cards));
  const r = CD.ensureCards({ trees: [{ key: 'dragon', P: BINI_DRPIECES, side: 'b', reg: hisReg }], deck, cards: { dragon: cards }, cardsV: 1, today: TODAY, now: NOW });
  // his learned lines now start 2...g6 3.d4 cxd4 4.Nxd4 Bg7 5...Nc6: those moves come in as new cards for tomorrow, nothing else is made
  const made = Object.keys(cards).filter(id => !before.has(id));
  assert.equal(r.created, 5); assert.deepEqual(made.map(id => hisReg.cards.get(id).san).sort(), ['Bg7', 'Nc6', 'Nc6', 'cxd4', 'g6']);
  for (const id of made) assert.ok(plyOf(hisReg, id, hisReg.cards.get(id).pieces[0].P) < 10 && cards[id].due === CD.addDays(TODAY, 1), 'a new start card, due tomorrow');
  for (const id of made) delete cards[id];
  assert.equal(JSON.stringify(cards), saved, 'nothing saved is changed or dropped');
  const kept = Object.keys(cards).filter(id => hisReg.cards.has(id)), orphans = Object.keys(cards).filter(id => !hisReg.cards.has(id));
  const taught = P => CD.pieceCardIds(orReg, P).filter(c => orReg.cards.get(c).pieces.find(x => x.P === P).ply >= Math.max(P.from, P.moves.startsWith(OR_TRUNK) ? 10 : 0));
  for (const id of ['ad-nc3', 'ad-bb3', 'ad-maroczy', 'ad-alapin', 'ad-start']) for (const c of taught(or.get(id))) assert.ok(kept.includes(c), `${id}: card ${orReg.cards.get(c).san} keeps its schedule`);
  assert.deepEqual(orphans.map(id => orReg.cards.get(id).san).sort(), ['Bg7', 'Bg7', 'Nc6', 'cxd4', 'g6'], "only the owner's 2...Nc6, 3...cxd4, 4...g6 and 5...Bg7 are left behind");
  const due = CD.dueIds(hisReg, cards, { today: TODAY, now: NOW });
  assert.deepEqual([...due].sort(), [...kept].sort(), 'what is due: only his tree\'s cards; the orphans are never asked');
  // his new start pieces come in as new: unlocked by 1...c5, not learned
  const item = P => P && deck['k-' + P.id];
  assert.ok(his.get('adg-nf3').requires.every(q => item(his.get(q))) && !item(his.get('adg-nf3')), 'adg-nf3 is next to learn');
  const learnt = CD.learnPiece({ reg: hisReg, cards, P: his.get('adg-trunk'), today: TODAY, now: NOW });
  assert.deepEqual(learnt.map(id => hisReg.cards.get(id).san).sort(), ['Bg7', 'cxd4', 'g6'], 'learning his trunk makes cards for his own start only, not 1...c5 again');
});

test("the seed games with 2...g6 (data/games-seed-bi-p.json) stay in the 2...g6 tree: 4...Bg7 games to move 7 and later", () => {
  // the rapid games to Dec 13, the ones the tree was built from (the seed has since taken in blitz games, which leave the book sooner)
  const seed = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8')).filter(g => parseInt(g.tc, 10) >= 600 && g.end <= 1797170984);
  const games = seed.filter(g => g.color === 'b' && g.san.slice(0, 4).join(' ') === 'e4 c5 Nf3 g6');
  const T = [{ key: 'dragon', side: 'b', P: BINI_DRPIECES }], O = [{ key: 'dragon', side: 'b', P: DRPIECES }];
  const ply = (trees, g) => { const r = leftAt(trees, g.san, 'b'); return r ? r.ply : g.san.length; };
  assert.ok(games.length >= 6, 'his 2...g6 games: ' + games.length);
  for (const g of games) assert.equal(ply(O, g), 3, "the owner's tree leaves every one of them at 2...g6");
  const bg7 = games.filter(g => g.san.slice(4, 8).join(' ') === 'd4 cxd4 Nxd4 Bg7');
  assert.ok(bg7.length >= 3, '4...Bg7 games: ' + bg7.length);
  for (const g of bg7) assert.ok(ply(T, g) >= 12, `his 4...Bg7 game stays in book to move 7: left at ply ${ply(T, g)}: ${g.san.slice(0, 16).join(' ')}`);
  for (const g of games) assert.ok(ply(T, g) >= 5, `every 2...g6 game stays in book past move 3: ${ply(T, g)}`);
});
