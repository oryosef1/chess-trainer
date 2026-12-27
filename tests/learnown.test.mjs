// Learning a large import well (js/learnown.js): which of his lines comes next, the chapter as the goal, the notes of his file (hostile text
// too), the engine's word on a weak move, and what is kept so that nothing is looked at twice. Made-up lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveKey, byMeet, chapterGoal, playedUpTo, plainNote, notesFor, addNotes, isNoteDocOf, dropNotes, noteMap, seenId, checkMove, toCheck,
  movesOfLines, lateWarn, checkEach, freshNotes, NOTE_DOC, NOTES_MAX } from '../js/learnown.js';
import { readPgnSync } from '../js/pgntree.js';
import { chaptersOf } from '../js/ownimport.js';
import { mergeOwn, isOwnDoc } from '../js/own.js';
import { walkPiece, buildRegistry } from '../js/cards.js';
import { goalHtml } from '../js/openui.js';
import { knownMoves, newPlies } from '../js/openfair.js';
import { uciToSan } from '../js/core.js';

const L = (id, moves, more = {}) => ({ id, name: id, group: 'Chapter 1', requires: [], moves, from: 0, why: {}, own: id, ...more });
const posAt = (moves, n) => walkPiece(L('x', moves)).pos[n];

test('order: the line he will meet most comes first, by the first reply in which they differ; none met or a tie: as in the file', () => {
  const a = L('a', 'e4 e5 Nf3 Nc6 Bc4'), b = L('b', 'e4 c5 Nf3 d6 d4'), c = L('c', 'e4 c6 d4 d5 e5'), d = L('d', 'e4 e5 Nf3 Nf6 Nxe5');
  const lines = [a, b, c, d], ids = x => x.map(P => P.id);
  assert.deepEqual(ids(byMeet(lines, 'w', 0, new Map())), ['a', 'b', 'c', 'd'], 'no games: the file');
  const reach = new Map([[posAt(a.moves, 2), 3], [posAt(b.moves, 2), 9], [posAt(d.moves, 2), 3], [posAt(d.moves, 4), 2], [posAt(a.moves, 4), 1]]);
  assert.deepEqual(ids(byMeet(lines, 'w', 0, reach)), ['b', 'd', 'a', 'c'], '1...c5 most; in 1...e5 then the reply to 2.Nf3 he met more');
  assert.deepEqual(ids(lines), ['a', 'b', 'c', 'd'], 'the list given is left alone');
});

test('the goal is the chapter: how many of its lines are learned, never the whole import', () => {
  const lines = [L('a', 'e4 e5'), L('b', 'e4 c5'), L('c', 'e4 c6'), L('d', 'e4 d5', { group: 'Chapter 2' }), L('e', 'e4 d6', { own: undefined })];
  const learned = P => P.id === 'a' || P.id === 'e';
  assert.deepEqual(chapterGoal(lines[1], lines, learned), { name: 'Chapter 1', n: 1, total: 3 });
  assert.equal(chapterGoal(lines[3], lines, learned), null, 'a chapter of one line says nothing');
  assert.equal(chapterGoal(lines[4], lines, learned), null, 'not his line');
  // the same chapter name from another file is another chapter
  assert.deepEqual(chapterGoal(lines[1], lines, learned, P => (P.id === 'c' ? 'i2' : 'i1')), { name: 'Chapter 1', n: 1, total: 2 });
});

test('the goal goes by the chapter of the file, or by the group of the app the line is listed in', () => {
  // the file's chapter, though its lines stand in two groups of the app
  const app = { group: 'Against the French', appGroup: true };
  const ch = [L('a', 'e4 e6', { ...app, ch: 'The exchange' }), L('b', 'e4 c6', { group: 'Against the Caro-Kann', appGroup: true, ch: 'The exchange' }), L('c', 'e4 d5', app)];
  assert.deepEqual(chapterGoal(ch[0], ch, P => P.id === 'b'), { name: 'The exchange', n: 1, total: 2 });
  // no chapter: the group of the app, counted as the page lists it (the app's lines of it too)
  const list = [L('x', 'e4 e6 d4', app), L('y', 'e4 e6 d3', { ...app, own: undefined }), L('z', 'e4 e6 c4', { ...app, own: undefined })];
  assert.deepEqual(chapterGoal(list[0], list, P => P.id === 'y'), { name: 'Against the French', app: true, n: 1, total: 3 });
  assert.match(goalHtml({ name: 'Against the French', app: true, n: 1, total: 3 }), /^<span>Against/, "the app's words are translated");
  assert.match(goalHtml({ name: 'My study', n: 1, total: 3 }), /^<span data-notr/, "the file's are not");
});

