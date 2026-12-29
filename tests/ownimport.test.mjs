// From a read PGN to lines of your own (js/ownimport.js, and what js/own.js and js/cards.js do with them). The files here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readPgnSync } from '../js/pgntree.js';
import { chaptersOf, linesOfChapter, readLines, planImport, bytesOf, MAX_LINES, LINE_CAP } from '../js/ownimport.js';
import * as SHEET from '../js/ownimportui.js';
import { setOpenings, addedToLearn, applyOwn, changes, undoChange, revert, record, propose, mergeOwn, setBase, emptyDoc, cleanName, lineKey, otherAnswer, offHides, removeLine } from '../js/own.js';
import { buildRegistry, ensureCards, gradeGame, posKey, walkPiece } from '../js/cards.js';
import { openingPgn } from '../js/ownpgn.js';
import { altsAt, bookWalk } from '../js/spar.js';
import { dress } from '../js/ownname.js';
import { Chess } from '../lib/chess.js';
import { readFileSync } from 'node:fs';
import { WPIECES, WORDER } from '../js/white.js';
import { NPIECES } from '../js/najdorf.js';
import { SB_DPIECES, SB_E4PIECES } from '../js/starter-black.js';

const OPENINGS = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url), 'utf8'));
const APP = { key: 'white', id: 'own-white-s', name: 'White with 1.e4', side: 'w', slot: 'w', skip: 0, P: WPIECES, order: WORDER };
// a file into the app's White lines -> { r (the plan), doc, P (all lines after it), mine (his own, in the order of their moves) }
const intoWhite = (text, docs = {}, more = {}) => {
  const r = plan(text, { trees: [APP], docs, ...more }), doc = r.writes.white, P = applyOwn(APP.P, APP.order, doc, APP).P;
  return { r, doc, P, mine: P.filter(x => x.own).sort((a, b) => a.moves.localeCompare(b.moves)) };
};
const named = async fn => { setOpenings(OPENINGS); try { await fn(); } finally { setOpenings(null); } };

const L = (id, moves, from = 0) => ({ id, name: id, group: 'G', requires: [], moves, from, why: {} });
const W = { Orientation: 'white' };
const WHITE = { key: 'white', id: 'own-white-s', side: 'w', slot: 'w', skip: 0, P: [L('a', 'e4 e5 Nf3 Nc6 Bc4'), L('b', 'e4 c6 d4 d5 e5', 1)] };
const E4 = { key: 'caro', id: 'own-caro-s', side: 'b', slot: 'e4', skip: 0, P: [L('k', 'e4 c6 d4 d5')] };
const D4 = { key: 'd', id: 'own-d-s', side: 'b', slot: 'd', skip: 0, P: [L('q', 'd4 d5 c4 c6')] };
const NAJ = { key: 'najdorf', id: 'own-najdorf-s', side: 'w', slot: 'w', skip: 0, P: [L('n', 'e4 c5 Nf3 d6 d4')] };
const TREES = [WHITE, E4, D4];
const game = (moves, tags = {}) => Object.entries(tags).map(([k, v]) => `[${k} "${v}"]`).join('\n') + '\n\n' + moves + ' *\n\n';
const chapters = text => chaptersOf(readPgnSync(text).games);
const plan = (text, more = {}) => planImport({ chapters: chapters(text), trees: TREES, now: 1000, imp: 'i1', ...more });
const applied = (T, doc) => applyOwn(T.P, T.order, doc, T);
const lines = (T, doc) => applied(T, doc).P.map(P => P.moves);
const treeWith = (T, doc) => { const r = applied(T, doc); return { ...T, P: r.P, also: r.also }; };

test('chapter names: without the study in front, from a course export, and numbered when the file says nothing', () => {
  const study = game('1. e4 e5 2. Nf3', { Event: 'My study: Italian' }) + game('1. e4 c6 2. d4', { Event: 'My study: Caro' });
  assert.deepEqual(chapters(study).map(c => c.name), ['Italian', 'Caro']);
  const course = game('1. e4 e5 2. Nf3', { Event: 'A course', White: 'Chapter A', Black: '?' }) + game('1. e4 c6 2. d4', { Event: 'A course', White: 'Chapter B', Black: '?' });
  assert.deepEqual(chapters(course).map(c => c.name), ['Chapter A', 'Chapter B']);
  assert.deepEqual(chapters(game('1. e4 e5 2. Nf3', { Event: '?', White: '?' }) + game('1. d4')).map(c => c.name), ['Chapter 1', 'Chapter 2']);
  assert.equal(chapters(game('1. e4', { ChapterName: 'The first', Event: 'x: y' }))[0].name, 'The first');
});

test('colour: the file says, else the side with one move a position, else as the rest of the file', () => {
  assert.equal(chapters(game('1. e4 e5 2. Nf3', { Orientation: 'black' }))[0].color, 'b');
  assert.equal(chapters(game('1. e4 e5 (1... c5 2. Nf3) (1... e6 2. d4) 2. Nf3'))[0].color, 'w', 'many answers for Black: you are White');
  assert.equal(chapters(game('1. e4 (1. d4 d5) (1. c4 e5) 1... c6'))[0].color, 'b');
  assert.equal(chapters(game('1. e4 e5 2. Nf3'))[0].color, 'w', 'it ends on White');
  assert.equal(chapters(game('1. e4 c6'))[0].color, 'b', 'it ends on Black');
  // (the variations stand right after 1.e4: written after 1...c6 they would be moves Black cannot play, and the chapter one bare line)
  const mixed = chapters(game('1. e4 (1. d4 d5) (1. c4 e5) 1... c6 2. d4 d5') + game('1. e4 e5 2. Nf3 Nc6'));
  assert.deepEqual(mixed.map(c => c.color), ['b', 'b'], 'the second says nothing: as the first');
  // single lines are looked at together: your side is the one with one move, though each of them ends on Black
  assert.deepEqual(chapters(game('1. e4 c6 2. d4 d5') + game('1. e4 e5 2. Nf3 Nc6')).map(c => c.color), ['w', 'w']);
  const black = ['1. e4 c5 2. Nf3', '1. d4 Nf6 2. c4', '1. c4 c5 2. Nc3'].map(m => game(m)).join(''); // each ends on White
  assert.deepEqual(chapters(black).map(c => c.color), ['b', 'b', 'b']);
});

test('lines: every branch to its end, on your move; marked moves of yours are left out', () => {
  const [c] = chapters(game('1. e4 e5 (1... c5 2. c3 (2. Nc3?? Nc6 3. f4) 2... Nf6) 2. Nf3 Nc6 (2... d6 3. d4) (2... Qf6? 3. Nc3) 3. Bc4 Bc5'));
  const r = linesOfChapter(c, 'w');
  assert.equal(r.marked, 1, '2.Nc3?? is yours and marked');
  assert.deepEqual(r.lines.map(x => [x.m, x.name]), [
    ['e4 e5 Nf3 Nc6 Bc4', 'Main line'],
    ['e4 e5 Nf3 d6 d4', 'Against 2...d6'],
    ['e4 e5 Nf3 Qf6 Nc3', 'Against 2...Qf6'], // the opponent's marked move is taught
    ['e4 c5 c3', 'Against 1...c5'],
  ]);
  assert.deepEqual(linesOfChapter(c, 'b').lines.map(x => x.m), ['e4 e5 Nf3 Nc6 Bc4 Bc5', 'e4 e5 Nf3 d6', 'e4 e5 Nf3 Qf6', 'e4 c5 c3 Nf6', 'e4 c5 Nc3 Nc6'].filter(m => m !== 'e4 e5 Nf3 Qf6'), 'for Black 2...Qf6? is left out, the rest stays');
});

test('with starter lines off, only the file is taught; other trees stay as they were', () => {
  const r = plan(game('1. e4 e5 2. Nc3 Nc6 (2... Nf6 3. f4) 3. Bc4', { Event: 'S: Vienna' }) + game('1. d4 Nf6 2. c4 g6 3. Nc3 d5', { Orientation: 'black', Event: 'S: Grunfeld' }), { startersOff: true });
  assert.deepEqual([r.lines, r.chapters, Object.keys(r.writes).sort()], [3, 2, ['d', 'white']]);
  assert.deepEqual(lines(WHITE, r.writes.white), ['e4 e5 Nc3 Nc6 Bc4', 'e4 e5 Nc3 Nf6 f4']);
  assert.deepEqual(lines(D4, r.writes.d), ['d4 Nf6 c4 g6 Nc3 d5']);
  const res = applied(WHITE, r.writes.white);
  assert.deepEqual(res.P.map(P => [P.group, P.name, P.from, P.requires]), [['G', 'Vienna: 2...Nc6 3.Bc4', 0, []], ['G', 'Vienna: 2...Nf6 3.f4', 3, []]]);
  assert.deepEqual([res.gone, res.cut], [['a', 'b'], []]);
});

// where the app's lines are not a choice of his (starters: false: no "Turn off / Keep" for this profile), a file replaces as before
const NO_CHOICE = { starters: false };

test('with no choice about the app’s lines, the file replaces the app’s move where they differ, and says how many lines that stops', () => {
  const r = plan(game('1. e4 e5 2. Nc3 Nc6 3. Bc4'), NO_CHOICE);
  assert.deepEqual(r.stops, { n: 1, at: '2.Nf3' }, 'line a stops at 1.e4 e5: 2.Nc3 is not 2.Nf3');
  // (what is left of it, 1.e4, is played by his line: not listed on its own)
  assert.deepEqual(lines(WHITE, r.writes.white), ['e4 c6 d4 d5 e5', 'e4 e5 Nc3 Nc6 Bc4']);
  assert.ok(!r.writes.white.base);
});

test('two answers in a position: the first is asked, the other is not a miss and has no card', () => {
  const r = plan(game('1. e4 e5 2. Nf3 (2. Nc3 Nc6 3. Bc4) 2... Nc6 3. Bb5', { Orientation: 'white' }) + game('1. e4 e5 2. Bc4', { Orientation: 'white' }), { startersOff: true });
  assert.equal(r.also, 1);
  assert.equal(r.lines, 1);
  const T = treeWith(WHITE, r.writes.white), reg = buildRegistry(T);
  assert.deepEqual(T.P.map(P => P.moves), ['e4 e5 Nf3 Nc6 Bb5']);
  assert.deepEqual([...reg.cards.values()].map(c => c.san), ['e4', 'Nf3', 'Bb5']);
  const c = new Chess(); c.move('e4'); c.move('e5');
  assert.deepEqual([...T.also.get(posKey(c))].sort(), ['Bc4', 'Nc3']);
  const cards = {}; for (const id of reg.cards.keys()) cards[id] = { S: 3, D: 5, due: '2020-01-01', reps: 1, lapses: 0, learnedAt: 1 };
  const g = gradeGame({ reg, cards, san: ['e4', 'e5', 'Nc3', 'Nc6'], end: 2e12, today: '2030-01-01', now: 2e12 });
  assert.deepEqual([g.grades.map(x => x.G), g.left], [[3], null]);
  assert.equal(gradeGame({ reg, cards, san: ['e4', 'e5', 'd4'], end: 2e12, today: '2030-01-01', now: 2e12 }).left.played, 'd4', 'a move in neither is still left');
});

test('the first move in the file is asked, whatever the hashes, and it is written down in the document', () => {
  const W = { Orientation: 'white' };
  // the same two moves in both orders: in one of them the order of the hashes is against the file's
  for (const [first, second] of [['Nc3', 'Bc4'], ['Bc4', 'Nc3']]) {
    const r = plan(game(`1. e4 e5 2. ${first} (2. ${second} Nc6 3. d3) 2... Nc6`, W), { startersOff: true });
    const doc = r.writes.white, pos = posKey((c => (c.move('e4'), c.move('e5'), c))(new Chess()));
    assert.deepEqual(lines(WHITE, doc), [`e4 e5 ${first}`]);
    assert.deepEqual([doc.acc[pos].san, doc.acc[pos].too], [first, { [second]: 'i1' }]);
    assert.deepEqual([...applied(WHITE, doc).also.get(pos)], [second]);
    // the entry decides, not the lines: the other line looking older on some device changes nothing
    const old = { ...doc, lines: Object.fromEntries(Object.entries(doc.lines).map(([h, e]) => [h, e.m.includes(second) ? { ...e, at: 1, i: 0 } : e])) };
    assert.deepEqual(lines(WHITE, old), [`e4 e5 ${first}`]);
    assert.equal(applied(WHITE, mergeOwn(old, doc)).ans.get(pos), first);
  }
});

