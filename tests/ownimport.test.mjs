// From a read PGN to lines of your own (js/ownimport.js, and what js/own.js and js/cards.js do with them). The files here are made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readPgnSync } from '../js/pgntree.js';
import { chaptersOf, linesOfChapter, planImport, bytesOf, MAX_LINES } from '../js/ownimport.js';
import { applyOwn, changes, undoChange, revert, record, propose, mergeOwn, setBase, emptyDoc, cleanName } from '../js/own.js';
import { buildRegistry, gradeGame, posKey, walkPiece } from '../js/cards.js';
import { Chess } from '../lib/chess.js';

const L = (id, moves, from = 0) => ({ id, name: id, group: 'G', requires: [], moves, from, why: {} });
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
  const mixed = chapters(game('1. e4 c6 (1. d4 d5) (1. c4 e5) 2. d4 d5') + game('1. e4 e5 2. Nf3 Nc6'));
  assert.deepEqual(mixed.map(c => c.color), ['b', 'b'], 'the second says nothing: as the first');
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
  assert.deepEqual(res.P.map(P => [P.group, P.name, P.from, P.requires]), [['Vienna', 'Main line', 0, []], ['Vienna', 'Against 2...Nf6', 3, []]]);
  assert.deepEqual([res.gone, res.cut], [['a', 'b'], []]);
});

test('with starter lines kept, the file replaces the app’s move where they differ, and says how many lines that stops', () => {
  const r = plan(game('1. e4 e5 2. Nc3 Nc6 3. Bc4'));
  assert.equal(r.replaced, 1, 'line a stops at 1.e4 e5: 2.Nc3 is not 2.Nf3');
  assert.deepEqual(lines(WHITE, r.writes.white), ['e4', 'e4 c6 d4 d5 e5', 'e4 e5 Nc3 Nc6 Bc4']);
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

test('starter lines: one tap back on, and off again', () => {
  const doc = plan(game('1. e4 e5 2. Nc3'), { startersOff: true }).writes.white;
  assert.deepEqual(lines(WHITE, setBase(doc, true, 2000)), ['e4', 'e4 c6 d4 d5 e5', 'e4 e5 Nc3']);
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
  assert.ok(!/[<>"'`&‮]/.test(P.group + P.name), P.group);
  assert.equal(cleanName('a'.repeat(100)).length, 60);
  // (also a name written into the document by anything else)
  const doc = { ...r.writes.white, lines: { x: { ...Object.values(r.writes.white.lines)[0], g: '<b>', n: '"' } } };
  assert.deepEqual([applied(WHITE, doc).P[0].group, applied(WHITE, doc).P[0].name], ['‹b›', '”']);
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

test('1,000 lines: the document stays well inside its 1 MiB; over 1,000 nothing is worked out', () => {
  const tail = m => { const c = new Chess(); for (const s of m.split(' ')) c.move(s); c.move(c.moves().sort()[0]); return m + ' ' + c.history().at(-1); };
  const all = manyLines(MAX_LINES + 1).map(tail);
  assert.equal(all.length, MAX_LINES + 1);
  const chapter = (ms, n) => ms.map((m, i) => game(m, { Event: `S: A chapter with quite a long name, number ${n}-${i}`, Orientation: 'white' })).join('');
  const t0 = Date.now();
  const r = plan(chapter(all.slice(0, MAX_LINES), 1), { startersOff: true, now: 1.8e12, imp: 'imabc123' });
  assert.ok(r.lines > MAX_LINES - 20 && r.lines <= MAX_LINES, String(r.lines)); // (a few meet in one position by two move orders)
  const size = bytesOf(r.writes.white);
  console.log(`# 1,000 lines: ${size} bytes, planned in ${Date.now() - t0} ms`);
  assert.ok(size < 500 * 1024, String(size));
  const over = plan(chapter(all, 2), { startersOff: true });
  assert.deepEqual([over.over, over.writes, over.lines], [MAX_LINES + 1, {}, 0]);
});

test('two devices importing different files keep both', () => {
  const a = plan(game('1. e4 e5 2. Nc3'), { startersOff: true, imp: 'a', now: 100 }).writes.white;
  const b = plan(game('1. e4 c6 2. c4'), { startersOff: true, imp: 'b', now: 200 }).writes.white;
  assert.deepEqual(lines(WHITE, mergeOwn(a, b)).sort(), ['e4 c6 c4', 'e4 e5 Nc3']);
  assert.deepEqual(lines(WHITE, mergeOwn(b, a)).sort(), ['e4 c6 c4', 'e4 e5 Nc3']);
});