test('"You played this in N games": his games of that colour that reached the position and made the move', () => {
  const games = [{ color: 'w', san: ['e4', 'e5', 'Nf3'] }, { color: 'w', san: ['e4', 'c5'] }, { color: 'b', san: ['e4', 'e5', 'Nf3'] }, { color: 'w', san: ['e4'] }, { color: 'w' }];
  const moves = ['e4', 'e5', 'Nf3'];
  assert.equal(playedUpTo(games, 'w', moves, 1), 3);
  assert.equal(playedUpTo(games, 'w', moves, 3), 1);
});

const PGN = `[Event "Course: Italian"]
[White "?"]
[Black "?"]

1. e4 {[%eval 0.3] [%clk 0:01:00] King's pawn first. [%csl Gd4][%cal Ge2e4]} e5 2. Nf3 {<img src=x onerror=alert(1)> Attack e5.}
Nc6 3. Bc4 { line one
line two ‮gnp.exe\u0000 } (3. Bb5 {Spanish.} a6) 3... Bc5 {[%eval -0.1]} *`;
const chapters = text => chaptersOf(readPgnSync(text).games);
const PIECES = [L('p', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3')];
const at = (n, san) => moveKey(posAt(PIECES[0].moves, n), san);

test('notes: bound to the position and move, as plain one-line text without engine marks; only for moves the lines play', () => {
  const notes = notesFor(chapters(PGN), PIECES);
  assert.equal(notes.get(at(0, 'e4')), "King's pawn first.");
  assert.equal(notes.get(at(2, 'Nf3')), '<img src=x onerror=alert(1)> Attack e5.', 'kept as written: the page shows it as text');
  assert.equal(notes.get(at(4, 'Bc4')), 'line one line two gnp.exe', 'one line, nothing that turns the writing round');
  assert.equal(notes.size, 3, '3.Bb5 is in none of his lines, and a note of engine marks alone is none');
  assert.equal(plainNote('  a\tb‏⁦c  '), 'a b c');
  assert.equal(plainNote('x'.repeat(5000)).length, 2000);
  const off = chapters(PGN); off[0].on = false;
  assert.equal(notesFor(off, PIECES).size, 0, 'a chapter he did not choose');
});

test('notes of a course with one line a game: a later line adds its words to a move an earlier one has', () => {
  const game = (title, moves) => `[Event "Course"]\n[White "Openers"]\n[Black "${title}"]\n\n${moves} *\n\n`;
  const notes = notesFor(chapters(game('one', '1. e4 e5 2. Nf3 {Develop.} Nc6 3. Bc4') + game('two', '1. e4 e5 2. Nf3 {Hit e5.} Nc6 3. Bc4 Bc5 4. c3')), PIECES);
  assert.equal(notes.get(at(2, 'Nf3')), 'Develop. Hit e5.');
});

test('note documents: up to 300 KB each and 900 KB in all, the rest counted; the same words are not kept twice', () => {
  const notes = new Map(Array.from({ length: 600 }, (_, i) => [`k${i}.z`, `${i} ` + 'ש'.repeat(1200)]));
  const { writes, left } = addNotes([], 'own-white', notes, 'i1', 100);
  assert.deepEqual(writes.map(d => d.id), writes.map((_, i) => `own-white-c${i + 1}`));
  assert.ok(writes.length >= 3);
  for (const d of writes) { assert.ok(Buffer.byteLength(JSON.stringify(d)) <= NOTE_DOC + 200, d.id); assert.equal(d.kind, 'ownnote'); assert.ok(isOwnDoc(d)); }
  const kept = writes.reduce((a, d) => a + Object.keys(d.notes).length, 0);
  assert.equal(kept + left, 600);
  assert.ok(left > 0 && writes.reduce((a, d) => a + Buffer.byteLength(JSON.stringify(d)), 0) <= NOTES_MAX + 1000);
  const again = addNotes(writes, 'own-white', new Map([['k0.z', notes.get('k0.z')]]), 'i2', 200);
  assert.deepEqual([again.added, again.left, Object.values(again.writes[0].notes)[0].by], [[], 0, ['i1', 'i2']], 'words kept once, both imports');
  assert.ok(writes.every(isNoteDocOf('own-white')));
  assert.ok(!isNoteDocOf('own-white')({ id: 'own-white-s-c1', kind: 'ownnote' }), 'the starter version has its own');
  assert.ok(isNoteDocOf('own-white-s')({ id: 'own-white-s-c1', kind: 'ownnote' }));
});

test('Undo of an import takes its notes and their text, another import stays; two devices keep both and a removal', () => {
  const one = addNotes([], 'own-white', new Map([['a.b', 'first']]), 'i1', 100).writes;
  const two = addNotes(one, 'own-white', new Map([['a.b', 'second'], ['c.d', 'other']]), 'i2', 200).writes;
  assert.equal(noteMap(two).get('a.b'), 'first second');
  const gone = dropNotes(two, 'i2', 300);
  assert.deepEqual([...noteMap(gone)], [['a.b', 'first']]);
  assert.ok(!JSON.stringify(gone).includes('second') && !JSON.stringify(gone).includes('other'));
  assert.deepEqual(dropNotes(gone, 'i2', 400, 'own-white'), []);
  // the other device still holds the document as it was before the Undo, with a note of its own on top
  const there = addNotes(two, 'own-white', new Map([['e.f', 'theirs']]), 'i3', 250).writes[0];
  const merged = mergeOwn(gone[0], there);
  assert.deepEqual([...noteMap([merged])].sort(), [['a.b', 'first'], ['e.f', 'theirs']]);
});

// the engine's answer: its best move, and the winning chances of a line are what the stub says
const engine = (best, win) => ({ search: async fen => ({ l: [{ pv: [best(fen)], w: win(fen) }] }), uciToSan, winFor: line => line.w });
const fensOf = moves => { const { fen } = walkPiece(L('x', moves)); return fen; };

test('a move that costs 10 points or more: the engine’s move and both numbers; less, or the same move: nothing; no answer: asked again', async () => {
  const moves = 'e4 e5 Nf3 Nc6 h3'.split(' '), fens = fensOf(moves.join(' '));
  const h = drop => engine(() => 'f1b5', fen => (fen === fens[5] ? 54 - drop : 54));
  assert.deepEqual(await checkMove(h(13), fens, moves, 4, 'w', {}), { b: 'Bb5', x: 54, y: 41 });
  assert.deepEqual(await checkMove(h(9), fens, moves, 4, 'w', {}), {});
  assert.deepEqual(await checkMove(engine(() => 'h2h3', () => 50), fens, moves, 4, 'w', {}), {});
  assert.equal(await checkMove({ search: async () => ({ b: null, l: [] }), uciToSan, winFor: () => 0 }, fens, moves, 4, 'w', {}), null);
});

test('only his own moves are looked at: not the app’s, not a gambit’s given moves, and not one already looked at', () => {
  const app = [L('app', 'e4 e5 Nf3 Nc6 Bc4', { own: undefined })], P = L('me', 'e4 e5 Nf3 Nc6 h3 Nf6 d3');
  const list = toCheck(P, 'w', 0, movesOfLines(app), {});
  assert.deepEqual(list.map(x => x.ply), [4, 6]);
  assert.deepEqual(toCheck(P, 'w', 6, movesOfLines(app), {}).map(x => x.ply), [6]);
  assert.deepEqual(toCheck(P, 'w', 0, movesOfLines(app), { [list[0].key]: { at: 1 } }).map(x => x.ply), [6]);
  // what was found is kept in a document of its own, and two devices keep both
  const doc = (k, at) => ({ id: seenId('own-white'), kind: 'ownseen', last: at, checks: { [k]: { at } } });
  assert.equal(doc('a', 1).id, 'own-white-w');
  assert.deepEqual(Object.keys(mergeOwn(doc(list[0].key, 1), doc(list[1].key, 2)).checks).sort(), [list[0].key, list[1].key].sort());
});

test('the new sentences with a number are found in Hebrew, for one and for several', async () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
  const { mask, unmaskHe } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  for (const s of ['You played this in 1 game.', 'You played this in 14 games.', '1 note does not fit and is left out.', '3 notes do not fit and are left out.']) {
    const { t, keep } = mask(s);
    assert.ok(HE[t], 'no Hebrew: ' + s);
    assert.ok(!/[A-Za-z]/.test(unmaskHe(HE[t], keep)), s);
  }
});

test("a lesson's late warning is about a move it taught: a weak move four lines share is said once, and hides no newer one", () => {
  const lines = ['e4 e5 f4 exf4 Nf3 g5 d4', 'e4 e5 f4 exf4 Nf3 d6 d4', 'e4 e5 f4 exf4 Nf3 Nc6 d4', 'e4 e5 f4 exf4 Nf3 Be7 Nc3'].map((m, i) => L('l' + i, m));
  const reg = buildRegistry({ key: 'w', side: 'w', skip: 0, P: lines }), pos = walkPiece(lines[0]).pos;
  const weak = new Set([moveKey(pos[2], 'f4'), moveKey(walkPiece(lines[3]).pos[6], 'Nc3')]); // f4: all four lines; Nc3: the last one alone
  const said = lines.map((P, n) => {
    const m = P.moves.split(' '), p = walkPiece(P).pos, learned = lines.slice(0, n);
    const asked = newPlies(P, 0, knownMoves([{ reg, cards: {}, lines: learned, learnedAt: () => 1 }], 0));
    const i = lateWarn(new Set(asked), new Set(), k => weak.has(moveKey(p[k], m[k])));
    return i < 0 ? null : m[i];
  });
  assert.deepEqual(said, ['f4', null, null, 'Nc3']);
  assert.equal(lateWarn(new Set([4, 2, 6]), new Set([2]), () => true), 4, 'the first one not said yet, in the order of the moves');
});

test('the check of a line: left and opened again at once, every move ends up checked, and none twice', async () => {
  const keys = ['a', 'b', 'c', 'd'].map(key => ({ key })), checking = new Map(), done = {}, searched = [];
  const run = (alive, answer = k => ({ k })) => checkEach(keys.filter(x => !done[x.key]), checking, { alive, seen: k => !!done[k], keep: (k, r) => { done[k] = r; },
    check: async x => { searched.push(x.key); await new Promise(r => setTimeout(r, 5)); return answer(x.key); } });
  let first = true;
  const one = run(() => first); // the lesson is opened, left while the first move is looked at, and opened again
  first = false;
  const two = run(() => true);
  await Promise.all([one, two]);
  assert.deepEqual(Object.keys(done).sort(), ['a', 'b', 'c', 'd']);
  assert.deepEqual(searched, ['a', 'b', 'c', 'd'], 'the move being looked at is waited for, not looked at again');
  // no answer (the search was dropped), or a search that fails: the move stays free for the next time
  for (const k of Object.keys(done)) delete done[k];
  await run(() => true, k => { if (k === 'b') throw new Error('engine'); return k === 'a' ? null : { k }; });
  assert.deepEqual(Object.keys(done).sort(), ['c', 'd']);
  assert.equal(checking.size, 0);
  await run(() => true);
  assert.deepEqual(Object.keys(done).sort(), ['a', 'b', 'c', 'd']);
});

test('a note belongs to every import that brought it: undoing one leaves it for the other, whichever came first', () => {
  const N = new Map([['a.b', 'same words']]);
  const one = addNotes([], 'own-white', N, 'i1', 100).writes;
  const two = addNotes(one, 'own-white', N, 'i2', 200).writes;
  assert.equal(noteMap(two).get('a.b'), 'same words', 'said once');
  for (const imp of ['i1', 'i2']) assert.equal(noteMap(dropNotes(two, imp, 300)).get('a.b'), 'same words', imp);
  assert.equal(noteMap(dropNotes(dropNotes(two, 'i1', 300), 'i2', 400)).size, 0);
  assert.deepEqual(addNotes(two, 'own-white', N, 'i2', 500).writes, [], 'the same import twice adds nothing');
});

test('notes of an undone import take no room: import and Undo again and again', () => {
  let docs = [];
  const put = list => { for (const w of list) docs = [...docs.filter(d => d.id !== w.id), w]; };
  const notes = new Map(Array.from({ length: 1000 }, (_, i) => [`key${i}.z`, `${i} `.padEnd(150, 'x')]));
  for (let c = 0; c < 40; c++) {
    const r = addNotes(docs, 'own-white', notes, 'i' + c, c * 2 + 1);
    assert.equal(r.left, 0, `import ${c}`);
    put(r.writes); put(dropNotes(docs, 'i' + c, c * 2 + 2));
  }
  assert.ok(Buffer.byteLength(JSON.stringify(docs)) < 5000, `${JSON.stringify(docs).length}`);
  assert.equal(noteMap(docs).size, 0);
  // the Undo on one device, an older copy with the notes on the other: they stay gone, also in a document with another number
  const before = addNotes([], 'own-white', new Map([['a.b', 'here']]), 'i1', 1).writes[0];
  const after = dropNotes([before], 'i1', 2)[0];
  for (const m of [mergeOwn(before, after), mergeOwn(after, before)]) assert.deepEqual([Object.keys(m.notes), Object.keys(m.gone)], [[], ['i1']]);
  assert.equal(noteMap([after, { ...before, id: 'own-white-c2' }]).size, 0);
  // two imports with no Undo between them: a merge adds no mark of its own, so nothing is written back
  const x = addNotes([], 'own-white', new Map([['a.b', 'x']]), 'i1', 1).writes[0];
  assert.equal(mergeOwn(x, structuredClone(x)).gone, undefined);
});

test('the notes not here yet: words no note on that move has', () => {
  const docs = addNotes([], 'own-white', new Map([['a.b', 'one two']]), 'i1', 1).writes;
  assert.deepEqual([...freshNotes(docs, new Map([['a.b', 'two'], ['c.d', 'two']]))], [['c.d', 'two']]);
  assert.deepEqual([...freshNotes(docs, new Map([['a.b', 'three']]))], [['a.b', 'three']]);
  assert.deepEqual([...freshNotes(dropNotes(docs, 'i1', 2), new Map([['a.b', 'two']]))], [['a.b', 'two']], 'an undone note is not here');
});

test('a note cut at the kept length never ends in half an emoji; the Arabic letter mark goes too', () => {
  const t = plainNote('x'.repeat(1999) + '\u{1F600} more');
  assert.equal(t, 'x'.repeat(1999));
  assert.equal(plainNote('ok \u{1F600}'), 'ok \u{1F600}', 'a whole one stays');
  assert.equal(plainNote('a؜b'), 'a b');
});

test('a course with one line a game and long comments on one move is read at once, and keeps a note of the usual length', () => {
  const txt = Array.from({ length: 1500 }, (_, i) => `[Event "Course"]\n[White "Chapter 1"]\n[Black "Line ${i}"]\n[Result "*"]\n\n1. e4 {Line ${i} ${'abcde '.repeat(300)}} ${['e5', 'c5', 'c6', 'e6'][i % 4]} 2. Nf3 *\n\n`).join('');
  const games = readPgnSync(txt).games, t0 = performance.now();
  const ch = chaptersOf(games);
  assert.ok(performance.now() - t0 < 1500, `${performance.now() - t0} ms`);
  assert.ok(ch[0].root.kids[0].note.length < 4100, String(ch[0].root.kids[0].note.length));
  assert.equal(notesFor(ch.map(c => ({ ...c, on: true })), [L('x', 'e4 e5 Nf3')]).values().next().value.length, 2000);
});

test('a chapter of more than 20 lines is counted in parts of 10, and the next part is there at once', () => {
  const lines = Array.from({ length: 1000 }, (_, i) => L('o' + i, 'e4 e5'));
  const goal = (total, n) => chapterGoal(lines[0], lines.slice(0, total), P => +P.id.slice(1) < n);
  assert.deepEqual(goal(20, 3), { name: 'Chapter 1', n: 3, total: 20 }, 'up to 20: the chapter itself');
  assert.deepEqual(goal(1000, 3), { name: 'Chapter 1', part: 1, n: 3, total: 10 });
  assert.deepEqual(goal(1000, 10), { name: 'Chapter 1', part: 2, n: 0, total: 10 });
  assert.deepEqual(goal(1000, 1000), { name: 'Chapter 1', part: 100, n: 10, total: 10 });
  assert.deepEqual(goal(21, 20), { name: 'Chapter 1', part: 2, n: 10, total: 11 }, 'a line left over alone joins the part before it');
  assert.deepEqual(goal(22, 20), { name: 'Chapter 1', part: 3, n: 0, total: 2 });
  assert.deepEqual(goal(30, 30), { name: 'Chapter 1', part: 3, n: 10, total: 10 });
  assert.match(goalHtml(goal(1000, 13)), /Chapter 1<\/span><span>, <\/span><span>part 2<\/span><span>: <\/span><span>3 of 10 lines learned/);
  assert.match(goalHtml(goal(21, 20)), /10 of 11 lines learned/);
});

const bytes = v => Buffer.byteLength(JSON.stringify(v));
const many = (n, pre = 'key') => new Map(Array.from({ length: n }, (_, i) => [`${pre}${i}.z`, `${i} `.padEnd(150, 'x')]));
const keep = (docs, list) => { for (const w of list) docs = [...docs.filter(d => d.id !== w.id), w]; return docs; };

test('notes shared by five imports: undoing the older four loses none of the last one’s; what has no room is counted', () => {
  let docs = [];
  for (let c = 1; c <= 5; c++) { const r = addNotes(docs, 'own-white', many(1000), 'import-' + c, c); assert.equal(r.left, 0, `import ${c}`); docs = keep(docs, r.writes); }
  assert.ok(bytes(docs) < NOTES_MAX, `${bytes(docs)}`);
  for (let c = 1; c <= 4; c++) docs = keep(docs, dropNotes(docs, 'import-' + c, 10 + c, 'own-white'));
  assert.equal(noteMap(docs).size, 1000);
  // no room left: an import that cannot be written down as one of the owners says so, note by note
  let full = keep([], addNotes([], 'own-white', many(6000), 'a', 1).writes);
  const kept = noteMap(full).size;
  let r = { left: 0 }, c = 0;
  while (!r.left && c < 30) { r = addNotes(full, 'own-white', many(kept), 'owner-number-' + ++c, c + 1); full = keep(full, r.writes); }
  assert.ok(r.left > 0, 'it runs out of room');
  const recorded = Object.values(full.flatMap(d => Object.values(d.notes)).filter(e => e.by.includes('owner-number-' + c))).length;
  assert.equal(recorded + r.left, kept, 'recorded or said: none in silence');
});

test('Undo on a device the note documents have not reached yet: the mark is written, and the notes do not come back', () => {
  const there = addNotes([], 'own-white', new Map([['a.b', 'words']]), 'i1', 1).writes[0];
  const mark = dropNotes([], 'i1', 2, 'own-white');
  assert.deepEqual(mark.map(d => [d.id, d.kind, Object.keys(d.gone)]), [['own-white-c1', 'ownnote', ['i1']]]);
  for (const m of [mergeOwn(there, mark[0]), mergeOwn(mark[0], there)]) assert.deepEqual([Object.keys(m.notes), Object.keys(m.gone)], [[], ['i1']]);
  // a second note document arrives later: the mark in the first one holds for it too
  assert.equal(noteMap([mark[0], { ...there, id: 'own-white-c2' }]).size, 0);
});

test('note documents of several devices merged: under what a database document holds, the same on every device, the undone ones out first', () => {
  const device = i => addNotes([], 'own-white', many(1700, `d${i}k`), 'i' + i, 10 * i).writes.find(d => d.id === 'own-white-c1');
  const big = [0, 1, 2, 3].map(i => ({ ...device(i), notes: Object.assign({}, ...addNotes([], 'own-white', many(1700, `d${i}k`), 'i' + i, 10 * i).writes.map(d => d.notes)) }));
  assert.ok(big.reduce((a, d) => a + bytes(d), 0) > 1048576, 'more than a document holds');
  const one = big.reduce((a, d) => mergeOwn(a, d)), other = [...big].reverse().reduce((a, d) => mergeOwn(a, d));
  assert.ok(bytes(one) < NOTES_MAX + 1000, `${bytes(one)}`);
  assert.deepEqual(Object.keys(one.notes).sort(), Object.keys(other.notes).sort());
  const has = (doc, i) => Object.values(doc.notes).filter(e => e.by.includes('i' + i)).length;
  assert.equal(has(one, 0), 1700, 'the oldest are kept');
  assert.ok(has(one, 3) < 1700);
  // the oldest import undone: its room goes to the others before any of theirs is left out
  const after = mergeOwn(dropNotes([big[0]], 'i0', 99, 'own-white')[0], big.slice(1).reduce((a, d) => mergeOwn(a, d), big[0]));
  assert.equal(has(after, 0), 0);
  assert.equal(has(after, 1), 1700);
});