test('a second file with another move in a position: the first import’s move stays asked, and its Undo takes only that away', () => {
  const W = { Orientation: 'white' }, pos = posKey((c => (c.move('e4'), c.move('e5'), c))(new Chess()));
  const a = plan(game('1. e4 e5 2. Nc3', W), { startersOff: true }).writes;
  const b = plan(game('1. e4 e5 2. Bc4 Nc6 3. d3', W) + game('1. e4 e6 2. d4', W), { docs: a, startersOff: true, imp: 'i2', now: 500 }); // (a clock behind the first device's)
  assert.deepEqual([b.lines, b.also], [1, 1]);
  const doc = b.writes.white;
  assert.deepEqual(lines(WHITE, doc), ['e4 e5 Nc3', 'e4 e6 d4']);
  assert.deepEqual([doc.acc[pos].san, doc.acc[pos].too], ['Nc3', { Bc4: 'i2' }]);
  const back = undoChange(doc, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000);
  assert.deepEqual([lines(WHITE, back), applied(WHITE, back).also], [['e4 e5 Nc3'], null]);
  assert.equal(applied(WHITE, mergeOwn(doc, back)).also, null, 'the other device takes the Undo');
  // right after adding, the same
  assert.equal(applied(WHITE, mergeOwn(doc, revert(doc, a.white, 3000))).also, null);
});

test('an import on top of a move he changed by hand: his stays, also when the change is older than the import', () => {
  const W = { Orientation: 'white' }, pos = posKey((c => (c.move('e4'), c.move('e5'), c))(new Chess()));
  const own = record(emptyDoc(WHITE.id), propose([{ ...WHITE }], 'e4 e5 d4'.split(' ')), 10);
  const r = plan(game('1. e4 e5 2. Nc3 (2. Bc4 Nc6 3. d3) 2... Nc6', W) + game('1. e4 e6 2. d4', W), { docs: { white: own }, startersOff: true });
  assert.deepEqual([r.kept, r.also, r.lines], [1, 0, 1]);
  const doc = r.writes.white;
  assert.deepEqual(lines(WHITE, doc), ['e4 e5 d4', 'e4 e6 d4']);
  assert.equal(applied(WHITE, doc).also, null, 'neither of the file’s moves counts there');
  // he takes his change back: the file's first move is asked, its second counts
  const back = undoChange(doc, changes(doc, WHITE.P, undefined, WHITE).find(x => x.t === 'ans'), WHITE.P, WHITE, 2000);
  assert.ok(lines(WHITE, back).includes('e4 e5 Nc3'));
  assert.deepEqual([...applied(WHITE, back).also.get(pos)], ['Bc4']);
  // and a change made after an import replaces both of its moves
  const two = plan(game('1. e4 e5 2. Nc3 (2. Bc4) 2... Nc6', W), { startersOff: true }).writes.white;
  const T = treeWith(WHITE, two), after = record(two, propose([T], 'e4 e5 Bc4 Nc6 Qf3'.split(' ')), 5000);
  assert.deepEqual([lines(WHITE, after), applied(WHITE, after).also], [['e4 e5 Bc4 Nc6 Qf3'], null]);
});

test('a move he chose before stays; the file’s move there is not added as right', () => {
  const p = propose([{ ...WHITE }], 'e4 e5 Bc4'.split(' '));
  const docs = { white: record(emptyDoc(WHITE.id), p, 10) };
  const r = plan(game('1. e4 e5 2. Nf3 Nc6 3. Bb5') + game('1. e4 e6 2. d4'), { docs, startersOff: true });
  assert.deepEqual([r.kept, r.also, r.lines], [1, 0, 1]);
  assert.deepEqual(lines(WHITE, r.writes.white), ['e4 e5 Bc4', 'e4 e6 d4']);
  // undoing his change gives the file its move
  const back = undoChange(r.writes.white, { t: 'ans', k: Object.keys(r.writes.white.ans)[0] }, WHITE.P, WHITE, 2000);
  assert.ok(lines(WHITE, back).includes('e4 e5 Nf3 Nc6 Bb5'));
});

test('one Undo takes the whole import back, right after and from the list, and the starter lines come back', () => {
  const r = plan(game('1. e4 e5 2. Nc3 Nc6 (2... Nf6 3. f4) 3. Bc4'), { startersOff: true });
  const doc = r.writes.white, before = emptyDoc(WHITE.id);
  const now = mergeOwn(doc, revert(doc, before, 2000));
  assert.equal(applied(WHITE, now), null);
  const list = changes(doc, WHITE.P, undefined, WHITE);
  assert.deepEqual(list.map(x => [x.t, x.k, x.n]), [['imp', 'i1', 2]]);
  const later = undoChange(doc, list[0], WHITE.P, WHITE, 3000);
  assert.equal(applied(WHITE, later), null);
  assert.equal(later.base.on, true);
  assert.deepEqual(changes(later, WHITE.P, undefined, WHITE), []);
  assert.equal(applied(WHITE, mergeOwn(doc, later)), null, 'another device with the import takes the Undo');
});

test('Undo of an import that turned the starter lines off turns them on again, also when an earlier import had kept them', () => {
  const merge = (doc, text, more) => plan(text, { docs: { white: doc }, ...more }).writes.white;
  const kept = plan(game('1. e4 e5 2. Nc3'), { startersOff: false }).writes.white;
  const off = merge(kept, game('1. e4 c5 2. c3'), { startersOff: true, imp: 'i2', now: 2000 });
  assert.equal(off.base.on, false);
  assert.ok(!lines(WHITE, off).includes('e4 c6 d4 d5 e5'));
  const back = undoChange(off, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000);
  assert.equal(back.base.on, true, 'the import that turned them off is gone');
  assert.ok(lines(WHITE, back).includes('e4 c6 d4 d5 e5') && lines(WHITE, back).includes('e4 e5 Nc3'), 'the app\'s lines and the first import');
  assert.equal(mergeOwn(off, back).base.on, true, 'the other device takes it');
  // taking the earlier one back instead: the later import still asks for them off
  assert.equal(undoChange(off, { t: 'imp', k: 'i1' }, WHITE.P, WHITE, 3000).base.on, false);

  // two imports that both asked for them off: off while one is left, whichever goes first
  const two = merge(off, game('1. e4 e6 2. d4'), { startersOff: true, imp: 'i3', now: 3000 });
  for (const [a, b] of [['i2', 'i3'], ['i3', 'i2']]) {
    const one = undoChange(two, { t: 'imp', k: a }, WHITE.P, WHITE, 4000);
    assert.equal(one.base.on, false, a + ' undone: ' + b + ' still asks');
    assert.equal(undoChange(one, { t: 'imp', k: b }, WHITE.P, WHITE, 5000).base.on, true, 'then ' + b);
  }
  // one device takes the first back while the other, which has not heard of it, brings more with them off
  const here = undoChange(off, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000), there = merge(off, game('1. e4 e6 2. d4'), { startersOff: true, imp: 'i3', now: 4000 });
  for (const both of [mergeOwn(here, there), mergeOwn(there, here)]) assert.equal(both.base.on, false, 'the later import stands');

  // his own tap on the switch after the import is his choice: the Undo leaves it
  const tapped = setBase(setBase(off, true, 2500), false, 2600);
  assert.equal(undoChange(tapped, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000).base.on, false);
});

test('White with the Queen\'s Gambit on: 1.d4 lines go there, 1.e4 lines to the 1.e4 opening when that is on too', () => {
  const QG = { key: 'qg', id: 'own-qg-s', side: 'w', slot: 'w', skip: 0, P: [L('q', 'd4 d5 c4')] };
  const to = (text, trees) => Object.keys(planImport({ chapters: chapters(game(text)), trees, now: 5, imp: 'x' }).writes);
  assert.deepEqual(to('1. d4 d5 2. c4 e6 3. Nc3', [WHITE, QG]), ['qg']);
  assert.deepEqual(to('1. e4 e5 2. Nc3', [WHITE, QG]), ['white']);
  assert.deepEqual(to('1. d4 d5 2. c4 e6 3. Nc3', [QG]), ['qg']);
  assert.deepEqual(to('1. d4 d5 2. c4 e6 3. Nc3', [WHITE]), ['white']); // (as before: no second opening)
  assert.deepEqual(to('1. d4 d5 2. c4 e6 3. Nc3', [WHITE, { ...QG, off: true }]), ['white']);
});

// the app's openings as js/app.js hands them over; spare: a White set he has not chosen
const QG_SET = { key: 'qg', id: 'own-qg-s', side: 'w', slot: 'w', skip: 0, P: [L('q', 'd4 d5 c4 e6 Nc3 Nf6 Nf3')] };
const E4_SET = { key: 'white', id: 'own-white-s', side: 'w', slot: 'w', skip: 0, P: WHITE.P };
const written = r => Object.fromEntries(Object.entries(r.writes).map(([k, d]) => [k, Object.values(d.lines).map(l => l.m).sort()]));
const BOTH_MOVES = game('1. d4 d5 2. c4 e6 3. Nf3', W) + game('1. e4 e5 2. Nc3', W) + game('1. d4 Nf6 2. c4', W);

test('1.d4 lines go into the Queen\'s Gambit also when he has not chosen it, and choose it; a file with both first moves is split', () => {
  const r = plan(BOTH_MOVES, { trees: [WHITE, { ...QG_SET, spare: true }] });
  assert.deepEqual(written(r), { qg: ['d4 Nf6 c4', 'd4 d5 c4 e6 Nf3'], white: ['e4 e5 Nc3'] });
  assert.deepEqual([r.turnOn, r.stops.n], [['qg'], 0], 'the set\'s own lines were not his: none of his stops');
  // only 1.e4 lines: nothing new is chosen
  assert.deepEqual(plan(game('1. e4 e5 2. Nc3', W), { trees: [WHITE, { ...QG_SET, spare: true }] }).turnOn, []);
  // another first move stays where it went before
  const c4 = plan(game('1. c4 e5 2. Nc3', W), { trees: [WHITE, { ...QG_SET, spare: true }] });
  assert.deepEqual([c4.turnOn, Object.keys(c4.writes).filter(k => k === 'qg')], [[], []]);
});

test('with only the Queen\'s Gambit chosen, 1.e4 lines go into White with 1.e4 and choose it', () => {
  const r = plan(BOTH_MOVES, { trees: [{ ...E4_SET, spare: true }, QG_SET] });
  assert.deepEqual(written(r), { qg: ['d4 Nf6 c4', 'd4 d5 c4 e6 Nf3'], white: ['e4 e5 Nc3'] });
  assert.deepEqual(r.turnOn, ['white']);
});

test('a set he has not chosen stays out when an opening of his already starts with that move', () => {
  const mine = plan(game('1. d4 d5 2. c4', W), { trees: [WHITE], startersOff: true }).writes; // (his White went to 1.d4 before)
  const r = plan(game('1. d4 Nf6 2. c4', W), { trees: [WHITE, { ...QG_SET, spare: true }], docs: mine, startersOff: true, imp: 'i2', now: 2000 });
  assert.deepEqual([Object.keys(r.writes), r.turnOn], [['white'], []]);
});

test('starter lines: one tap back on, and off again', () => {
  const doc = plan(game('1. e4 e5 2. Nc3'), { startersOff: true }).writes.white;
  assert.deepEqual(lines(WHITE, setBase(doc, true, 2000)), ['e4 e5 Nf3 Nc6 Bc4', 'e4 c6 d4 d5 e5', 'e4 e5 Nc3']); // (on is both: the app’s lines whole beside his)
  assert.deepEqual(lines(WHITE, setBase(setBase(doc, true, 2000), false, 3000)), ['e4 e5 Nc3']);
});

test('the same file twice adds nothing; 1...c5 goes to the tree that has it; no tree, no line', () => {
  const text = game('1. e4 e5 2. Nc3');
  const first = plan(text, { startersOff: true });
  const again = plan(text, { docs: first.writes, startersOff: true, imp: 'i2', now: 2000 });
  assert.deepEqual([again.lines, again.have, again.writes], [0, 1, {}]);
  const sic = planImport({ chapters: chapters(game('1. e4 c5 2. c3')), trees: [WHITE, NAJ], now: 5, imp: 'x' });
  assert.deepEqual(Object.keys(sic.writes), ['najdorf']);
  const none = planImport({ chapters: chapters(game('1. d4 d5 2. c4 c6', { Orientation: 'black' })), trees: [WHITE], now: 5, imp: 'x' });
  assert.deepEqual([none.lines, none.noPlace], [0, 1]);
});

test('set-up chapters, moves that cannot be played and marked moves are reported', () => {
  const W = { Orientation: 'white' };
  const r = plan(game('1. e4 e5 2. Nf6 Nc6', W) + game('1. Kd2', { FEN: '4k3/8/8/8/8/8/8/4K3 w - - 0 1' }) + game('1. e4 -- 2. d4', W) + game('1. e4 e5 2. Ke2??', W), { startersOff: true });
  assert.equal(r.setup, 1);
  assert.equal(r.marked, 1);
  assert.deepEqual(r.bad.map(b => [b.n, b.ply, b.san, b.kind]), [[1, 2, 'Nf6', 'bad'], [3, 1, '--', 'null']]);
});

