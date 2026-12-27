// Your own openings (js/own.js): a move changed or a line added from the board, what the lines are after it, Undo, and two devices.
// The lines here are made up for the tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setOpenings, addedToLearn, applyOwn, propose, record, removeLine, revert, undoChange, changes, mergeOwn, emptyDoc, isEmpty, lineKey, leadsTo, stops } from '../js/own.js';
import { buildRegistry, walkPiece, learnedMark, ensureCards } from '../js/cards.js';
import { WPIECES, WORDER } from '../js/white.js';
import { readFileSync } from 'node:fs';

const OPENINGS = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url), 'utf8'));

const L = (id, moves, from, requires = [], more = {}) => ({ id, name: id, group: 'G', requires, moves, from, why: {}, ...more });
const BASE = [
  L('a', 'e4 e5 Nf3 Nc6 Bc4', 0, [], { why: { e4: 'Centre.', Bc4: 'The bishop.' } }),
  L('b', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O', 5, ['a'], { why: { c3: 'For d4.', d3: 'Holds e4.', 'O-O': 'Castle.' }, quiz: { q: '?' }, plan: { text: 'd4 next' }, trap: 'x' }),
  L('c', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6', 11, ['b'], { plan: { text: 'h3' } }),
  L('d', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 5, ['a']),
];
const TREE = { key: 'white', side: 'w', skip: 0 };
const run = (doc, base = BASE, order) => applyOwn(base, order, doc, TREE);
const trees = P => [{ ...TREE, P }];
const moves = P => Object.fromEntries(P.map(x => [x.id, x.moves]));
const cardsIn = P => new Set([...buildRegistry({ key: 'white', side: 'w', P }).cards.values()].map(c => c.pos + ' ' + c.san));
// the change from the board: the path, written into the document
const make = (doc, path, now, P = null) => { const p = propose(trees(P || (run(doc) || { P: BASE }).P), path.split(' ')); return p && { p, doc: record(doc, p, now) }; };

test('a document with nothing in it changes nothing', () => {
  assert.equal(run(null), null);
  assert.equal(run(emptyDoc('own-white')), null);
  assert.equal(run({ ...emptyDoc('own-white'), ans: { x: { san: 'h3', at: 1, off: true } }, lines: { y: { m: 'e4', at: 1, off: true } } }), null);
  assert.ok(isEmpty(emptyDoc('own-white')));
});

test('a path the lines already play has nothing to offer', () => {
  assert.equal(propose(trees(BASE), 'e4 e5 Nf3 Nc6 Bc4'.split(' ')), null);
  assert.equal(propose(trees(BASE), 'e4 e5 Nf3 Nc6 Bc4 Bc5'.split(' ')), null, 'his move alone is no line');
  assert.equal(propose(trees(BASE), []), null);
});

test('a changed move: lines with the old move stop before it, the new line is kept, and nothing written for the old move stays', () => {
  const { p, doc } = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3', 10);
  assert.equal(p.kind, 'change');
  assert.deepEqual([p.ply, p.san, p.was, p.stop], [6, 'O-O', 'c3', ['b', 'c']]);
  const r = run(doc);
  // b and c stop before c3; neither has a move of its own left, so both are gone
  assert.deepEqual(r.gone, ['b', 'c']);
  assert.deepEqual(Object.values(moves(r.P)), ['e4 e5 Nf3 Nc6 Bc4', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3']);
  const own = r.P[2];
  assert.equal(own.id, 'own-white-' + lineKey(own.moves));
  assert.deepEqual([own.name, own.group, own.requires, own.from], ['With 4.O-O', 'G', [], 5]);
  assert.ok(!own.quiz && !own.plan && !own.trap);
  assert.deepEqual(own.why, { e4: 'Centre.', Bc4: 'The bishop.' }, 'the built-in sentences of built-in moves only (not c3\'s line\'s O-O or d3)');
  assert.equal(r.P[0], BASE[0], 'an untouched line is the same object');
  assert.ok(![...cardsIn(r.P)].some(k => / c3$/.test(k)), 'the replaced move is in no card');
});

test('a line that keeps moves of its own ends before the replaced one, without quiz, plan or trap', () => {
  // (the new line reaches the position by another order of moves, so no line of his plays the start of the cut one)
  const { p, doc } = make(emptyDoc('own-white'), 'e4 Nc6 Nf3 e5 Bc4 Bc5 c3 Nf6 d4', 10);
  assert.deepEqual([p.kind, p.was, p.stop], ['change', 'd3', ['b', 'c']]);
  const r = run(doc), b = r.P.find(x => x.id === 'b');
  assert.deepEqual(r.cut, ['b']);
  assert.deepEqual(r.gone, ['c']);
  assert.equal(b.moves, 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 'it ends on his move');
  assert.ok(b.cut && !('quiz' in b) && !('plan' in b) && !('trap' in b));
  assert.deepEqual(b.why, { c3: 'For d4.' });
  assert.equal(BASE[1].moves.split(' ').length, 11, 'the base is not touched');
});

test('a cut line that another line plays in full is not listed on its own, and Undo brings it back', () => {
  const { doc } = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4', 10);
  const r = run(doc);
  assert.deepEqual([r.cut, [...r.gone].sort()], [[], ['b', 'c']]);
  assert.ok(!r.P.some(x => x.id === 'b'));
  assert.equal(run(undoChange(doc, changes(doc, BASE, undefined, TREE)[0], BASE, TREE, 20)), null, 'the lines are the app\'s again, name and all');
});

test('lines cut at the same place are listed once, under a name with no move they lost', () => {
  const base = [L('x', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', 0, [], { name: '3...Bc5: 4.c3' }), L('y', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 0, [], { name: '3...Nf6: 4.d3' })];
  setOpenings(OPENINGS);
  try {
    const r = run(make(emptyDoc('own-white'), 'e4 Nc6 Nf3 e5 d4', 10, base).doc, base);
    const cut = r.P.filter(x => x.cut);
    assert.deepEqual(cut.map(x => x.moves), ['e4 e5 Nf3']);
    assert.ok(!/c3|d3|Bc5|Nf6|Bc4/.test(cut[0].name), cut[0].name);
    assert.equal(new Set(r.P.map(x => x.name)).size, r.P.length, 'no two lines under one name');
  } finally { setOpenings(null); }
});

test('3.exd5 in the French: the Advance lines are not listed under their old names', () => {
  const { doc } = make(emptyDoc('own-white'), 'e4 e6 d4 d5 exd5 exd5 Nf3', 10, WPIECES);
  setOpenings(OPENINGS);
  try {
    const r = run(doc, WPIECES, WORDER), french = r.P.filter(x => x.moves.startsWith('e4 e6 d4 d5 '));
    assert.deepEqual(french.map(x => [x.moves, x.name, x.group]), [['e4 e6 d4 d5 exd5 exd5 Nf3', 'French: 2...d5 3.exd5', 'Against the French (1...e6)']]);
    // only moves that are still asked have a card, so only they can be due
    assert.ok(![...cardsIn(r.P)].some(k => / e5$/.test(k) && k.startsWith(walkPiece({ moves: 'e4 e6 d4 d5' }).pos[4])));
    assert.equal(run(undoChange(doc, changes(doc, WPIECES, WORDER, TREE)[0], WPIECES, TREE, 20), WPIECES, WORDER), null);
  } finally { setOpenings(null); }
});

test('the answer belongs to the position, whatever order reaches it', () => {
  const base = [L('x', 'd4 Nf6 c4 e6 Nc3 Bb4 e3', 0), L('y', 'c4 e6 d4 Nf6 Nc3 Bb4 Qc2', 0)];
  const p = propose(trees(base), 'd4 Nf6 c4 e6 Nc3 Bb4 Nf3'.split(' '));
  assert.equal(p.kind, 'change');
  // y reaches the same position by another order and has another move there: it stops too
  assert.deepEqual(p.stop.sort(), ['x', 'y']);
  const r = applyOwn(base, undefined, record(emptyDoc('own-white'), p, 5), TREE);
  assert.deepEqual(moves(r.P).y, 'c4 e6 d4 Nf6 Nc3');
});

test('a new move that leads back into a known line follows what he plays there', () => {
  const base = [L('x', 'd4 Nf6 c4 e6 Nf3 d5 Nc3', 0), L('y', 'd4 d5 Nf3 e6 c4 Nf6 g3', 0)];
  const q = propose(trees(base), 'd4 d5 Nf3 e6 c4 Nf6 Nc3'.split(' '));
  assert.equal(q, null, 'a move he plays in this position through another line is already his');
  const later = propose(trees(base), 'd4 Nf6 Nf3 e6 c4 d5 e3'.split(' '));
  // 1.d4 Nf6: x plays c4 there, so 2.Nf3 changes it. The board then reaches a position of y, where he plays g3: the line ends before e3
  assert.deepEqual([later.kind, later.ply, later.was, later.m], ['change', 2, 'c4', 'd4 Nf6 Nf3 e6 c4']);
});

test('a line for moves the lines have no answer for is added, and counts what stops: nothing', () => {
  const { p, doc } = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O', 10);
  assert.deepEqual([p.kind, p.ply, p.san, p.stop.length], ['add', 8, 'O-O', 0]);
  const r = run(doc), own = r.P.at(-1);
  assert.equal(own.moves, 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O', 'the opponent\'s last move is cut');
  assert.equal(own.from, 7);
  assert.deepEqual(r.gone.concat(r.cut), []);
  assert.deepEqual(r.P.slice(0, 4), BASE);
});

test('the order keeps what is left and adds his lines at the end; a line needing a gone one needs what that one needed', () => {
  const base = [...BASE, L('e', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 5, ['b'])];
  const p = propose(trees(base), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'.split(' ')), doc = record(emptyDoc('own-white'), p, 3);
  const r = applyOwn(base, ['e', 'c', 'a'], doc, TREE);
  assert.deepEqual(r.order, ['a', 'own-white-' + lineKey('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O')]);
  const q = propose(trees(base), 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4'.split(' '));
  const s = applyOwn([...base, L('f', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 5, ['c'])], undefined, record(emptyDoc('own-white'), q, 3), TREE);
  assert.deepEqual(s.P.find(x => x.id === 'f').requires, ['a'], 'c and b are gone (his line plays all of them), so f needs what they needed');
});

test('a second change of the same move, and Undo from the list, one step at a time', () => {
  const one = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 10).doc;
  const two = make(one, 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 20).doc;
  assert.deepEqual(run(two).P.map(x => x.moves.split(' ')[6]).filter(Boolean), ['d3', 'd3'], 'the built-in d-line and his d3 line');
  const list = changes(two, BASE, undefined, TREE);
  assert.deepEqual(list.map(x => [x.t, x.san, x.was, x.ply]), [['ans', 'd3', 'O-O', 6]]);
  const back = undoChange(two, list[0], BASE, TREE, 30);
  assert.deepEqual(changes(back, BASE, undefined, TREE).map(x => [x.san, x.was]), [['O-O', 'c3']]);
  assert.deepEqual(run(back).P.map(x => x.moves), ['e4 e5 Nf3 Nc6 Bc4', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O']);
  const none = undoChange(back, changes(back, BASE, undefined, TREE)[0], BASE, TREE, 40);
  assert.equal(run(none), null, 'all of it undone: the lines are the built-in ones again');
  assert.deepEqual(changes(none, BASE, undefined, TREE), []);
});

test('Undo of a change takes the lines only it held up', () => {
  const one = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 10).doc;
  const two = make(one, 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 Re1', 20);
  assert.equal(two.p.kind, 'add');
  const ans = changes(two.doc, BASE, undefined, TREE).find(x => x.t === 'ans');
  assert.equal(run(undoChange(two.doc, ans, BASE, TREE, 30)), null);
});

test('Undo right after a write restores what was there', () => {
  const before = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 10).doc;
  const after = make(before, 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 20).doc;
  const back = revert(after, before, 21);
  assert.deepEqual(run(back).P.map(x => x.moves), run(before).P.map(x => x.moves));
  assert.equal(run(revert(before, emptyDoc('own-white'), 22)), null);
  // the restored entry is later than the one it replaces, even with a slow clock
  const slow = revert(after, before, 1);
  assert.deepEqual(run(mergeOwn(after, slow)).P.map(x => x.moves), run(before).P.map(x => x.moves));
});

test('a removed line: the answer it held up says nothing, so the built-in move is his again; it can be brought back', () => {
  const { doc } = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 10);
  const own = run(doc).P.at(-1), gone = removeLine(doc, own.own, 20);
  assert.equal(run(gone).P.length, BASE.length);
  assert.deepEqual(moves(run(gone).P), moves(BASE));
  const list = changes(gone, BASE, undefined, TREE);
  assert.deepEqual(list.map(x => [x.t, x.removed]), [['line', true]]);
  const again = undoChange(gone, list[0], BASE, TREE, 30);
  assert.deepEqual(run(again).P.map(x => x.moves), run(doc).P.map(x => x.moves));
});

test('two devices: both changes stay, the later write of one move wins, and the order of merging does not matter', () => {
  const start = emptyDoc('own-white');
  const a = make(start, 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 10).doc, b = make(start, 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 11).doc;
  const m = mergeOwn(a, b);
  assert.deepEqual(changes(m, BASE, undefined, TREE).map(x => x.san), ['Ng5', 'O-O']);
  assert.deepEqual(mergeOwn(b, a), m);
  assert.equal(mergeOwn(m, a), m, 'a side that has everything comes back as it is');
  assert.equal(mergeOwn(a, m), m);
  assert.equal(mergeOwn(a, a), a);
  // the same move changed on both: the later one, on both devices
  const c = make(start, 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 12).doc;
  for (const x of [mergeOwn(a, c), mergeOwn(c, a)]) assert.deepEqual(changes(x, BASE, undefined, TREE).map(y => y.san), ['d3']);
  assert.ok(run(mergeOwn(a, c)).P.every(P => P.moves.split(' ')[6] !== 'O-O'), 'the losing line is not asked');
  // written at the same moment: the same winner on both
  const d = make(start, 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3', 10).doc;
  assert.deepEqual(mergeOwn(a, d), mergeOwn(d, a));
});

test('a document this version cannot read in full does not break the lines', () => {
  const doc = { ...emptyDoc('own-white'), lines: { bad: { m: 'e4 e5 Qh8', at: 1 }, worse: { at: 2 }, nil: null } };
  const r = run(doc);
  assert.deepEqual(r.P, BASE);
});

test('a gambit\'s first moves are not its own to change', () => {
  const P = [L('g', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 6)], tree = { key: 'evans', side: 'w', skip: 6, gambit: true };
  const p = propose([{ ...TREE, P: BASE }, { ...tree, P }], 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3'.split(' '), 'evans');
  assert.deepEqual([p.kind, p.key, p.ply], ['add', 'evans', 8]);
  const q = propose([{ ...TREE, P: BASE }, { ...tree, P }], 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3'.split(' '), 'evans');
  assert.deepEqual([q.kind, q.key, q.was], ['change', 'white', 'c3'], 'the repertoire\'s move is the one replaced');
});

test('on the real White tree: one changed move leaves every other card as it was', () => {
  const P0 = WPIECES, path = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3'.split(' ');
  const p = propose(trees(P0), path), doc = record(emptyDoc('own-white'), p, 1);
  const r = applyOwn(P0, WORDER, doc, TREE);
  assert.equal(p.kind, 'change');
  const before = cardsIn(P0), after = cardsIn(r.P), pos = walkPiece(r.P.at(-1)).pos[6];
  assert.ok(after.has(pos + ' d3') && !after.has(pos + ' ' + p.was));
  for (const k of after) assert.ok(k === pos + ' d3' || before.has(k), k);
  const ids = new Set(r.P.map(x => x.id));
  assert.ok(r.P.every(x => x.requires.every(id => ids.has(id))), 'no line needs a line that is gone');
  assert.ok(r.order.every(id => ids.has(id)));
  assert.equal(applyOwn(P0, WORDER, doc, TREE), r, 'the same lines and document give the same list');
});

test('a kept move\'s sentence that names a move no longer played goes with it; one about moves still there stays', () => {
  const base = [L('s', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O', 0, [], { why: { Nf3: 'Hits the pawn on e5.', Bc4: 'It makes room for O-O.', c3: 'Then d3 holds e4.' } })];
  const { doc } = make(emptyDoc('own-white'), 'e4 Nc6 Nf3 e5 Bc4 Bc5 c3 Nf6 d4', 10, base); // (by another order of moves, so the cut line stays listed)
  const s = run(doc, base).P.find(P => P.id === 's');
  assert.equal(s.moves, 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3');
  assert.deepEqual(s.why, { Nf3: 'Hits the pawn on e5.' });
});

// his moves in each position of these lines
const twice = P => { const at = new Map(); for (const x of P) { const m = x.moves.split(' '), w = walkPiece(x); for (let i = 0; i < m.length; i += 2) (at.get(w.pos[i]) || at.set(w.pos[i], new Set()).get(w.pos[i])).add(m[i]); } return [...at.values()].filter(s => s.size > 1).map(s => [...s].sort().join('|')); };
const E0 = emptyDoc('own-white');

test('one position never has two of his moves: a line removed after two changes, two devices, a removal taken back', () => {
  assert.deepEqual(twice(BASE), []);
  // changed twice, then the second line removed: the built-in move again, not the first change beside it
  const two = make(make(E0, 'e4 e5 Nf3 Nc6 d4', 1).doc, 'e4 e5 Nf3 Nc6 Bb5', 2).doc;
  const gone = removeLine(two, run(two).P.find(x => x.own).own, 3);
  assert.deepEqual(moves(run(gone).P), moves(BASE));
  // two devices change the same move; after merging, the later one is undone
  const a = make(E0, 'e4 e5 Nf3 Nc6 d4', 1).doc, b = make(E0, 'e4 e5 Nf3 Nc6 Bb5', 2).doc, both = mergeOwn(a, b);
  assert.deepEqual(twice(run(both).P), []);
  assert.ok(run(both).P.some(x => x.moves === 'e4 e5 Nf3 Nc6 Bb5') && !run(both).P.some(x => x.moves.includes('d4')));
  const back = undoChange(both, changes(both, BASE, undefined, TREE).find(x => x.t === 'ans'), BASE, TREE, 3);
  assert.deepEqual(moves(run(back).P), moves(BASE));
  // two devices add different moves where his lines have none: the later one is in force, on both
  const c = make(E0, 'e4 e5 Nf3 h5 d4', 1).doc, d = make(E0, 'e4 e5 Nf3 h5 Bc4', 2).doc;
  for (const doc of [mergeOwn(c, d), mergeOwn(d, c)]) assert.deepEqual(run(doc).P.filter(x => x.own).map(x => x.moves), ['e4 e5 Nf3 h5 Bc4']);
  // added, removed, another added, the removal taken back: the line taken back is the later word
  const one = make(E0, 'e4 e5 Nf3 h5 d4', 1).doc, out = removeLine(one, lineKey('e4 e5 Nf3 h5 d4'), 2), other = make(out, 'e4 e5 Nf3 h5 Bc4', 3).doc;
  const taken = undoChange(other, changes(other, BASE, undefined, TREE).find(x => x.removed), BASE, TREE, 4);
  assert.deepEqual(run(taken).P.filter(x => x.own).map(x => x.moves), ['e4 e5 Nf3 h5 d4']);
});

test('changing a move back to the built-in one brings its lines back, and the new line follows them', () => {
  const there = make(E0, 'e4 e5 Nf3 Nc6 Bb5', 1).doc, back = make(there, 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5', 2).doc;
  assert.deepEqual(moves(run(back).P), moves(BASE));
});

test('a line learned while a change had cut it short is not learned once it is whole again', () => {
  const deck = { 'k-b': { id: 'k-b', learnedAt: 1, n: 7 }, 'k-c': { id: 'k-c', learnedAt: 1 } }, b = BASE[1];
  assert.equal(learnedMark(deck, b), undefined);
  assert.equal(learnedMark(deck, { ...b, moves: b.moves.split(' ').slice(0, 7).join(' ') }), deck['k-b']);
  assert.equal(learnedMark(deck, BASE[2]), deck['k-c']);
  assert.equal(learnedMark(deck, BASE[0]), undefined);
  const cards = { white: {} };
  const r = ensureCards({ trees: [{ key: 'white', side: 'w', P: [b], reg: buildRegistry({ key: 'white', side: 'w', P: [b] }) }], deck, cards, cardsV: 1, today: '2026-01-02', now: 5 });
  assert.deepEqual([r.created, cards.white], [0, {}], 'no card for a move he was never taught');
});

test('a gambit is his while his lines still play its first moves', () => {
  const G = { key: 'evans', side: 'w', skip: 6, gambit: true, P: [L('g', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 6)] }, W = { ...TREE, P: BASE };
  assert.equal(leadsTo(W, G), true);
  const p = propose([W, G], 'e4 e5 Nf3 Nc6 Bb5'.split(' ')), after = { ...TREE, P: run(record(E0, p, 1)).P };
  assert.equal(leadsTo(after, G), false);
  const q = propose([W, G], 'e4 e5 Nf3 Nc6 Bc4 Nf6 O-O'.split(' '));
  assert.equal(leadsTo({ ...TREE, P: run(record(E0, q, 1)).P }, G), true);
});

// What the sheet announces (stops) against what really goes: every line with a move of his that no line plays afterwards.
const GAMBIT = { key: 'evans', side: 'w', skip: 6, gambit: true, P: [L('g', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 6)] };
const onTrees = (white, docs, other = GAMBIT) => [{ ...TREE, P: white }, other].map(T => ({ ...T, P: (docs[T.key] && applyOwn(T.P, T.order, docs[T.key], T)?.P) || T.P }));

test('a change also stops a line of his own that the new line takes the place of', () => {
  const white = [L('w', 'e4 Nc6 Bc4 e5 Nf3 Bc5 c3', 0)];
  const other = { key: 'najdorf', side: 'w', skip: 0, P: [L('n', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', 0)] };
  const first = propose([{ ...TREE, P: white }], 'e4 e5 Nf3 Nc6 d3'.split(' '));
  const docs = { white: record(E0, first, 1) };
  const p = propose(onTrees(white, docs, other), 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'.split(' '), 'white');
  assert.deepEqual([p.kind, p.was, p.stop], ['change', 'c3', ['w']]);
  assert.deepEqual(stops([{ ...TREE, P: white }, other], docs, p, 2).sort(), [`own-white-${lineKey(first.m)}`, 'w']);
});

test('a line added where White had none ends a gambit, and that is announced too', () => {
  const white = [L('w', 'e4 c6 d4', 0)];
  const p = propose(onTrees(white, {}), 'e4 e5 Nf3 Nc6 d4'.split(' '), 'white');
  assert.deepEqual([p.kind, p.stop], ['add', []]);
  assert.deepEqual(stops([{ ...TREE, P: white }, GAMBIT], {}, p, 1), ['g']);
});

test('nothing is announced for a line that stops no other', () => {
  const p = propose([{ ...TREE, P: BASE }, GAMBIT], 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Qe7 d4'.split(' '), 'white');
  assert.deepEqual([p.kind, stops([{ ...TREE, P: BASE }, GAMBIT], {}, p, 1)], ['add', []]);
  const q = propose([{ ...TREE, P: BASE }, GAMBIT], 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O'.split(' '), 'white');
  assert.deepEqual(stops([{ ...TREE, P: BASE }, GAMBIT], {}, q, 1).sort(), [...q.stop].sort());
});

// A path that comes back to a position and plays another move the second time: one position has one move, so the change is for the position.
test('a move changed after the position was repeated is really saved, as the move of that position', () => {
  const base = [L('r', 'e4 e5 Nf3 Nc6 Ng1 Nb8 Nf3', 0)];
  const { p, doc } = make(emptyDoc('own-white'), 'e4 e5 Nf3 Nc6 Ng1 Nb8 d4 exd4 Qxd4', 1, base);
  assert.deepEqual([p.kind, p.ply, p.san, p.was, p.m], ['change', 2, 'd4', 'Nf3', 'e4 e5 d4 exd4 Qxd4']);
  const r = run(doc, base);
  assert.ok(r, 'the lines changed');
  assert.ok(Object.values(moves(r.P)).includes('e4 e5 d4 exd4 Qxd4'));
  assert.deepEqual([...r.ans.values()], ['d4']);
  assert.deepEqual(stops([{ ...TREE, P: base }], {}, p, 2), ['r']);
  // the same position twice with the same move again is nothing new
  assert.equal(propose(trees(base), 'e4 e5 Nf3 Nc6 Ng1 Nb8 Nf3'.split(' ')), null);
});

// Every offer, on paths that go back and forth: once written, the move it names is played in the position it names.
test('whatever the path, an offered change or line is in the lines after it is written', () => {
  const base = [L('r', 'e4 e5 Nf3 Nc6 Ng1 Nb8 Nf3', 0), L('s', 'e4 e5 Nf3 Nf6 Ng1 Ng8 Nf3 Nc6 Bc4', 0)];
  const paths = [
    'e4 e5 Nf3 Nc6 Ng1 Nb8 d4', 'e4 e5 Nf3 Nf6 Ng1 Ng8 Bc4', 'e4 e5 Nf3 Nc6 Ng1 Nb8 Nf3 Nc6 Ng1 Nb8 Nc3',
    'e4 e5 Nf3 Nc6 Ng1 Nb8 Nc3 Nc6 Nb1 Nb8 d4', 'e4 e5 Nf3 Nc6 Nc3 Nb8 Nb1', 'Nf3 Nf6 Ng1 Ng8 e4', 'e4 Nf6 Nf3 Ng8 Ng1 Nf6 d3',
  ];
  let offered = 0;
  for (const path of paths) {
    const got = make(emptyDoc('own-white'), path, 1, base);
    if (!got) continue;
    offered++;
    const r = run(got.doc, base), P = r ? r.P : base;
    const played = P.some(x => { const m = x.moves.split(' '), { pos } = walkPiece(x); return m.some((san, i) => san === got.p.san && pos[i] === got.p.pos); });
    assert.ok(played, `${path}: ${got.p.san} is not in the lines`);
  }
  assert.ok(offered >= 5, `only ${offered} offers`);
});