test('names from a file cannot be read as HTML', () => {
  const r = plan(game('1. e4 e5 2. Nc3', { ChapterName: '<img src=x onerror=alert(1)> \\"a\\" & b‮' }), { startersOff: true });
  const [P] = applied(WHITE, r.writes.white).P;
  assert.ok(!/[<>"'`&‮]/.test(P.group + P.name + P.ch), P.group);
  assert.equal(cleanName('a'.repeat(100)).length, 60);
  // (also a name written into the document by anything else)
  const doc = { ...r.writes.white, lines: { x: { ...Object.values(r.writes.white.lines)[0], g: '<b>', n: '"' } } };
  assert.deepEqual([applied(WHITE, doc).P[0].ch, applied(WHITE, doc).P[0].name], ['‹b›', '”']);
});

// Lines that each differ: White's moves are one per position, Black's replies branch.
function manyLines(want) {
  const out = [], walk = (c, path, plies) => {
    if (out.length >= want) return;
    if (plies === 0) { out.push(path.join(' ')); return; }
    const mine = c.moves().sort();
    c.move(mine[(path.length * 7) % mine.length]); const me = c.history().at(-1);
    for (const reply of c.moves().sort().slice(0, path.length < 2 ? 20 : path.length < 6 ? 8 : 3)) {
      c.move(reply); const c2 = new Chess(c.fen());
      walk(c2, [...path, me, reply], plies - 1); c.undo();
      if (out.length >= want) break;
    }
    c.undo();
  };
  walk(new Chess(), [], 9);
  return out;
}

// (of manyLines, the ones that are all taught together: none meets an earlier one in a position with another move of yours)
function taughtLines(want) {
  const tail = m => { const c = new Chess(); for (const s of m.split(' ')) c.move(s); c.move(c.moves().sort()[0]); return m + ' ' + c.history().at(-1); };
  const asked = new Map(), out = [];
  for (const m of manyLines(want + 40).map(tail)) {
    const c = new Chess(), mine = [];
    m.split(' ').forEach((s, i) => { if (i % 2 === 0) mine.push([c.fen().split(' ').slice(0, 4).join(' '), s]); c.move(s); });
    if (mine.some(([pos, s]) => asked.has(pos) && asked.get(pos) !== s)) continue;
    for (const [pos, s] of mine) asked.set(pos, s);
    out.push(m);
    if (out.length === want) break;
  }
  return out;
}

test('1,000 lines: the document stays well inside its 1 MiB; over 1,000 nothing is worked out', () => {
  const [spare, ...rest] = taughtLines(MAX_LINES + 2), all = rest;
  assert.equal(all.length, MAX_LINES + 1);
  const chapter = (ms, n) => ms.map((m, i) => game(m, { Event: `S: A chapter with quite a long name, number ${n}-${i}`, Orientation: 'white' })).join('');
  const t0 = Date.now();
  const r = plan(chapter(all.slice(0, MAX_LINES), 1), { startersOff: true, now: 1.8e12, imp: 'imabc123' });
  assert.equal(r.lines, MAX_LINES);
  const size = bytesOf(r.writes.white);
  console.log(`# 1,000 lines: ${size} bytes, planned in ${Date.now() - t0} ms`);
  assert.ok(size < 500 * 1024, String(size));
  const over = plan(chapter(all, 2), { startersOff: true });
  assert.deepEqual([over.over, over.writes, over.lines], [MAX_LINES + 1, {}, 0]);
  // with lines here already, the number says so
  assert.equal(over.had, 0);
  const mine = plan(game(spare, W), { startersOff: true }).writes; // (a line beside them: all of the file's are still ones he adds)
  const both = plan(chapter(all, 3), { docs: mine, startersOff: true });
  assert.deepEqual([both.had, both.over], [1, over.over + 1]);
});

test('lines an import leaves out do not count toward the 1,000', () => {
  const chapter = ms => ms.map((m, i) => game(m, { Event: `S: ${i}`, Orientation: 'white' })).join('');
  const other = ['h4 h5 a4', 'h4 a5 a4', 'h4 e5 a4', 'h4 d5 a4', 'h4 c5 a4'];
  const r = plan(chapter([...taughtLines(MAX_LINES), ...other]), { startersOff: true, now: 1.8e12, imp: 'ima' });
  assert.deepEqual([r.over, r.lines, Object.values(r.rows).reduce((a, x) => a + x.left, 0)], [null, MAX_LINES, other.length]);
  assert.equal(Object.values(r.writes.white.lines).filter(e => !e.off).length, MAX_LINES);
  // one more line he would add is over
  const more = taughtLines(MAX_LINES + 1).at(-1);
  const next = plan(chapter([more]), { docs: r.writes, startersOff: true, now: 1.9e12, imp: 'imb' });
  assert.deepEqual([next.over, next.had, next.writes, next.lines], [MAX_LINES + 1, MAX_LINES, {}, 0]);
});

test('two devices importing different files keep both', () => {
  const a = plan(game('1. e4 e5 2. Nc3'), { startersOff: true, imp: 'a', now: 100 }).writes.white;
  const b = plan(game('1. e4 c6 2. c4'), { startersOff: true, imp: 'b', now: 200 }).writes.white;
  assert.deepEqual(lines(WHITE, mergeOwn(a, b)).sort(), ['e4 c6 c4', 'e4 e5 Nc3']);
  assert.deepEqual(lines(WHITE, mergeOwn(b, a)).sort(), ['e4 c6 c4', 'e4 e5 Nc3']);
});

/* ---- what is left out is said, and the counts agree ---- */
const added = r => Object.values(r.rows).reduce((a, x) => a + x.add, 0);
const said = r => r.left.map(g => [g.n, g.ply, g.san, g.his, g.cut, g.file]);

test('a file with another first move than the lines here: nothing is added, and the reason names both moves', () => {
  const e4 = plan(game('1. e4 e5 2. Nc3', W), { startersOff: true }).writes;
  const r = plan(game('1. d4 d5 2. c4', W), { docs: e4, startersOff: true, imp: 'i2', now: 2000 });
  assert.deepEqual([r.lines, r.writes, said(r)], [0, {}, [[1, 0, 'd4', 'e4', false, false]]]);
});

test('several first moves in one file: one is asked, the rest is counted, and the rows add up to the total', () => {
  const r = plan(game('1. d4 d5 2. c4', W) + game('1. e4 e5 2. Nf3 (2. Nc3) 2... Nc6 3. Bc4', W) + game('1. e4 c6 2. d4 (2. Nc3) 2... d5 3. e5', W), { startersOff: true });
  assert.equal(r.lines, 1);
  assert.equal(added(r), r.lines);
  assert.equal(r.chapters, 1);
  assert.deepEqual(r.rows[1].add, 0);
  assert.ok(r.rows[1].left && r.rows[2].left, 'whole chapters left out are marked on their rows');
  assert.equal(r.left.reduce((a, g) => a + g.n, 0), Object.values(r.rows).reduce((a, x) => a + x.left, 0));
  assert.deepEqual(said(r)[0].slice(1), [0, 'e4', 'd4', false, true], 'the move that comes first in the file');
});

test('with another first move than 1.e4 the Open Sicilian is off: its lines are left out, not counted and then lost, also a second time', () => {
  const trees = [WHITE, NAJ], text = game('1. d4 d5 2. c4', W) + game('1. e4 c5 2. Nc3 Nc6 3. f4', W);
  const r = plan(text, { trees, startersOff: true });
  assert.deepEqual([r.lines, added(r), Object.keys(r.writes)], [1, 1, ['white']]);
  assert.deepEqual(said(r), [[1, 0, 'e4', 'd4', false, true]]);
  const again = plan(text, { trees, docs: r.writes, startersOff: true, imp: 'i2', now: 2000 });
  assert.deepEqual([again.lines, again.writes], [0, {}]);
});

/* ---- a huge chapter ---- */
// 50 answers, then 50 more: 2,500 lines (the reading does not play the moves, so any names do)
function huge() {
  const node = (san, kids = []) => ({ san, kids, note: '', q: 0 });
  const second = () => Array.from({ length: 50 }, (_, j) => node('b' + j, [node('z')]));
  return { i: 0, n: 1, name: 'Huge', color: 'w', on: true, bad: [], root: node(null, [node('e4', Array.from({ length: 50 }, (_, i) => node('a' + i, [node('x' + i, second())])))]) };
}

test('a chapter far over the limit is read only so far, said so, and reading it can be cancelled', async () => {
  const c = huge(), r = linesOfChapter(c, 'w');
  assert.deepEqual([r.lines.length, r.more], [LINE_CAP, true]);
  const p = planImport({ chapters: [c], trees: TREES, now: 1, imp: 'x' });
  assert.deepEqual([p.more, p.over, p.lines, p.writes], [true, LINE_CAP, 0, {}]);
  let pauses = 0;
  assert.equal(await readLines([huge()], { slice: 0, pause: async () => { pauses++; }, cancelled: () => pauses > 1 }), false);
  assert.equal(pauses, 2);
  assert.equal(await readLines([huge()], { slice: 0, pause: async () => {} }), true);
});

/* ---- course exports, one line a game ---- */
test('a course with one line a game: the chapter is White, the line is Black; games between people stay games', () => {
  const line = (ch, title, m, more = {}) => game(m, { Event: 'A course', White: ch, Black: title, ...more });
  const course = line('Vienna', 'The main road', '1. e4 e5 2. Nc3 Nc6 3. Bc4') + line('Vienna', 'The knight', '1. e4 e5 2. Nc3 Nf6 3. f4') + line('Caro', 'Advance', '1. e4 c6 2. d4 d5 3. e5') + line('Caro', 'Two knights', '1. e4 c6 2. Nc3 d5 3. Nf3');
  const cs = chapters(course);
  assert.deepEqual(cs.map(c => [c.name, c.color]), [['Vienna', 'w'], ['Caro', 'w']]);
  assert.deepEqual(linesOfChapter(cs[0], 'w').lines.map(x => x.name), ['The main road', 'The knight']);
  const games = line('Ann', 'Ben', '1. e4 e5', { Result: '1-0' }) + line('Ann', 'Cid', '1. d4 d5', { Result: '0-1' }) + line('Ann', 'Dov', '1. c4 e5', { Result: '1-0' });
  assert.equal(chapters(games).length, 3);
});

/* ---- what of the file is kept, and what of his progress ---- */
test('a comment of the file is written nowhere', () => {
  const r = plan(game('{Quillon before} 1. e4 {Quillon after} e5 2. Nc3 {Quillon end}', W), { startersOff: true });
  assert.equal(r.lines, 1);
  assert.ok(!JSON.stringify(r.writes).includes('Quillon'));
});

test('learned cards survive an import, the starter lines off, then on again', () => {
  const registry = T => buildRegistry(T), cards = {}, trees = T => [{ ...T, reg: registry(T) }];
  const first = registry(WHITE);
  cards.white = Object.fromEntries([...first.cards.keys()].map((id, i) => [id, { S: 3 + i, D: 5, due: '2030-01-01', reps: 4, lapses: 1, learnedAt: 1 }]));
  const had = structuredClone(cards.white), deck = { 'k-a': { step: 2 }, 'k-b': { step: 2 } };
  const doc = plan(game('1. e4 e5 2. Nc3', W), { startersOff: true }).writes.white;
  for (const d of [doc, setBase(doc, true, 2000), setBase(setBase(doc, true, 2000), false, 3000)]) {
    ensureCards({ trees: trees(treeWith(WHITE, d)), deck, cards, cardsV: 1, today: '2030-01-01', now: 5 });
    for (const [id, c] of Object.entries(had)) assert.deepEqual(cards.white[id], c, id);
  }
  // on again, the app's lines ask the cards they had (where his move is not another one)
  const back = registry(treeWith(WHITE, setBase(doc, true, 2000)));
  const e4 = [...first.cards.values()].find(c => c.san === 'e4').id;
  assert.ok(back.cards.has(e4) && registry(treeWith(WHITE, doc)).cards.has(e4));
  const caro = [...first.cards.values()].filter(c => c.pieces.some(p => p.P.id === 'b')).map(c => c.id);
  assert.ok(caro.length > 1 && caro.every(id => back.cards.has(id)));
});

test('another first move as White: the lines that go out of use with it are counted', () => {
  const sic = game('1. e4 c5 2. Nc3 Nc6 3. f4'), queen = game('1. d4 d5 2. c4 e6 3. Nc3');
  const trees = [WHITE, NAJ];
  const one = planImport({ chapters: chapters(sic), trees, now: 5, imp: 'a', ...NO_CHOICE });
  const docs = one.writes, open = applyOwn(NAJ.P, undefined, docs.najdorf, NAJ);
  assert.equal(one.stops.n, 1, 'the Open Sicilian line of the app stops at 2.Nc3');
  const two = planImport({ chapters: chapters(queen), trees, docs, now: 9, imp: 'b', ...NO_CHOICE });
  assert.deepEqual(two.stops, { n: WHITE.P.length + open.P.length, at: '1.e4' }, 'every White line, and the Open Sicilian is off now, with his line in it');
  // the same first move: nothing goes
  assert.equal(planImport({ chapters: chapters(game('1. e4 e5 2. Nf3')), trees, docs, now: 9, imp: 'b' }).stops.n, 0);
  assert.equal(planImport({ chapters: chapters(queen), trees, now: 9, imp: 'b', ...NO_CHOICE }).stops.n, WHITE.P.length + NAJ.P.length);
  // kept: nothing stops, whatever the first move
  for (const text of [sic, queen]) assert.equal(planImport({ chapters: chapters(text), trees, now: 9, imp: 'b' }).stops.n, 0);
});

test('a line goes to the group its moves belong to, and without a name in the file it is named by its opening', () => named(() => {
  const two = game('1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3') + game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4');
  const named = more => intoWhite(two, {}, more).mine.map(x => [x.group, x.name]);
  assert.deepEqual(named(NO_CHOICE), [['Against 3...Bc5', 'Italian: 3...Bc5 4.b4'], ['Against the French (1...e6)', 'French: 2...d5 3.exd5']]);
  // with the app's lines kept, the line that differs only in his last move is named by it
  assert.deepEqual(named(), [['Against 3...Bc5', 'Italian: 4.b4'], ['Against the French (1...e6)', 'French: 3.exd5']]);
  // fits none: it stays where it was
  const other = intoWhite(game('1. d4 d5 2. c4'));
  assert.deepEqual(other.mine.map(x => x.group), ['Chapter 1']);
}));

test('as Black, the first move of White alone does not put a line in a group: his answer has to be played there too', () => {
  const g = (id, moves, group) => ({ ...L(id, moves), group });
  const T = { key: 'e5', id: 'own-e5-s', side: 'b', slot: 'e4', skip: 0, P: [g('x', 'e4 e5 Bc4 Nf6', 'Against other second moves'), g('y', 'e4 e5 Nf3 Nc6', 'Italian')] };
  const into = text => { const r = plan(text, { trees: [T] }); return applied(T, r.writes.e5).P.filter(x => x.own).map(x => x.group); };
  assert.deepEqual(into(game('1. e4 c6 2. d4 d5', { Orientation: 'black' })), ['Chapter 1']);
  assert.deepEqual(into(game('1. e4 e5 2. Qh5 Nc6', { Orientation: 'black' })), ['Against other second moves']);
});

test('a chapter name that says something stays, told apart by the moves where lines share it; a title of the file stays too', () => named(() => {
  const one = intoWhite(game('1. e4 e6 2. d4 d5 3. exd5', { Event: 'My study: The exchange', ChapterName: 'The exchange' }));
  assert.deepEqual(one.mine.map(x => [x.group, x.name]), [['Against the French (1...e6)', 'The exchange']]);
  const two = intoWhite(game('1. e4 e6 2. d4 d5 3. exd5 exd5 (3... Qxd5 4. Nc3) 4. Nf3', { Event: 'My study: The exchange', ChapterName: 'The exchange' }));
  assert.deepEqual(two.mine.map(x => x.name), ['The exchange: 3...exd5 4.Nf3', 'The exchange: 3...Qxd5 4.Nc3']);
  const tags = t => ({ Event: 'A course', White: 'Chapter 2', Black: t, Orientation: 'white' }); // (a course export: one line a game, its title under Black)
  const course = intoWhite(game('1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3', tags('My title')) + game('1. e4 e6 2. d4 d5 3. exd5 Qxd5 4. Nc3', tags('Another title')) + game('1. e4 e6 2. d4 b5 3. Bd3', tags('A third')));
  assert.deepEqual(course.mine.map(x => x.name).sort(), ['A third', 'Another title', 'My title']);
}));

test('saved as PGN and read back: the same lines, names and groups', () => named(() => {
  const first = intoWhite(game('1. e4 e6 2. d4 d5 3. exd5 exd5 (3... Qxd5 4. Nc3) 4. Nf3', { Event: 'My study: The exchange', ChapterName: 'The exchange' }) + game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4'));
  const res = applyOwn(APP.P, APP.order, first.doc, APP);
  const again = intoWhite(openingPgn([{ name: APP.name, side: 'w', P: res.P, ans: res.ans, also: res.also }]));
  const said = list => list.map(x => [x.moves, x.name, x.group]);
  assert.deepEqual(said(again.mine), said(first.mine));
}));

// every line of his: its moves and the name it is shown with
const names = (T, doc) => applied(T, doc).P.filter(x => x.own).map(x => [x.moves, x.name]).sort();
const exported = (T, doc) => { const r = applied(T, doc); return openingPgn([{ name: T.name, side: T.side, P: r.P, ans: r.ans, also: r.also }]); };

test('Save as PGN carries the name a line of his is shown with, and bringing the file back keeps it', () => named(() => {
  // titles from a course, a chapter of one line and one of several, and lines with no name but their moves
  const course = ['1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5', '1. e4 e5 2. Nf3 d6 3. d4', '1. e4 e5 2. Nf3 d6 3. Bc4']
    .map((m, i) => game(m, { Event: 'A course', White: i < 2 ? 'Italian ideas' : 'Philidor', Black: ['The gambit [main] {one} 100% sharp', 'The knight jumps', 'Simple centre', 'The bishop'][i], Orientation: 'white' })).join('');
  for (const [text, more] of [[course, {}], [game('1. e4 e6 2. d4 d5 3. exd5'), {}], [game('1. e4 e5 2. Nc3 Nf6 (2... Nc6 3. f4) 3. g3'), { ChapterName: 'x' }],
    [game('1. e4 a6 2. d4 b5 3. Bd3 Bb7 4. Nf3', { ChapterName: 'A very long chapter name that goes on and on to the very limit here', Orientation: 'white' }) + game('1. e4 a6 2. d4 b5 3. Bd3 e6 4. c3'), {}]]) {
    const first = intoWhite(text), file = exported(APP, first.doc);
    assert.deepEqual(names(APP, intoWhite(file).doc), names(APP, first.doc), file);
    // the same with the app's lines off where it is brought back: other neighbours, the same names
    const off = plan(file, { trees: [APP], startersOff: true }).writes.white;
    const got = new Map(names(APP, off));
    for (const [m, name] of names(APP, first.doc)) assert.equal(got.get(m), name, m);
    // and once more round
    assert.deepEqual(names(APP, intoWhite(exported(APP, off)).doc), names(APP, first.doc));
  }
  // the mark is not a note
  const r = plan(exported(APP, intoWhite(course).doc), { trees: [APP] });
  assert.ok(!JSON.stringify(r.writes).includes('ctline'));
}));

test('a file saved from kept lines, brought back with the app’s lines off, asks his own move and keeps his line’s name', () => named(() => {
  const first = intoWhite(game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4', { ChapterName: 'The gambit' })), res = applied(APP, first.doc);
  const file = exported(APP, first.doc), back = plan(file, { trees: [APP], startersOff: true }).writes.white;
  assert.deepEqual(names(APP, back).filter(([m]) => m === res.P.at(-1).moves), [[res.P.at(-1).moves, res.P.at(-1).name]], file.slice(0, 600));
}));

test('how many lines an import stops is exact, and where', () => {
  const french = WPIECES.filter(x => x.moves.startsWith('e4 e6 d4 d5 e5 ')).length;
  const stops = text => intoWhite(text, {}, NO_CHOICE).r.stops;
  assert.ok(french > 1);
  assert.deepEqual(stops(game('1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3')), { n: french, at: '3.e5' });
  // nothing stops: a move further on than any line
  assert.equal(stops(game('1. e4 b6 2. d4 Bb7 3. Bd3 e6 4. Nf3 c5 5. c3 Nf6 6. Qe2 Be7 7. e5 Nd5 8. O-O')).n, 0);
  // for different moves: no one place to name
  assert.equal(stops(game('1. e4 e6 2. d4 d5 3. exd5') + game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4')).at, null);
});

test('after an import the line to learn is the first of those just added that is not learned', () => {
  const { r, doc, P } = intoWhite(game('1. e4 e6 2. d4 d5 3. exd5 exd5 4. Nf3') + game('1. e4 c6 2. d4 d5 3. exd5'));
  assert.equal(r.lines, 2);
  const next = learned => addedToLearn([{ P, doc }], 'i1', x => learned.includes(x.moves))?.moves;
  assert.equal(next([]), 'e4 e6 d4 d5 exd5 exd5 Nf3');
  assert.equal(next(['e4 e6 d4 d5 exd5 exd5 Nf3']), 'e4 c6 d4 d5 exd5');
  // every one of them is learned: null, and no other line stands in for them; an import with no line of its own here: undefined
  assert.equal(addedToLearn([{ P, doc }], 'i1', () => true), null);
  assert.equal(addedToLearn([{ P, doc }], 'other', () => false), undefined);
});

// the group a line of his is listed under, imported into one of the app's trees
const groupInto = (T, moves, side) => {
  const tree = { id: `own-${T.key}-t`, skip: 0, ...T }, text = moves.split(' ').map((m, i) => (i % 2 ? m : `${i / 2 + 1}. ${m}`)).join(' ');
  const r = plan(game(text, { Orientation: side }), { trees: [tree] });
  return applied(tree, r.writes[T.key]).P.filter(x => x.own).map(x => x.group).join();
};
const SD = { key: 'd', side: 'b', slot: 'd', P: SB_DPIECES }, SE4 = { key: 'caro', side: 'b', slot: 'e4', P: SB_E4PIECES };
const SIC = { key: 'najdorf', side: 'w', slot: 'w', P: NPIECES }, WP = { key: 'white', side: 'w', slot: 'w', P: WPIECES };

test('no group whose opening the moves or the table contradict: then "Other lines"', () => {
  // by the moves alone, the table not read yet
  const check = () => {
    for (const m of ['d4 d5 c4 c6 Nc3 Nf6', 'd4 d5 c4 dxc4 e3 e5', 'd4 d5 c4 e5 dxe5 d4']) assert.notEqual(groupInto(SD, m, 'black'), "The Queen's Gambit Declined (2.c4)", m);
    for (const m of ['e4 c5 c3 d5 exd5', 'e4 c5 Nc3 Nc6 f4']) assert.doesNotMatch(groupInto(SIC, m, 'white'), /Najdorf|Dragon|Sveshnikov|2\.\.\.e6/, m);
    for (const m of ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4', 'e4 e5 Nf3 Nc6 Bb5']) assert.doesNotMatch(groupInto(WP, m, 'white'), /Other replies/, m);
    assert.doesNotMatch(groupInto(SE4, 'e4 e5 Nf3 Nc6 Nc3 Nf6', 'black'), /other second moves/);
    // and what is theirs stays theirs
    assert.equal(groupInto(SD, 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5', 'black'), "The Queen's Gambit Declined (2.c4)");
    assert.equal(groupInto(SE4, 'e4 e5 f4 exf4 Nf3 g5', 'black'), 'Against other second moves');
  };
  check();
  return named(() => {
    check();
    // the table calls these another opening
    assert.equal(groupInto(WP, 'e4 e6 d4 c5 d5 d6 Nc3', 'white'), 'Against the French (1...e6)', 'his French line has these moves');
    assert.doesNotMatch(groupInto(WP, 'e4 c6 d4 d5 c4 dxc4 Bxc4', 'white'), /Caro/);
  });
});

test('every line of the app, taken as one of his own, is listed in its own group', () => named(() => {
  for (const T of [WP, SIC, SD, SE4]) {
    const probe = T.P.map((P, i) => ({ id: `z${i}`, own: `h${i}`, name: '', group: '', moves: P.moves }));
    const shown = dress(probe, { base: T.P, T: { ...T, name: '' }, of: new Map(), merged: new Set() });
    assert.deepEqual(shown.map(x => x.group), T.P.map(P => P.group), T.key);
  }
}));

test('every family a line of his can be named by has Hebrew', async () => {
  const { HE } = await import('../js/i18n-he.js');
  const table = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url))).n;
  const families = new Set(Object.values(table).map(n => n.replace(/^[A-E]\d\d /, '').split(/[:,]/)[0].replace(/ (?:Defense|Defence|Game|Opening)$/, '').trim()));
  assert.deepEqual([...families].filter(f => !HE[`${f.replace(/'/g, '’')}: ⟦0⟧`]), []); // (’ as a shown name writes it)
});

test('the Hebrew names of the families are written one way (docs/he-glossary.md)', async () => {
  const { HE } = await import('../js/i18n-he.js');
  const table = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url))).n;
  const he = Object.fromEntries([...new Set(Object.values(table).map(n => n.replace(/^[A-E]\d\d /, '').split(/[:,]/)[0].replace(/ (?:Defense|Defence|Game|Opening)$/, '').trim()))]
    .map(f => [f, HE[`${f.replace(/'/g, '’')}: ⟦0⟧`].replace(': ⟦0⟧', '')]));
  assert.equal(he['Kádas'], 'קאדאש'); // (Hungarian s is sh; קדש is read "Kadesh")
  // a compound is joined by a maqaf, as in the glossary
  assert.deepEqual(Object.values(he).filter(v => /[א-ת]-[א-ת]/.test(v)), []);
  assert.equal(he['Pseudo Queen\'s Indian'], 'פסאודו־הודית המלכה');
  // an accepted or declined gambit is definite
  assert.deepEqual(Object.entries(he).filter(([f, v]) => /Gambit.*(Accepted|Declined)/.test(f) && !/ה(?:מקובל|מסורב)$/.test(v)).map(x => x[1]), []);
  // a family called by an animal has no article, like every other name
  for (const f of ['Rat', 'Lion', 'Vulture', 'Fried Fox', 'Hippopotamus', 'Kangaroo', 'Lemming', 'Pterodactyl']) assert.ok(he[f] && !/^ה(?!יפופ)| ה/.test(he[f]), `${f}: ${he[f]}`);
});

test('what the app saved, brought back with one line more: the app’s own lines do not stop, though they have two moves in one position', () => {
  // (two of the app's lines meet by another move order, with another move there: both stay, as in the file, while the app's lines are on)
  const more = '1. e4 a5 2. d4 h5 3. Nf3';
  const text = openingPgn([{ name: APP.name, side: 'w', P: WPIECES }]) + game(more, W);
  const res = planImport({ chapters: chapters(text), trees: [APP], now: 1000, imp: 'i1' });
  assert.deepEqual([res.lines, res.stops], [1, { n: 0, at: null }]);
  const now = applyOwn(APP.P, APP.order, res.writes.white, APP);
  assert.deepEqual([now.cut.length, now.gone.length], [0, 0]);
  // with the app's lines off, one move is asked there and the other counts too, as for any file
  const off = planImport({ chapters: chapters(text), trees: [APP], startersOff: true, now: 1000, imp: 'i1' });
  const alone = applyOwn(APP.P, APP.order, off.writes.white, APP);
  assert.ok(alone.also && alone.also.size >= 1, 'the other move counts too');
});

test('a line the Open Sicilian holds by another move order is not added again to White when the saved file comes back', () => {
  // (kept from the board on the Sicilian's page: its moves start 1.e4 e5, so a file read by its moves would send it to White)
  const m = 'e4 e5 Nf3 c5 h3', pos = walkPiece({ moves: m }).pos[4];
  const docs = { najdorf: { ...emptyDoc('own-najdorf-s'), last: 3000, lines: { [lineKey(m)]: { m, src: 'add', at: 3000 } }, ans: { [pos]: { san: 'h3', at: 3000, back: null } } } };
  // (the app parks its 2.c3 lines while the Open Sicilian is on)
  const trees = [{ ...APP, P: WPIECES.filter(x => !x.id.startsWith('w-al-')) }, { ...SIC, id: 'own-najdorf-s', name: 'Open Sicilian', skip: 0 }];
  const page = trees.map(T => { const r = applyOwn(T.P, T.order, docs[T.key] || emptyDoc(T.id), T); return { name: T.name, side: 'w', P: r ? r.P : T.P, ans: r && r.ans, also: r && r.also }; });
  assert.ok(page[1].P.some(x => x.own && x.moves === m));
  const res = planImport({ chapters: chapters(openingPgn(page)), trees, docs, now: 5000, imp: 'i2' });
  assert.deepEqual([res.lines, Object.keys(res.writes), res.stops.n, res.left], [0, [], 0, []]);
});

test('his change behind a position where the app’s lines have two moves comes back with the saved file', () => {
  const m = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d6 O-O exd4 Nxd4 Be7 Nc3 O-O h3 Nxd4 Re1', pos = walkPiece({ moves: m }).pos[16];
  const mine = { ...emptyDoc('own-white-s'), last: 3000, lines: { [lineKey(m)]: { m, src: 'add', at: 3000 } }, ans: { [pos]: { san: 'Re1', at: 3000, back: null } } };
  const back = plan(exported(APP, mine), { trees: [APP] }).writes.white;
  assert.ok(applied(APP, back).P.some(x => (x.moves + ' ').startsWith(m + ' ')), 'the line with his move');
});

test('a line that answers otherwise than the opening\'s name says is told apart', () => {
  const base = [L('d', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7'), L('a', 'e4 c5 c3 d5')];
  const says = m => otherAnswer(base, [L('m', m)], 'b');
  assert.equal(says('e4 e5 Nf3 d6 d4'), true);
  assert.equal(says('e4 c6 d4 d5'), true);
  assert.equal(says('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'), true);
  // more of the same opening: further on, another try of White's, or a move deep in a line
  assert.equal(says('e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6'), false);
  assert.equal(says('e4 c5 b3 b6'), false);
  assert.equal(otherAnswer(base, [], 'b'), false);
});

test('text that is not a PGN or a list of moves gives no lines', () => {
  const found = text => readPgnSync(text).games.length;
  for (const text of [
    '<!doctype html><html><head><title>A page</title></head><body><p>1. e4 was played</p></body></html>',
    'Notes from the club: we talked about 1. e4 and then about lunch and the bus home.',
    'דיברנו אתמול על הפתיחה 1. e4 ועל הרבה דברים אחרים',
  ]) assert.equal(found(text), 0, text);
  for (const text of ['1.e4 e5 2.Nf3', '1. e4 c5 *', 'e4 e5 Nf3', 'My line: 1. e4 e5 2. Nf3 Nc6', '1. e4 e5 1-0'])
    assert.equal(found(text), 1, text);
  // a header pair says it is a PGN, whatever else is in it: read, and the unreadable word is reported
  const tagged = readPgnSync('[Event "x"]\n\n1. e4 then some words that are no moves at all').games;
  assert.equal(tagged.length, 1);
  assert.equal(tagged[0].bad.length, 1);
});

test('the starter lines are turned off unasked only when the lines here cover what the app answers', () => {
  const auto = (text, more = {}) => plan(text, { startersOff: 'auto', ...more });
  const off = r => !!(r.writes.white && r.writes.white.base && r.writes.white.base.on === false);
  // WHITE: two lines, against 1...e5 and 1...c6
  const one = auto(game('1. e4 e5 2. Bc4'));
  assert.equal(one.off, false, 'one line of the app’s two');
  assert.equal(off(one), false);
  assert.ok(lines(WHITE, one.writes.white).includes('e4 e5 Bc4'), 'kept, and the file’s own move is added all the same');
  assert.ok(Object.values(one.writes.white.lines).every(e => !e.so));
  const narrow = auto(game('1. e4 e5 2. Nf3 Nc6 (2... d6 3. d4) 3. Bb5'));
  assert.equal(narrow.off, false, 'as many lines, none of them against 1...c6');
  assert.equal(off(narrow), false);
  const both = auto(game('1. e4 e5 2. Nf3') + game('1. e4 c6 2. d4'));
  assert.equal(both.off, true);
  assert.equal(off(both), true);
  // what he says himself stands, both ways
  assert.equal(off(plan(game('1. e4 e5 2. Bc4'), { startersOff: true })), true);
  assert.equal(off(plan(game('1. e4 e5 2. Nf3') + game('1. e4 c6 2. d4'), { startersOff: false })), false);
  // lines that are here already count; and one opening of the file that is not covered keeps them all
  const later = auto(game('1. e4 c6 2. Nc3'), { docs: { white: one.writes.white }, imp: 'i2', now: 2000 });
  assert.equal(later.off, true);
  const black = game('1. d4 d5 2. c4 e6', { Orientation: 'black' });
  assert.equal(auto(game('1. e4 e5 2. Nf3') + game('1. e4 c6 2. d4') + game('1. e4 d5 2. exd5 Qxd5', { Orientation: 'black' })).off, true);
  const short = { ...D4, P: [L('q', 'd4 d5 c4 c6'), L('r', 'c4 c5 Nf3 Nc6')] };
  assert.equal(auto(game('1. e4 e5 2. Nf3') + game('1. e4 c6 2. d4') + black, { trees: [WHITE, E4, short] }).off, false);
});

test('a chapter is named by its name, and by its number in the file where the name repeats', () => {
  const file = game('1. d4', { ChapterName: 'Ending', SetUp: '1', FEN: '8/8/8/4k3/8/8/4P3/4K3 w - - 0 1' })
    + game('1. e4 e5 2. Nf3', { ChapterName: 'Side lines' }) + game('1. e4 c6 2. d4', { ChapterName: 'Side lines' })
    + game('1. e4 e5 2. Nf3 zz9', { ChapterName: 'The bad one' });
  const list = chapters(file).filter(c => !c.skip);
  assert.deepEqual(list.map(c => c.label), ['Side lines (2)', 'Side lines (3)', 'The bad one']);
  assert.deepEqual(list.map(c => c.name), ['Side lines', 'Side lines', 'The bad one'], 'the name that is stored stays as the file has it');
  assert.deepEqual(plan(file).bad.map(b => b.name), ['The bad one']);
  assert.equal(SHEET.things(plan(file)).find(t => t.name)?.name, 'The bad one');
});

test('games of one event are named by their players and date or round, and coloured by the player who is in all of them', () => {
  const g = (moves, White, Black, Date, Round = '?') => game(moves, { Event: 'Club night', White, Black, Date, Round, Result: '1-0' });
  const file = g('1. e4 e5 2. Nf3 Nc6', 'Testplayer', 'Rival One', '2026.01.05') + g('1. d4 d5 2. c4', 'Rival Two', 'Testplayer', '2026.01.12')
    + g('1. e4 c5 2. Nc3', 'Testplayer', 'Rival Three', '????.??.??', '3') + g('1. c4 e5 2. Nc3', 'Rival One', 'Testplayer', '2026.??.??');
  assert.deepEqual(chapters(file).map(c => c.label), ['Testplayer - Rival One, 2026.01.05', 'Rival Two - Testplayer, 2026.01.12', 'Testplayer - Rival Three, #3', 'Rival One - Testplayer, 2026']);
  // (shown only: what a line would be stored under is the file's event, as before)
  assert.ok(chapters(file).every(c => !/Testplayer|Rival/.test(c.name)));
  assert.deepEqual(chapters(file).map(c => c.color), ['w', 'b', 'w', 'b']);
  // two who play each other: nobody is the one, so the guess is as before
  const match = g('1. e4 e5 2. Nf3', 'One', 'Two', '2026.01.01') + g('1. e4 c6 2. d4', 'Two', 'One', '2026.01.02');
  assert.deepEqual(chapters(match).map(c => c.color), ['w', 'w']);
  // a name that is the only one of its chapter keeps it
  assert.equal(chapters(game('1. e4', { Event: 'Alone', White: 'A', Black: 'B', Result: '1-0' }))[0].label, 'Alone');
});

test('the report says what is true: more than two moves, a left out line’s move, and whose lines stop', () => {
  const file = game('1. e4 e5 2. Nf3 (2. Bc4) (2. Nc3) 2... Nc6 3. d4', { Orientation: 'white' });
  const told = more => SHEET.things(plan(file, more)).filter(t => typeof t === 'string');
  const said = told({ startersOff: true }), kept = told();
  assert.ok(said.includes('In 1 position you have more than one move. The first is asked; any other counts as right when you play it.'), said.join(' | '));
  // kept: 2.Nf3 is the app’s move too, so 2.Bc4 is asked beside it and 2.Nc3 is left out; at move 3 the app plays Bc4 and the file d4,
  // each in its line; nothing of the app’s stops
  assert.ok(kept.includes('In 2 positions you have more than one move. Each line asks its own, and any other of them counts as right when you play it.'), kept.join(' | '));
  assert.deepEqual(plan(file).left.map(g => [g.san, g.his]), [['Nc3', 'Bc4']]);
  assert.ok(!kept.join(' ').includes('stop'), kept.join(' | '));
  assert.ok(![...said, ...kept].join(' ').includes('two moves'));
  assert.ok(!SHEET.STOPS.includes('this colour'), SHEET.STOPS);
});

/* ---------- "Keep" keeps: the app's lines stay whole beside the file's (ks on a line of such an import) ---------- */
const LONG = { key: 'white', id: 'own-white-s', side: 'w', slot: 'w', skip: 0, P: [L('i', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4'), L('k', 'e4 c6 d4 d5 e5', 1)] };
const posAt = moves => { const c = new Chess(); for (const m of moves ? moves.split(' ') : []) c.move(m); return posKey(c); };
// every line of the app is there whole, then the file's: nothing cut, gone or said to stop
function keptWhole(T, text, side = 'white') {
  const r = plan(text, { trees: [T] }), doc = r.writes[T.key], res = applied(T, doc);
  assert.deepEqual([r.stops, r.left, r.kept], [{ n: 0, at: null }, [], 0], side + ': the report');
  assert.deepEqual([res.cut, res.gone], [[], []], side);
  assert.deepEqual(res.P.filter(P => !P.own), T.P, side + ': the app’s lines, untouched');
  return { r, doc, res, T: treeWith(T, doc), mine: res.P.filter(P => P.own).map(P => P.moves).sort() };
}

test('Keep: a 1.d4 file leaves every 1.e4 line whole, and its own lines are there beside them', () => {
  const k = keptWhole(WHITE, game('1. d4 d5 2. c4 e6 3. Nc3', W) + game('1. d4 Nf6 2. c4', W));
  assert.deepEqual(k.mine, ['d4 Nf6 c4', 'd4 d5 c4 e6 Nc3']);
  assert.deepEqual([k.r.lines, k.r.both, k.r.also], [2, 1, 0]);
  assert.equal(k.res.P[0].moves.split(' ')[0], 'e4', 'White still starts 1.e4 for what hangs on that');
  assert.deepEqual([...k.T.also.get(posAt(''))].sort(), ['d4', 'e4']);
  assert.ok(!k.doc.acc, 'nothing to write down: each line asks its own move');
});

test('Keep: a disagreement at move 5, and for Black at move 1 and in the middle of a line', () => {
  const five = keptWhole(LONG, game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6', W), 'move 5');
  assert.deepEqual(five.mine, ['e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3']);
  assert.deepEqual([five.r.both, [...five.T.also.get(posAt('e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6'))].sort()], [1, ['d3', 'd4']]);
  const B = { Orientation: 'black' };
  const sic = keptWhole(E4, game('1. e4 c5 2. Nf3 d6', B), 'Black, move 1');
  assert.deepEqual([sic.mine, sic.r.both, [...sic.T.also.get(posAt('e4'))].sort()], [['e4 c5 Nf3 d6'], 1, ['c5', 'c6']]);
  const mid = keptWhole(D4, game('1. d4 d5 2. c4 e6 3. Nc3 Nf6', B), 'Black, move 2');
  assert.deepEqual([mid.mine, mid.r.both, [...mid.T.also.get(posAt('d4 d5 c4'))].sort()], [['d4 d5 c4 e6 Nc3 Nf6'], 1, ['c6', 'e6']]);
});

test('Keep: both moves have their cards, each line asks its own, and neither is a move off your line', () => {
  const k = keptWhole(LONG, game('1. d4 d5 2. c4', W)), reg = buildRegistry(k.T), ids = reg.byPos.get(posAt(''));
  assert.deepEqual(ids.map(id => reg.cards.get(id).san).sort(), ['d4', 'e4']);
  for (const P of k.T.P) assert.equal(walkPiece(P).pos[0], posAt(''));
  const cards = {}; for (const id of reg.cards.keys()) cards[id] = { S: 3, D: 5, due: '2020-01-01', reps: 1, lapses: 0, learnedAt: 1 };
  const grade = san => gradeGame({ reg, cards, san: san.split(' '), end: 2e12, today: '2030-01-01', now: 2e12 });
  for (const g of ['e4 e5 Nf3', 'd4 d5 c4']) assert.deepEqual([grade(g).left, grade(g).grades.map(x => x.G)], [null, [3, 3]], g);
  assert.equal(grade('c4').left.played, 'c4', 'a move in neither is still left');
  for (const g of [['e4', 'e5', 'Nf3', 'Nc6'], ['d4', 'd5', 'c4', 'e6']]) assert.notEqual(bookWalk(k.T, g).who, 'me', g.join(' '));
  assert.equal(bookWalk(k.T, ['c4', 'e5']).who, 'me');
  // sparring: a learned line of the other move is switched to; one not learned yet is accepted by T.also (fairMove, js/app.js)
  const e4 = k.T.P[0], d4 = k.T.P.find(P => P.own);
  assert.deepEqual(altsAt([e4, d4], e4, 0).map(x => [x.san, x.P.id]), [['d4', d4.id]]);
  assert.deepEqual(altsAt([e4, d4], d4, 0).map(x => [x.san, x.P.id]), [['e4', e4.id]]);
  assert.ok(k.T.also.get(posAt('')).has('d4') && k.T.also.get(posAt('')).has('e4'));
});

test('Keep: a third move at a position with a move of each follows the rule of two answers in a file', () => {
  const k = plan(game('1. d4 d5 2. c4 (2. Nf3) 2... e6', W) + game('1. e4 e5 2. Nf3', W), { trees: [WHITE] });
  assert.equal(k.also, 1, '2.c4 and 2.Nf3 after 1.d4 d5 are the file’s own two answers');
  assert.deepEqual([k.stops.n, k.left.map(g => [g.san, g.his])], [0, [['Nf3', 'c4']]], 'the second is left out, as in a file alone');
  const r = plan(game('1. d4 d5 2. c4', W) + game('1. c4 e5 2. Nc3', W), { trees: [WHITE] }), doc = r.writes.white, T = treeWith(WHITE, doc);
  assert.deepEqual(T.P.map(P => P.moves), ['e4 e5 Nf3 Nc6 Bc4', 'e4 c6 d4 d5 e5', 'd4 d5 c4']);
  assert.deepEqual([...T.also.get(posAt(''))].sort(), ['c4', 'd4', 'e4']);
  assert.deepEqual(doc.acc[posAt('')].san, 'd4');
  assert.deepEqual(Object.keys(doc.acc[posAt('')].too), ['c4'], 'the app’s own move is not written down as the file’s');
  assert.deepEqual([r.stops.n, r.left.map(g => [g.san, g.his])], [0, [['c4', 'd4']]]);
  // the app's move in the file after another of his: both lines of the file stay
  assert.deepEqual(keptWhole(WHITE, game('1. d4 d5', W) + game('1. e4 e5 2. Nc3', W), 'the app’s move in the file too').mine, ['d4', 'e4 e5 Nc3']);
  // the app's move first in the file: it takes no place, so the other first move is asked beside it
  const first = keptWhole(WHITE, game('1. e4 e5 2. Nc3', W) + game('1. d4 d5', W), 'the app’s move first');
  assert.deepEqual(first.mine, ['d4', 'e4 e5 Nc3']);
  assert.deepEqual([...first.T.also.get(posAt(''))].sort(), ['d4', 'e4']);
});

test('Keep: a line added by hand through the app’s move does not stop the file’s other move', () => {
  const m = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', docs = { white: { ...emptyDoc('own-white-s'), last: 500, lines: { [lineKey(m)]: { m, src: 'add', at: 500 } } } };
  const r = plan(game('1. d4 d5 2. c4', W), { trees: [WHITE], docs }), T = treeWith(WHITE, r.writes.white);
  assert.deepEqual([r.lines, r.left], [1, []]);
  assert.deepEqual(T.P.map(P => P.moves), ['e4 e5 Nf3 Nc6 Bc4', 'e4 c6 d4 d5 e5', m, 'd4 d5 c4']);
});

test('Keep: Undo gives back the document and the lines, Turn off and a change by hand act as before', () => {
  const k = keptWhole(WHITE, game('1. d4 d5 2. c4', W));
  for (const doc of [undoChange(k.doc, { t: 'imp', k: 'i1' }, WHITE.P, WHITE, 2000), revert(k.doc, undefined, 2000)]) {
    const res = applied(WHITE, doc);
    assert.ok(!res || (!res.own.length && !res.also));
    assert.deepEqual(res ? res.P : WHITE.P, WHITE.P);
  }
  // Turn off: the file's move is the one asked, and the app's is not counted
  const off = plan(game('1. d4 d5 2. c4', W), { trees: [WHITE], startersOff: true });
  assert.deepEqual([lines(WHITE, off.writes.white), applied(WHITE, off.writes.white).also, off.both], [['d4 d5 c4'], null, 0]);
  // turned off later from the Openings page, then on again
  const down = setBase(k.doc, false, 2000);
  assert.deepEqual([lines(WHITE, down), applied(WHITE, down).also], [['d4 d5 c4'], null]);
  assert.deepEqual(lines(WHITE, setBase(down, true, 3000)), lines(WHITE, k.doc));
  // a change by hand still replaces, both of them
  const h3 = 'h4', hand = record(k.doc, { kind: 'change', key: 'white', ply: 0, san: h3, was: 'e4', pos: posAt(''), m: h3 }, 4000);
  const after = applied(WHITE, hand);
  assert.deepEqual([after.P.map(P => P.moves), after.also], [['h4'], null]);
});

test('an import saved before has no mark, and means what it meant: the file’s move stands where the app’s differs', () => {
  const m = 'e4 e5 Nc3 Nc6 Bc4', before = { ...emptyDoc('own-white-s'), last: 1000, lines: { [lineKey(m)]: { m, n: 'Main line', g: 'Chapter 1', src: 'pgn', at: 1000, i: 0, imp: 'old' } } };
  assert.deepEqual(lines(WHITE, before), ['e4 c6 d4 d5 e5', m]);
  assert.equal(applied(WHITE, before).also, null);
  // without the starter lines' choice (the app's lines are the profile's own repertoire) an import writes no mark either
  const r = plan(game('1. d4 d5 2. c4', W), { trees: [WHITE], starters: false });
  assert.ok(Object.values(r.writes.white.lines).every(e => !e.ks));
  assert.deepEqual([lines(WHITE, r.writes.white), r.stops], [['d4 d5 c4'], { n: 2, at: '1.e4' }]);
  // a kept import on another device merges entry by entry, the mark with its line
  const k = plan(game('1. d4 d5 2. c4', W), { trees: [WHITE], now: 2000, imp: 'new' }).writes.white;
  // 1.e4 is the app’s move, so the older import’s line takes no place beside it: the kept 1.d4 line is asked. Further on the older one still
  // means what it meant
  for (const both of [mergeOwn(before, k), mergeOwn(k, before)]) {
    assert.deepEqual(lines(WHITE, both), ['e4 c6 d4 d5 e5', m, 'd4 d5 c4']);
    assert.ok(applied(WHITE, both).also.get(posAt('')).has('d4'));
    assert.equal(both.lines[lineKey('d4 d5 c4')].ks, true);
    assert.deepEqual(lines(WHITE, undoChange(both, { t: 'imp', k: 'old' }, WHITE.P, WHITE, 3000)), ['e4 e5 Nf3 Nc6 Bc4', 'e4 c6 d4 d5 e5', 'd4 d5 c4']);
  }
});

test('a file saved from kept lines brings them all back', () => {
  const k = keptWhole(WHITE, game('1. d4 d5 2. c4', W) + game('1. e4 e5 2. Nc3', W));
  const text = openingPgn([{ name: 'White', side: 'w', P: k.res.P, ans: k.res.ans, also: k.res.also }]);
  assert.deepEqual(keptWhole(WHITE, text, 'brought back').mine, ['d4 d5 c4', 'e4 e5 Nc3']);
});

/* ---------- the switch, a second import, and a file saved here ---------- */
const appOf = T => T.P.map(P => P.moves);
// the app's lines of T that are not there whole
const lost = (T, doc) => { const have = lines(T, doc); return appOf(T).filter(m => !have.includes(m)); };
// a document as a released version wrote it: no line says it was kept
const released = doc => ({ ...doc, lines: Object.fromEntries(Object.entries(doc.lines).map(([k, { ks, ...e }]) => [k, e])) });
const D4FILE = game('1. d4 d5 2. c4', W);
const into = (T, text, docs, more = {}) => plan(text, { trees: [T], docs, ...more });

test('a line added by hand while the app’s lines were off stays asked when they are asked again', () => {
  const file = game('1. e4 c6 2. d4', W), off = into(WHITE, file, {}, { startersOff: true }).writes.white;
  // (no line of theirs is in force there, so the move is added, not changed: they play 2.Nf3 after 1…e5)
  const p = propose([treeWith(WHITE, off)], 'e4 e5 d4'.split(' '));
  assert.equal(p.kind, 'add');
  const doc = record(off, p, 1500), mine = d => [lines(WHITE, d).includes('e4 e5 d4'), lines(WHITE, d).some(m => m.startsWith('e4 e5 Nf3'))];
  assert.deepEqual(mine(setBase(doc, true, 2000)), [true, false]); // (his move replaces theirs)
  // the same file again with Keep: it is still there, and nothing of the file stops
  const again = into(WHITE, file, { white: doc }, { startersOff: false, now: 3000, imp: 'i2' });
  assert.equal(again.stops.n, 0);
  assert.deepEqual(mine(again.writes.white), [true, false]);
  // a document of a released version, with no word that both were asked for: as it was
  assert.deepEqual(mine({ ...doc, base: { on: true, at: 2000 } }), [false, true]);
});

test('the starter lines switched on after Turn off: the app’s lines whole beside the file’s', () => {
  const off = into(WHITE, D4FILE, {}, { startersOff: true }).writes.white;
  assert.deepEqual(lines(WHITE, off), ['d4 d5 c4']);
  const on = setBase(off, true, 2000);
  assert.deepEqual(lines(WHITE, on), [...appOf(WHITE), 'd4 d5 c4']);
  assert.deepEqual([...applied(WHITE, on).also.get(posAt(''))].sort(), ['d4', 'e4']);
  // off again and on again, and two devices: the later tap counts
  assert.deepEqual(lines(WHITE, setBase(on, false, 3000)), ['d4 d5 c4']);
  for (const both of [mergeOwn(off, on), mergeOwn(on, off)]) assert.deepEqual(lines(WHITE, both), lines(WHITE, on));
  // a move changed by hand still replaces both
  const hand = record(on, { kind: 'change', key: 'white', ply: 0, san: 'h4', was: 'e4', pos: posAt(''), m: 'h4' }, 4000);
  assert.deepEqual(lines(WHITE, hand), ['h4']);
});

test('an import saved before: nothing changes until the switch is tapped, and then the app’s lines are whole', () => {
  const old = released(into(WHITE, D4FILE, {}).writes.white);
  assert.deepEqual(lines(WHITE, old), ['d4 d5 c4']);
  assert.deepEqual(lines(WHITE, setBase(setBase(old, false, 2000), true, 3000)), [...appOf(WHITE), 'd4 d5 c4']);
});

test('the same file again with Keep: the app’s lines come back, and Undo gives back what was there', () => {
  for (const [name, first] of [['saved before', released(into(WHITE, D4FILE, {}).writes.white)], ['Turn off', into(WHITE, D4FILE, {}, { startersOff: true }).writes.white]]) {
    const r = into(WHITE, D4FILE, { white: first }, { startersOff: false, now: 2000, imp: 'i2' }), doc = r.writes.white;
    assert.deepEqual([r.lines, r.back], [0, 2], name);
    assert.deepEqual(lines(WHITE, doc), [...appOf(WHITE), 'd4 d5 c4'], name);
    for (const undone of [undoChange(doc, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000), revert(doc, first, 3000)]) assert.deepEqual(lines(WHITE, undone), ['d4 d5 c4'], name + ', undone');
    for (const both of [mergeOwn(first, doc), mergeOwn(doc, first)]) assert.deepEqual(lines(WHITE, both), lines(WHITE, doc), name + ', merged');
    // once more: nothing left to bring back, nothing written
    const again = into(WHITE, D4FILE, { white: doc }, { startersOff: false, now: 4000, imp: 'i3' });
    assert.deepEqual([again.lines, again.back, again.writes], [0, 0, {}], name);
  }
  // not chosen yet: an opening he switched off stays off, and says so
  const off = into(WHITE, D4FILE, {}, { startersOff: true }).writes.white;
  const auto = into(WHITE, D4FILE, { white: off }, { startersOff: 'auto', now: 2000, imp: 'i2' });
  assert.deepEqual([auto.off, auto.back, auto.writes], [true, 0, {}]);
  // saved before, the app's lines on but stopped: Keep is shown as chosen, so the button that says it writes it
  const kept = released(into(WHITE, D4FILE, {}).writes.white);
  const shown = into(WHITE, D4FILE, { white: kept }, { startersOff: 'auto', now: 2000, imp: 'i2' });
  assert.deepEqual([shown.off, shown.back], [false, 2]);
});

test('Undo of a later Turn off leaves an import saved before as it was', () => {
  const old = released(into(WHITE, D4FILE, {}).writes.white);
  const doc = into(WHITE, game('1. d4 Nf6 2. c4', W), { white: old }, { startersOff: true, now: 2000, imp: 'i2' }).writes.white;
  assert.deepEqual(lines(WHITE, undoChange(doc, { t: 'imp', k: 'i2' }, WHITE.P, WHITE, 3000)), lines(WHITE, old));
  // and after the switch: Undo of a Turn off gives the switched-on lines back
  const on = setBase(old, true, 1500);
  const next = into(WHITE, game('1. d4 Nf6 2. c4', W), { white: on }, { startersOff: true, now: 2000, imp: 'i3' }).writes.white;
  assert.deepEqual(lines(WHITE, undoChange(next, { t: 'imp', k: 'i3' }, WHITE.P, WHITE, 3000)), lines(WHITE, on));
});

test('Keep: the app’s own move never takes the place beside the app’s: the first other move gets it, in one file or in a later one', () => {
  const both = keptWhole(WHITE, game('1. e4 e5 2. Nf3 Nc6 3. Bb5', W) + D4FILE, '1.e4 listed first');
  assert.deepEqual(both.mine, ['d4 d5 c4', 'e4 e5 Nf3 Nc6 Bb5']);
  assert.deepEqual([...both.T.also.get(posAt(''))].sort(), ['d4', 'e4']);
  // an earlier import with 1.e4, then a 1.d4 file
  const first = into(WHITE, game('1. e4 e5 2. Nc3', W), {}).writes.white;
  const second = into(WHITE, D4FILE, { white: first }, { now: 2000, imp: 'i2' });
  assert.deepEqual([second.lines, second.left], [1, []]);
  assert.deepEqual(lines(WHITE, second.writes.white), [...appOf(WHITE), 'e4 e5 Nc3', 'd4 d5 c4']);
  // deeper: a line with the app's 4.c3, then the Evans
  const IT = { ...WHITE, P: [L('i', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4')] };
  const one = into(IT, game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3', W), {}).writes.white;
  const evans = into(IT, game('1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3', W), { white: one }, { now: 2000, imp: 'i2' });
  assert.deepEqual([evans.lines, evans.left], [1, []]);
  assert.deepEqual(lines(IT, evans.writes.white), [...appOf(IT), 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3']);
  // two moves that are neither of them the app's: the first stays, and the report says so
  const two = into(WHITE, game('1. e4 e5 2. Nc3', W) + D4FILE + game('1. c4 e5 2. Nc3', W), {});
  assert.deepEqual(lines(WHITE, two.writes.white), [...appOf(WHITE), 'e4 e5 Nc3', 'd4 d5 c4']);
  assert.deepEqual(two.left.map(g => [g.san, g.his]), [['c4', 'd4']]);
});

test('a file saved here and brought back into the same account: Keep is chosen when Turn off would leave a line out', () => {
  const first = keptWhole(WHITE, game('1. e4 e5 2. Nc3', W));
  const text = openingPgn([{ name: 'White', side: 'w', P: first.res.P, ans: first.res.ans, also: first.res.also }]);
  const auto = into(WHITE, text, { white: first.doc }, { startersOff: 'auto', now: 2000, imp: 'i2' });
  assert.equal(auto.off, false);
  assert.deepEqual(auto.left, []);
  assert.deepEqual(lines(WHITE, auto.writes.white || first.doc), [...appOf(WHITE), 'e4 e5 Nc3']);
  // Turn off, chosen, does leave one out: that is why
  assert.ok(lines(WHITE, into(WHITE, text, { white: first.doc }, { startersOff: true, now: 2000, imp: 'i2' }).writes.white).length < 3);
  // where Turn off loses nothing it is still what is chosen
  const offDoc = into(WHITE, D4FILE, {}, { startersOff: true }).writes.white;
  assert.equal(into(WHITE, D4FILE, { white: offDoc }, { startersOff: 'auto', now: 2000, imp: 'i2' }).off, true);
});

test('switched off after Keep, a line of his with another first move waits, and that is counted', () => {
  const doc = keptWhole(WHITE, D4FILE + game('1. e4 e5 2. Nc3', W)).doc;
  assert.equal(offHides(doc, WHITE.P, WHITE.order, WHITE), 1);
  assert.equal(offHides(keptWhole(WHITE, D4FILE).doc, WHITE.P, WHITE.order, WHITE), 0);
});

test('an import whose lines a change by hand covers is still listed, to be undone', () => {
  const doc = keptWhole(WHITE, D4FILE).doc;
  const hand = record(doc, { kind: 'change', key: 'white', ply: 0, san: 'h4', was: 'e4', pos: posAt(''), m: 'h4' }, 4000);
  assert.deepEqual(changes(hand, WHITE.P, WHITE.order, WHITE).filter(c => c.t === 'imp').map(c => [c.k, c.n]), [['i1', 0]]);
});

// ---- Undo takes back one choice (docs/specs/2026-12-27-own-openings.md, "the switch") ----
const APP3 = { key: 'white', id: 'own-white-s', side: 'w', slot: 'w', skip: 0, P: [L('a', 'e4 e5 Nf3 Nc6 Bc4'), L('b', 'e4 c6 d4 d5 e5', 1), L('c', 'e4 d6 d4', 2)] };
// (F and G answer otherwise than the app: with them the file takes its place)
const FILES = { A: '1. e4 e5 2. Nc3', B: '1. e4 c6 2. Nc3', C: '1. e4 c5 2. c3', D: '1. e4 e6 2. Qe2', E: '1. e4 d6 2. c4', F: '1. e4 e5 2. f4', G: '1. d4 d5 2. c4' };
const HAND = ['e4 d5 exd5', 'e4 e5 Bc4', 'e4 c6 Nf3', 'e4 e5 f4 Nc6 Nf3', 'd4 d5 c4 c6 Nf3', 'e4 e6 d3', 'e4 e5 Nf3 Nc6 Bb5'];
const asked = doc => applyOwn(APP3.P, APP3.order, doc, APP3)?.P || APP3.P;
// a move on the board that he keeps, as the app writes it (propose, record)
const board = (doc, moves, now) => { const p = propose([{ ...APP3, P: asked(doc) }], moves.split(' '), 'white'); return p ? record(doc, p, now) : doc; };
// one action on a document: ['imp', file, off, id] | ['sw', on] | ['hand', moves] | ['rec', p, bare] (the same write again, on another
// history) | ['rm', line] | ['back', line] | ['unchange', position]; -> the document after it (the same one when nothing is written)
const act = (doc, a, now) => {
  if (a[0] === 'sw') return setBase(doc, a[1], now);
  if (a[0] === 'hand') return board(doc, a[1], now);
  if (a[0] === 'rec') {
    const out = record(doc, a[1], now), e = out.lines[lineKey(a[1].m)];
    if (e.at === out.last) { if (a[2]) e.bare = true; else delete e.bare; }
    return out;
  }
  if (a[0] === 'rm') return removeLine(doc, a[1], now);
  if (a[0] === 'back') return doc.lines[a[1]]?.off && doc.lines[a[1]].rm ? undoChange(doc, { t: 'line', k: a[1] }, APP3.P, APP3, now) : doc;
  if (a[0] === 'unchange') return undoChange(doc, { t: 'ans', k: a[1] }, APP3.P, APP3, now);
  const r = planImport({ chapters: chapters(game(FILES[a[1]], W)), trees: [APP3], docs: doc.last ? { white: doc } : {}, startersOff: a[2], now, imp: a[3] });
  return r.writes.white || doc;
};
const fromFile = doc => Object.values(doc.lines).some(e => !e.off && e.src === 'pgn');
// (with no line of a file the switch is not on the page and says nothing: on. The orders where the two can differ: the spec)
const state = doc => ({ on: !fromFile(doc) || doc.base?.on !== false, lines: asked(doc).map(P => P.moves).sort() });
const run = steps => steps.reduce((doc, [a, now]) => act(doc, a, now), emptyDoc(APP3.id));
const undo = (doc, id, now) => undoChange(doc, { t: 'imp', k: id }, APP3.P, APP3, now);

test('Undo of an older import takes back only what it did: a later Keep stands', () => {
  const steps = [[['imp', 'A', true, 'i1'], 1000], [['imp', 'B', false, 'i2'], 2000], [['imp', 'C', false, 'i3'], 3000]];
  const got = undo(run(steps), 'i2', 4000);
  assert.deepEqual(state(got), state(run([steps[0], steps[2]])));
  assert.equal(got.base.on, true);
});

test('Undo of a Turn off gives back the switch as it was before it, also after his own tap', () => {
  const steps = [[['imp', 'A', true, 'i1'], 1000], [['sw', true], 2000], [['imp', 'B', true, 'i2'], 3000]];
  const got = undo(run(steps), 'i2', 4000);
  assert.deepEqual(state(got), state(run(steps.slice(0, 2))));
  assert.equal(got.base.on, true);
  // the same from a document saved before choices were listed: its turned-off base says the app's lines had been asked for (ks)
  const { picks, ...old } = run(steps);
  assert.deepEqual(state(undo(old, 'i2', 4000)), state(run(steps.slice(0, 2))));
});

test('random histories: after Undo of an import the switch and the lines are those of the history without it', () => {
  const bad = [];
  for (let seed = 1; seed <= 400; seed++) {
    let n = seed * 2654435761 >>> 0;
    const rnd = k => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return (n >>> 16) % k; };
    let doc = emptyDoc(APP3.id), steps = [], id = 0, now = 0;
    const log = [];
    for (let i = 0; i < 9; i++) {
      now += 1000;
      const standing = steps.filter(s => s[0][0] === 'imp'), what = rnd(10);
      if (what < 4) { // a file not imported now
        const free = Object.keys(FILES).filter(f => !standing.some(s => s[0][1] === f));
        if (!free.length) continue;
        const a = ['imp', free[rnd(free.length)], !!rnd(2), 'i' + ++id], after = act(doc, a, now);
        if (after === doc) continue;
        doc = after; steps.push([a, now]); log.push(a.join(' '));
      } else if (what < 6) { // the switch: there while a file has a line in the tree
        if (!fromFile(doc)) continue;
        const a = ['sw', !!rnd(2)];
        doc = act(doc, a, now); steps.push([a, now]); log.push(a.join(' '));
      } else if (what < 7) { // a line added by hand (a change of a move reads what the file answered: another history)
        const moves = HAND[rnd(HAND.length)], p = propose([{ ...APP3, P: asked(doc) }], moves.split(' '), 'white');
        if (p?.kind !== 'add') continue;
        const after = record(doc, p, now), e = after.lines[lineKey(p.m)];
        if (e.at !== after.last || steps.some(s => s[0][0] === 'rec' && s[0][1].m === p.m)) continue;
        doc = after; steps.push([['rec', p, e.bare], now]); log.push('hand ' + p.m);
      } else if (standing.length) { // Undo of the newest or of an older one
        const s = standing[rnd(2) ? standing.length - 1 : rnd(standing.length)];
        doc = undo(doc, s[0][3], now); steps = steps.filter(x => x !== s); log.push('undo ' + s[0][3]);
        const want = state(run(steps)), got = state(doc);
        if (JSON.stringify(want) !== JSON.stringify(got)) { bad.push({ seed, log: log.join(', '), want, got }); break; }
      }
    }
  }
  assert.deepEqual(bad.slice(0, 3), [], `${bad.length} of 400 histories differ`);
});

test('with no line of a file left the switch is on again, also one he had tapped off', () => {
  const tapped = run([[['imp', 'A', false, 'i1'], 1000], [['sw', false], 2000]]);
  assert.equal(tapped.base.on, false);
  assert.equal(undo(tapped, 'i1', 3000).base.on, true);
});

test('two devices: an Undo and a later Keep made apart end with the Keep, in either order', () => {
  const start = run([[['imp', 'A', true, 'i1'], 1000], [['imp', 'B', false, 'i2'], 2000]]);
  const here = act(start, ['imp', 'C', false, 'i3'], 3000), there = undo(start, 'i2', 4000);
  const ab = mergeOwn(here, there), ba = mergeOwn(there, here);
  assert.deepEqual(ab, ba);
  assert.equal(ab.base.on, true);
  assert.deepEqual(mergeOwn(ab, here), ab);
});

test('a Keep on a file already here has its own row in Your changes, and its Undo takes it back', () => {
  const off = run([[['imp', 'A', true, 'i1'], 1000]]), kept = act(off, ['imp', 'A', false, 'i2'], 2000);
  const row = changes(kept, APP3.P, undefined, APP3).find(c => c.k === 'i2');
  assert.deepEqual([row?.t, row?.n, row?.back], ['imp', 0, true]);
  assert.deepEqual(state(undo(kept, 'i2', 3000)), state(off));
  assert.ok(!changes(undo(kept, 'i2', 3000), APP3.P, undefined, APP3).some(c => c.k === 'i2'));
});

test('the Keep / Turn off choice is shown when the other one would add something', () => {
  const d = plan(game('1. d4 d5 2. c4', W), { trees: [APP3], startersOff: true }).writes.white;
  const args = { chapters: chapters(game('1. e4 e5 2. Nc3', W)), trees: [APP3], docs: { white: d }, now: 2000, imp: 'i2' };
  const p = planImport({ ...args, startersOff: 'auto' });
  assert.deepEqual([p.off, p.lines, p.back], [true, 0, 0]);
  assert.equal(SHEET.otherAdds(p, args), true);
});

// a document as v87 (no ks on its lines) and v88 wrote it: no list of choices; base written by a Turn off and a tap only
const older = (doc, a, now, v87) => {
  const after = () => Math.max(now, (doc.base?.at || 0) + 1);
  if (a[0] === 'sw') return { ...doc, base: { on: a[1], at: after() }, last: now };
  if (a[0] === 'imp') {
    const out = act(doc, a, now);
    if (out === doc) return doc;
    const { picks, base, ...rest } = out, mine = Object.entries(rest.lines).filter(([, e]) => e.imp === a[3]);
    rest.lines = { ...rest.lines };
    for (const [h, e] of mine) { const { ks, ...line } = e; rest.lines[h] = v87 ? line : e; }
    const was = doc.base?.on === false;
    const written = mine.length && a[2] && !(was && !doc.base.imp) ? { on: false, at: after(), imp: was ? doc.base.imp : a[3] } : doc.base;
    return { ...rest, ...(written ? { base: written } : {}) };
  }
  const out = act(doc, a, now);
  if (a[0] === 'hand' && out !== doc) for (const e of Object.values(out.lines)) delete e.bare;
  return out;
};
const appLines = doc => asked(doc).filter(P => !P.own).map(P => P.moves);
// random actions of one version or the other; -> [document, what was done]
const history = (seed, write) => {
  let n = seed * 2654435761 >>> 0, doc = emptyDoc(APP3.id), id = 0, now = 0;
  const rnd = k => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return (n >>> 16) % k; };
  const log = [];
  for (let i = 0; i < 9; i++) {
    now += 1000;
    const what = rnd(12), has = Object.entries(doc.lines), changed = Object.keys(doc.ans).filter(k => !doc.ans[k].off);
    let a = null;
    if (what < 4) a = ['imp', Object.keys(FILES)[rnd(7)], !!rnd(2), 'i' + ++id];
    else if (what < 6) a = fromFile(doc) ? ['sw', !!rnd(2)] : null;
    else if (what < 8) a = ['hand', HAND[rnd(HAND.length)]];
    else if (what < 10) a = has.length ? [rnd(3) ? 'rm' : 'back', has[rnd(has.length)][0]] : null;
    else a = changed.length ? ['unchange', changed[rnd(changed.length)]] : null;
    if (!a) continue;
    const after = write(doc, a, now);
    if (after !== doc) { doc = after; log.push(a.join(' ')); }
  }
  return [doc, log.join(', '), now, rnd];
};

test('an older document: a removed line does not move the day of its import, so a Keep and its Undo here change nothing', () => {
  for (const v87 of [true, false]) {
    const make = steps => steps.reduce((doc, a, i) => older(doc, a, 1000 * (i + 1), v87), emptyDoc(APP3.id));
    let doc = make([['imp', 'F', true, 'i1'], ['sw', true]]);
    doc = removeLine(doc, Object.keys(doc.lines)[0], 3000);
    doc = act(doc, ['imp', 'A', true, 'i2'], 3500);
    for (const start of [doc, make([['imp', 'G', true, 'i1'], ['sw', true]])]) {
      const { picks, ...old } = start, got = undo(act(old, ['imp', 'B', false, 'n'], 4000), 'n', 5000);
      assert.deepEqual(state(got), state(old));
    }
  }
});

test('random older documents (v87, v88): a Keep or a Turn off made here and undone leaves every line that was asked', () => {
  const bad = [];
  let tried = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const v87 = seed % 2 === 0, [doc, log, now] = history(seed, (d, a, t) => older(d, a, t, v87));
    for (const [f, off] of [['B', false], ['E', false], ['B', true]]) {
      const kept = act(doc, ['imp', f, off, 'n'], now + 1000);
      if (kept === doc) continue;
      tried++;
      const got = state(undo(kept, 'n', now + 2000)), want = state(doc);
      if (JSON.stringify(want) !== JSON.stringify(got)) bad.push({ seed, v87, log, f, off, want, got });
    }
  }
  assert.ok(tried > 600, `${tried}`);
  assert.deepEqual(bad.slice(0, 3), [], `${bad.length} of ${tried} differ`);
});

test('a line added by hand while the app\'s lines are asked takes none of them away: after a tap on, and after a Keep', () => {
  for (const [f, moves] of [['G', 'd4 d5 c4 c6 Nf3'], ['F', 'e4 e5 f4 Nc6 Nf3']]) {
    const off = act(emptyDoc(APP3.id), ['imp', f, true, 'i1'], 1000);
    for (const on of [['sw', true], ['imp', f, false, 'i2'], ['imp', 'B', false, 'i2']]) {
      const before = act(off, on, 2000), got = board(before, moves, 3000);
      assert.deepEqual(appLines(got).sort(), APP3.P.map(P => P.moves).sort(), `${f} ${on.join(' ')}`);
      assert.ok(asked(got).some(P => P.own && P.moves === moves));
    }
  }
});

test('a line added while the app\'s lines were off still stands against them, at the moves that are its own', () => {
  const off = act(emptyDoc(APP3.id), ['imp', 'F', true, 'i1'], 1000), added = board(off, 'e4 e6 d3', 2000), mine = board(added, 'e4 e5 f4 Nc6 Nf3', 2500);
  const app = { ...APP3, P: [...APP3.P, L('v', 'e4 e6 d4', 1)] };
  const on = applyOwn(app.P, undefined, setBase(mine, true, 3000), app).P.map(P => P.moves);
  assert.ok(on.includes('e4 e6 d3') && !on.includes('e4 e6 d4'), 'his own move against the app\'s');
  assert.ok(on.includes('e4 e5 Nf3 Nc6 Bc4') && on.includes('e4 e5 f4 Nc6 Nf3'), 'the file\'s move takes nothing of the app\'s');
});

test('random histories: no line added by hand while the app\'s lines were asked takes one of them away', () => {
  const bad = [];
  for (let seed = 1; seed <= 1500; seed++) {
    // (additions only: a change of a move replaces theirs, as asked)
    const [doc, log] = history(seed, (d, a, t) => (a[0] === 'hand' && propose([{ ...APP3, P: asked(d) }], a[1].split(' '), 'white')?.kind !== 'add' ? d : act(d, a, t)));
    const rest = { ...doc, lines: Object.fromEntries(Object.entries(doc.lines).filter(([, e]) => !(e.src === 'add' && !e.bare && e.by === undefined))) };
    const have = new Set(appLines(doc)), lost = appLines(rest).filter(m => !have.has(m) && ![...have].some(x => x.startsWith(m + ' ')));
    if (lost.length) bad.push({ seed, log, lost });
  }
  assert.deepEqual(bad.slice(0, 3), [], `${bad.length} of 1500`);
});

test('Undo of a changed move takes back the line the change brought, the same from the list, right after, and on another device', () => {
  const before = act(emptyDoc(APP3.id), ['imp', 'F', true, 'i1'], 1000), changed = board(before, 'e4 e5 Nf3 Nc6 Bb5', 2000);
  const [row] = changes(changed, APP3.P, undefined, APP3);
  assert.equal(row.t, 'ans');
  const listed = undoChange(changed, row, APP3.P, APP3, 3000), now = revert(changed, before, 3000);
  for (const d of [listed, now, mergeOwn(listed, changed), mergeOwn(changed, listed), mergeOwn(now, changed)]) {
    assert.deepEqual(state(d), state(before));
    assert.deepEqual(changes(d, APP3.P, undefined, APP3).map(c => c.t), ['imp']);
  }
  // removed and brought back from the list: his own, and it stays
  const h = lineKey('e4 e5 Nf3 Nc6 Bb5');
  const own = act(act(changed, ['rm', h], 2500), ['back', h], 2600);
  assert.equal(undoChange(own, row, APP3.P, APP3, 3000).lines[h].off, false);
  // the same where the new move is not one of the app's
  const deep = board(emptyDoc(APP3.id), 'e4 e5 Nf3 Nc6 Bb5', 1000), [dr] = changes(deep, APP3.P, undefined, APP3);
  assert.deepEqual(state(undoChange(deep, dr, APP3.P, APP3, 2000)), state(emptyDoc(APP3.id)));
  const brought = act(act(deep, ['rm', h], 1500), ['back', h], 1600);
  assert.equal(undoChange(brought, dr, APP3.P, APP3, 2000).lines[h].off, false);
  // a line that was there before the change is not the change's
  const added = board(emptyDoc(APP3.id), 'e4 d5 exd5', 1000), again = record(added, { kind: 'change', pos: walkPiece({ moves: 'e4 d5' }).pos[0], san: 'e4', was: 'd4', m: 'e4 d5 exd5' }, 2000);
  assert.equal(again.lines[lineKey('e4 d5 exd5')].by, undefined);
});

test('random histories, also from older documents: Undo of a change just made gives back what was asked, in the list and right after', () => {
  const bad = [];
  let tried = 0;
  for (let seed = 1; seed <= 900; seed++) {
    const v = seed % 3, [doc, log, now] = history(seed, v ? (d, a, t) => older(d, a, t, v === 1) : act);
    for (const moves of HAND) {
      const p = propose([{ ...APP3, P: asked(doc) }], moves.split(' '), 'white');
      if (p?.kind !== 'change' || doc.ans[p.pos] && !doc.ans[p.pos].off) continue;
      const made = record(doc, p, now + 1000), want = JSON.stringify(state(doc));
      const listed = undoChange(made, { t: 'ans', k: p.pos }, APP3.P, APP3, now + 2000), right = revert(made, doc, now + 2000);
      tried++;
      const got = [listed, right, mergeOwn(made, listed), mergeOwn(listed, made), mergeOwn(made, right)].map(d => JSON.stringify(state(d)));
      if (got.some(g => g !== want)) bad.push({ seed, log, moves, want, got });
    }
  }
  assert.ok(tried > 500, `${tried}`);
  assert.deepEqual(bad.slice(0, 3), [], `${bad.length} of ${tried} differ`);
});

test('Undo of a change leaves standing another change made with the same line since', () => {
  const deep = board(emptyDoc(APP3.id), 'e4 e5 Nf3 Nc6 Bb5', 1000), [bb5] = changes(deep, APP3.P, undefined, APP3);
  const d4 = board(deep, 'd4 d5 c4', 2000), back = board(d4, 'e4 e5 Nf3 Nc6 Bb5', 3000);
  assert.ok(state(back).lines.includes('e4 e5 Nf3 Nc6 Bb5') && !state(back).lines.some(m => m.startsWith('d4')), 'he is back on 1.e4, on that line');
  const got = undoChange(back, bb5, APP3.P, APP3, 4000), now = state(got).lines;
  assert.ok(now.includes('e4 e5 Nf3 Nc6 Bc4') && !now.some(m => m.startsWith('d4') || m.includes('Bb5')), now.join(' | '));
  assert.deepEqual(changes(got, APP3.P, undefined, APP3).filter(c => c.t === 'ans').map(c => c.san), ['e4']);
});
