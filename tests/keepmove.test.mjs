// A move he keeps playing becomes his line (js/keepmove.js), an opening saved as PGN and read back (js/ownpgn.js), and the notes a file
// brought without a line (js/learnown.js noteImports). Made-up lines and games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { repeated, decided, waiting, answer, pickRow, MIN_GAMES, RECENT, WAIT } from '../js/keepmove.js';
import { openingPgn } from '../js/ownpgn.js';
import { moveKey, addNotes, notesFor, noteMap, noteImports, dropNotes, playedUpTo } from '../js/learnown.js';
import { propose, record, revert, removeLine, mergeOwn, emptyDoc, applyOwn, changes, undoChange, ownId } from '../js/own.js';
import { readPgnSync } from '../js/pgntree.js';
import { chaptersOf, linesOfChapter, planImport } from '../js/ownimport.js';
import { walkPiece, isMine } from '../js/cards.js';
import { REPCAT } from '../js/repcat.js';
import { WPIECES } from '../js/white.js';
import { NPIECES } from '../js/najdorf.js';
import { EPIECES } from '../js/evans.js';
import { VPIECES } from '../js/vienna.js';
import { PIECES as CPIECES } from '../js/caro.js';
import { DRPIECES } from '../js/dragon.js';
import { GPIECES } from '../js/grunfeld.js';
import { DPIECES } from '../js/dtree.js';

const L = (id, moves, group = 'One') => ({ id, name: id, group, requires: [], moves, from: 0, why: {} });
const WHITE = { key: 'white', side: 'w', skip: 0, P: [L('a', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'), L('b', 'e4 c5 Nf3 d6 d4', 'Two')] };
const BLACK = { key: 'gr', side: 'b', skip: 0, P: [L('g', 'd4 Nf6 c4 g6 Nc3 d5')] };
const games = (moves, n, color = 'w', more = {}) => Array.from({ length: n }, (_, i) => ({ id: `${color}${moves}${i}`, color, san: moves.split(' '), ...more }));
const D3 = 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3';
const posAt = (moves, n) => walkPiece({ moves }).pos[n];
const at = (list, san) => list.find(x => x.san === san);

test('counted in five games or more, in one colour, from the start position', () => {
  assert.equal(MIN_GAMES, 5);
  assert.deepEqual(repeated(games(D3, 4), 'w', [WHITE]), []);
  const [c, ...rest] = repeated(games(D3, 5), 'w', [WHITE]);
  assert.equal(rest.length, 0);
  assert.deepEqual([c.san, c.n, c.pos], ['d3', 5, posAt(D3, 6)]);
  assert.equal(c.path.join(' '), D3);
  // the other colour, a set-up position and a game that follows the line do not count
  const not = [...games(D3, 4), ...games(D3, 3, 'b'), ...games(D3, 3, 'w', { startFen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1' }), ...games(WHITE.P[0].moves, 9)];
  assert.deepEqual(repeated(not, 'w', [WHITE]), []);
});

test('counted by position: any order of the moves adds up, once a game', () => {
  const other = 'c4 Nf6 d4 g6 Nc3 Bg7', book = 'd4 Nf6 c4 g6 Nc3 Bg7';
  const found = repeated([...games(book, 3, 'b'), ...games(other, 2, 'b')], 'b', [BLACK]);
  const c = at(found, 'Bg7');
  assert.equal(c.n, 5);
  assert.equal(c.pos, posAt(book, 5));
  assert.equal(c.path.join(' '), book, 'the moves to it are those of the line');
  // the same position twice in a game is one game
  const twice = 'e4 e5 Nf3 Nc6 Ng1 Nb8 Nf3 Nc6';
  assert.equal(at(repeated(games(twice, 5), 'w', [WHITE]), 'Ng1').n, 5);
  assert.equal(playedUpTo(games(other, 2, 'b'), 'b', book.split(' '), 6), 2, '"You played this in N games" counts the position too');
});

test('still his habit: in half or more of his last 10 games that got there, by their date', () => {
  assert.equal(RECENT, 10);
  const C3 = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3', dated = (moves, n, from) => games(moves, n).map((g, i) => ({ ...g, id: `${g.id}-${from}`, end: from + i }));
  const found = list => at(repeated(list, 'w', [WHITE]), 'd3');
  // 5 old d3 against 195 c3: no
  assert.equal(found([...dated(D3, 5, 1), ...dated(C3, 195, 100)]), undefined);
  // a habit he has dropped: 20 old d3, his last 10 games there c3 (in any order in the list)
  assert.equal(found([...dated(C3, 10, 500), ...dated(D3, 20, 1)]), undefined);
  // 5 of his last 10: yes, and the number is every game that had it; 4 of the last 10: no
  assert.equal(found([...dated(D3, 30, 1), ...dated(D3, 5, 600), ...dated(C3, 5, 700)]).n, 35);
  assert.equal(found([...dated(D3, 30, 1), ...dated(D3, 4, 600), ...dated(C3, 6, 700)]), undefined);
  // fewer than 10 games got there: half of all of them
  assert.equal(found([...dated(D3, 5, 1), ...dated(C3, 5, 100)]).n, 5);
  assert.equal(found([...dated(D3, 5, 1), ...dated(C3, 6, 100)]), undefined);
});

test('a position his lines have no answer to counts as well', () => {
  const c = at(repeated(games('e4 e6 d4', 6), 'w', [WHITE]), 'd4');
  assert.deepEqual([c.n, c.path.join(' ')], [6, 'e4 e6 d4']);
});

/* ---------- the row ---------- */
const WEAK = { b: 'c3', x: 30, y: 55 };
// what js/app.js hands pickRow, with an engine that calls the moves in `weak` weak
// both: what one search of his move and the line's says of the two (x: his, y: the line's), or null
function hands({ docs = {}, weak = [], silent = [], P = WHITE.P, both = { x: 30, y: 55 } } = {}) {
  const kept = {}, asked = [], compared = [], tree = { ...WHITE, P };
  return { asked, compared, kept, h: {
    offer: path => propose([tree], path, 'white'), tree: () => tree, doc: k => docs[k],
    seen: (k, m) => kept[m], keep: (k, m, r) => { kept[m] = r; },
    look: async path => { const s = path[path.length - 1]; asked.push(s); return silent.includes(s) ? null : weak.includes(s) ? WEAK : {}; },
    compare: async (path, was) => { compared.push(`${path[path.length - 1]} ${was}`); return both; },
  } };
}
const pick = (list, o, now = 1e12) => pickRow({ games: list, side: 'w', trees: [WHITE], page: ['white'], now }, o.h);
const MANY = [...games(D3, 8), ...games('e4 c5 Nf3 d6 Bb5+', 6)];

test('one row, the most played first, only after the engine has looked', async () => {
  const o = hands(), hit = await pick(MANY, o);
  assert.deepEqual([hit.kind, hit.p.san, hit.p.was, hit.c.n], ['keep', 'd3', 'c3', 8]);
  assert.deepEqual(o.asked, ['d3']);
  assert.equal(await pick(MANY, hands({ silent: ['d3'] })), null, 'no answer yet: no row');
});

test('a weak move is never offered; "which is better" only when one look at both says so, by 10 points', async () => {
  const o = hands({ weak: ['d3'] }), hit = await pick(MANY, o);
  assert.deepEqual([hit.kind, hit.p.san, hit.p.was], ['better', 'd3', 'c3']);
  assert.deepEqual(o.compared, ['d3 c3'], 'one look at the two moves');
  assert.deepEqual(o.asked, ['d3']);
  // his 45 and the line's 43 (each fine or weak against its own search's best): nothing is claimed, the next move is looked at
  const near = hands({ weak: ['d3'], both: { x: 45, y: 43 } }), next = await pick(MANY, near);
  assert.deepEqual([next.kind, next.p.san], ['keep', 'Bb5+']);
  for (const [x, y, kind] of [[40, 49, 'keep'], [40, 50, 'better']]) assert.equal((await pick(MANY, hands({ weak: ['d3'], both: { x, y } }))).kind, kind);
  // no answer from that look: no row, and nothing written down for it
  const mute = hands({ weak: ['d3'], both: null });
  assert.equal(await pick(MANY, mute), null);
  assert.equal(Object.keys(mute.kept).length, 1);
  // both words are kept: the next visit asks the engine nothing
  o.compared.length = o.asked.length = 0;
  assert.equal((await pick(MANY, o)).kind, 'better');
  assert.deepEqual([o.asked, o.compared], [[], []]);
});

test('a change that would end every line of the opening is not offered', async () => {
  const hit = await pick(games('d4 d5', 9), hands());
  assert.equal(hit, null);
});

test('"No, keep my line" never comes back; the next one a week later at the earliest', async () => {
  const first = await pick(MANY, hands());
  const doc = answer(emptyDoc('own-white'), first.c, { yes: false }, 1000);
  assert.ok(decided(doc, WHITE, first.c));
  assert.ok(waiting([doc], 1000 + WAIT - 1));
  assert.equal(await pick(MANY, hands({ docs: { white: doc } }), 1000 + WAIT - 1), null);
  const later = await pick(MANY, hands({ docs: { white: doc } }), 1000 + WAIT);
  assert.equal(later.p.san, 'Bb5+', 'the refused one stays away');
  assert.equal(await pick(games(D3, 30), hands({ docs: { white: doc } }), 1000 + 50 * WAIT), null);
});

test('an answer dated ahead (a clock) does not silence the opening past a week', async () => {
  const c = (await pick(MANY, hands())).c, now = 1e12, YEAR = 365 * 24 * 60 * 60 * 1000;
  const far = answer(emptyDoc('own-white'), c, { yes: false }, now + YEAR);
  assert.ok(!waiting([far], now));
  assert.equal((await pick(MANY, hands({ docs: { white: far } }), now)).p.san, 'Bb5+');
  // a few minutes between two devices is still an answer of this week
  assert.ok(waiting([answer(emptyDoc('own-white'), c, { yes: false }, now + 5 * 60 * 1000)], now));
});

test('"No, keep my line" later than a yes on another device wins, in either order of merging; a change from the board after it stands', async () => {
  const c = (await pick(MANY, hands())).c, p = propose([WHITE], c.path, 'white'), empty = emptyDoc('own-white');
  const lines = doc => (applyOwn(WHITE.P, [], doc, WHITE)?.P || WHITE.P).map(P => P.moves);
  const yes = answer(record(empty, p, 1000), c, { yes: true }, 1000), no = answer(empty, c, { yes: false }, 2000);
  assert.ok(lines(yes).includes(D3));
  for (const both of [mergeOwn(yes, no), mergeOwn(no, yes), mergeOwn(mergeOwn(yes, no), yes), mergeOwn(mergeOwn(no, yes), no)]) {
    assert.deepEqual(lines(both), WHITE.P.map(P => P.moves), 'the line is back, the line he added is gone');
    assert.deepEqual(changes(both, WHITE.P, [], WHITE), [], 'and "Your changes" says nothing of it');
  }
  const both = mergeOwn(yes, no);
  assert.equal(mergeOwn(both, both), both);
  assert.equal(mergeOwn(mergeOwn(both, no), yes), both);
  // a file of his that brings the refused line brings it back
  const T = { ...WHITE, id: 'own-white' };
  const file = planImport({ chapters: read('[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 *'), trees: [T], docs: { white: both }, now: 2500, imp: 'i9' });
  assert.ok(lines(file.writes.white).includes(D3));
  // the other way round: the yes is later
  const later = answer(record(empty, p, 3000), c, { yes: true }, 3000);
  assert.ok(lines(mergeOwn(later, no)).includes(D3));
  // from the board after the no, also by a clock behind the one that said no
  for (const now of [5000, 1500]) {
    const made = record(both, propose([WHITE], c.path, 'white'), now);
    assert.ok(lines(made).includes(D3), `made at ${now}`);
    assert.ok(lines(mergeOwn(made, no)).includes(D3));
    const [change] = changes(made, WHITE.P, [], WHITE);
    assert.equal(change.t, 'ans');
    assert.deepEqual(lines(undoChange(made, change, WHITE.P, WHITE, 6000)), WHITE.P.map(P => P.moves), 'its Undo goes to the line, not to the refused move');
  }
});

test('Undo right after a write goes back to what was in force, not to a move a later no had turned off', async () => {
  const c = (await pick(MANY, hands())).c, empty = emptyDoc('own-white'), p = propose([WHITE], c.path, 'white');
  const lines = doc => (applyOwn(WHITE.P, [], doc, WHITE)?.P || WHITE.P).map(P => P.moves), book = WHITE.P.map(P => P.moves);
  const elsewhere = record(empty, p, 1000), no = answer(empty, c, { yes: false }, 2000), both = mergeOwn(elsewhere, no);
  assert.deepEqual(lines(both), book);
  const again = record(both, p, 3000);
  assert.ok(lines(again).includes(D3));
  const back = revert(again, both, 4000);
  for (const d of [back, mergeOwn(again, back), mergeOwn(back, elsewhere), mergeOwn(elsewhere, back)]) {
    assert.deepEqual(lines(d), book, 'c3 is back');
    assert.deepEqual(changes(d, WHITE.P, [], WHITE), []);
  }
  // a change over an earlier change goes back to the earlier one
  const now = { ...WHITE, P: applyOwn(WHITE.P, [], elsewhere, WHITE).P }, castle = 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O';
  const second = record(elsewhere, propose([now], castle.split(' '), 'white'), 2000);
  assert.ok(lines(second).includes(castle) && !lines(second).includes(D3));
  const undone = revert(second, elsewhere, 3000);
  for (const d of [undone, mergeOwn(second, undone), mergeOwn(undone, second)]) {
    assert.ok(lines(d).includes(D3) && !lines(d).includes(castle));
    assert.deepEqual(changes(d, WHITE.P, [], WHITE).map(x => [x.t, x.san]), [['ans', 'd3']]);
  }
});

test('a no to a move deep in a line he added ends the line before it; with no new move left the line goes', () => {
  const long = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O', short = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3', empty = emptyDoc('own-white');
  const lines = doc => (applyOwn(WHITE.P, [], doc, WHITE)?.P || WHITE.P).map(P => P.moves), book = WHITE.P.map(P => P.moves);
  const listed = doc => changes(doc, WHITE.P, [], WHITE).filter(x => x.t === 'line').map(x => [x.m, x.removed]);
  const made = record(empty, propose([WHITE], long.split(' '), 'white'), 1000);
  assert.deepEqual(listed(made), [[long, false]]);
  const cut = mergeOwn(made, answer(empty, { pos: posAt(long, 8), san: 'O-O' }, { yes: false }, 2000));
  assert.deepEqual(lines(cut), [...book, short]);
  assert.deepEqual(listed(cut), [[short, false]], '"Your changes" shows the line as it is');
  // removed and brought back, it stays the short one
  const [row] = changes(cut, WHITE.P, [], WHITE), out = removeLine(cut, row.k, 3000);
  assert.deepEqual(lines(out), book);
  assert.deepEqual(listed(out), [[short, true]]);
  const [gone] = changes(out, WHITE.P, [], WHITE);
  assert.deepEqual(lines(undoChange(out, gone, WHITE.P, WHITE, 4000)), [...book, short]);
  // a file that has the whole line brings the whole line
  const T = { ...WHITE, id: 'own-white' };
  const file = planImport({ chapters: read(`[Orientation "white"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Be7 5. O-O *`), trees: [T], docs: { white: cut }, now: 2500, imp: 'i9' });
  assert.ok(lines(file.writes.white).includes(long));
  // the refused move is the first new one: nothing of the line is left
  const none = mergeOwn(made, answer(empty, { pos: posAt(long, 6), san: 'd3' }, { yes: false }, 2000));
  assert.deepEqual(lines(none), book);
  assert.deepEqual(changes(none, WHITE.P, [], WHITE), []);
});

test('Undo of an answer brings the row back; opening the better line starts no week', async () => {
  const c = (await pick(MANY, hands())).c, before = emptyDoc('own-white');
  const no = answer(before, c, { yes: false }, 1000), undone = revert(no, before, 2000);
  assert.ok(!decided(undone, WHITE, c));
  assert.ok(!waiting([undone], 2001));
  const seen = answer(before, c, { seen: true }, 1000);
  assert.ok(!waiting([seen], 1001));
  assert.ok(decided(seen, WHITE, c));
});

test('a move he already changed, took back, or has as right from a file is not asked about', async () => {
  const c = (await pick(MANY, hands())).c, p = propose([WHITE], c.path, 'white');
  const made = record(emptyDoc('own-white'), p, 1000);
  assert.ok(decided(made, WHITE, c));
  assert.ok(decided(revert(made, emptyDoc('own-white'), 2000), WHITE, c), 'changed, then taken back');
  assert.ok(decided(undefined, { also: new Map([[c.pos, new Set(['d3'])]]) }, c));
});

test('two devices answering differently: the later answer, the same on both', () => {
  const c = { pos: posAt(D3, 6), san: 'd3' }, key = moveKey(c.pos, c.san);
  const phone = answer(emptyDoc('own-white'), c, { yes: true }, 1000), desk = answer(emptyDoc('own-white'), c, { yes: false }, 2000);
  const one = mergeOwn(phone, desk), two = mergeOwn(desk, phone);
  assert.deepEqual(one.keep, two.keep);
  assert.deepEqual(one.keep[key], { at: 2000, yes: false });
  // answers to different moves are both kept
  const other = answer(emptyDoc('own-white'), { pos: posAt(D3, 4), san: 'Bb5' }, { yes: false }, 1500);
  assert.equal(Object.keys(mergeOwn(phone, other).keep).length, 2);
});

test('documents from before have no answers: nothing is added to them', () => {
  const old = record(emptyDoc('own-white'), propose([WHITE], D3.split(' '), 'white'), 1000);
  assert.ok(!('keep' in old));
  assert.ok(!('keep' in mergeOwn(old, JSON.parse(JSON.stringify(old)))));
  assert.ok(!waiting([old, undefined], 2000));
  assert.ok(!decided(old, WHITE, { pos: posAt(D3, 4), san: 'Bb5' }));
  const answered = answer(old, { pos: posAt(D3, 4), san: 'Bb5' }, { yes: false }, 3000);
  assert.equal(Object.keys(mergeOwn(old, answered).keep).length, 1);
});

/* ---------- Save as PGN ---------- */
const BUILT = [
  ...Object.entries(REPCAT).filter(([, v]) => v.lines).map(([k, v]) => [k, v.lines().P, v.slot === 'w' ? 'w' : 'b', v.slot]),
  ['white', WPIECES, 'w', 'w'], ['najdorf', NPIECES, 'w', 'w'], ['evans', EPIECES, 'w', 'w'], ['vienna', VPIECES, 'w', 'w'], ['caro', CPIECES, 'b', 'e4'],
  ['dragon', DRPIECES, 'b', 'e4'], ['gr', GPIECES, 'b', 'd'], ['d', DPIECES, 'b', 'd'],
];
const toHisMove = (m, side) => { const a = m.split(' '); let n = a.length; while (n && !isMine(side, n - 1)) n--; return a.slice(0, n).join(' '); };
const within = (m, list) => list.some(x => x === m || x.startsWith(m + ' '));
const read = text => chaptersOf(readPgnSync(text).games);
// an account with no line in this colour and slot: everything has to come out of the file
const emptyTree = (side, slot) => ({ key: side === 'w' ? 'white' : 'black', id: ownId(side === 'w' ? 'white' : 'black'), side, slot, skip: 0, P: [] });
function load(text, side, slot, now = 1000) {
  const T = emptyTree(side, slot), chapters = read(text), plan = planImport({ chapters, trees: [T], startersOff: true, now, imp: 'i1' });
  const doc = plan.writes[T.key], res = applyOwn(T.P, [], doc, T);
  return { T, chapters, plan, doc, lines: res.P.map(P => P.moves) };
}
// positions where these lines have two different moves of his (the same position by two orders of moves)
function twoMoves(P, side) {
  const moves = new Map();
  for (const x of P) { const m = x.moves.split(' '), { pos } = walkPiece(x); m.forEach((san, i) => { if (isMine(side, i)) (moves.get(pos[i]) || moves.set(pos[i], new Set()).get(pos[i])).add(san); }); }
  return new Set([...moves].filter(([, s]) => s.size > 1).map(([pos]) => pos));
}

test('saved and read back: every built-in tree', () => {
  for (const [name, P, side, slot] of BUILT) {
    const text = openingPgn([{ name, side, P }]), chapters = read(text);
    assert.ok(chapters.length <= 64, `${name}: chapters for one study`);
    assert.ok(chapters.every(c => c.color === side && !c.bad.length && !c.skip), name);
    // the file holds every line (to his last move in it: a last move of the other side asks him nothing) and nothing else
    const want = P.map(x => toHisMove(x.moves, side)), inFile = chapters.flatMap(c => linesOfChapter(c, c.color).lines.map(l => l.m));
    for (const m of want) assert.ok(within(m, inFile), `${name}: not in the file: ${m}`);
    for (const m of inFile) assert.ok(want.includes(m), `${name}: not a line of the tree: ${m}`);
    // into an account without it: the same lines. The one exception is the importer's own rule (one move of his in a position): where the
    // tree has two, by two orders of moves, the line of one order stops before its other move
    const { lines } = load(text, side, slot), two = twoMoves(P, side);
    for (const m of want) if (!within(m, lines)) assert.ok(walkPiece({ moves: m }).pos.slice(0, -1).some(p => two.has(p)), `${name}: lost: ${m}`);
    for (const m of lines) assert.ok(within(m, want), `${name}: new: ${m}`);
    if (!two.size) assert.deepEqual(want.filter(m => !within(m, lines)), [], name);
  }
});

test('saved and read back: his own lines and notes; no name, game or link in the file', () => {
  const source = `[Event "Mine: Italian"]
[White "Some Person"]
[Black "Other Person"]
[Site "https://example.org/game/1"]
[Orientation "white"]

1. e4 {Centre first.} e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 {Then d4 {soon}.} (4. d3 Nf6 5. O-O) 4... Nf6 {He hits e4.} 5. d3 *

[Event "Mine: Two Knights"]
[Orientation "white"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 *`;
  const T = emptyTree('w', 'w'), chapters = read(source), plan = planImport({ chapters, trees: [T], startersOff: true, now: 1000, imp: 'i0' });
  const doc = plan.writes.white, P = applyOwn(T.P, [], doc, T).P;
  const notes = addNotes([], T.id, notesFor(chapters, P), 'i0', 1000).writes;
  const said = noteMap(notes);
  assert.ok(said.size >= 2);
  const text = openingPgn([{ name: 'White', side: 'w', P, notes: said }]);
  for (const no of ['Some Person', 'Other Person', 'example.org', 'http']) assert.ok(!text.includes(no), no);
  assert.match(text, /\[Orientation "white"\]/);
  const back = load(text, 'w', 'w', 2000);
  assert.deepEqual([...back.lines].sort(), P.map(x => x.moves).sort());
  const again = noteMap(addNotes([], back.T.id, notesFor(back.chapters, applyOwn(back.T.P, [], back.doc, back.T).P), 'i1', 2000).writes);
  // (a brace would end a PGN comment: it is written as a bracket)
  assert.deepEqual([...again].sort(), [...said].map(([k, v]) => [k, v.replace(/\{/g, '(').replace(/\}/g, ')')]).sort());
});

test('of two moves of his in one position the asked one is written first', () => {
  const P = [L('a', 'e4 e5 Nf3'), L('b', 'e4 e5 Bc4')];
  const ans = new Map([[posAt('e4 e5', 2), 'Bc4']]);
  assert.match(openingPgn([{ name: 'White', side: 'w', P, ans }]), /1\. e4 e5 2\. Bc4 \(2\. Nf3\) \*/);
});

test('saved and read back: the move asked and the moves that also count as right', () => {
  const source = `[Event "Mine: Italian"]
[Orientation "white"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 (4. d3) (4. O-O) 4... Nf6 5. d4 *`;
  const import1 = (text, now) => {
    const T = emptyTree('w', 'w'), plan = planImport({ chapters: read(text), trees: [T], startersOff: true, now, imp: 'i1' }), res = applyOwn(T.P, [], plan.writes.white, T);
    return { res, lines: res.P.map(P => P.moves).sort(), ans: [...res.ans].sort(), also: [...(res.also || [])].map(([k, v]) => [k, [...v].sort()]).sort() };
  };
  const one = import1(source, 1000);
  assert.equal(one.also.length, 1);
  assert.deepEqual(one.also[0][1], ['O-O', 'd3']);
  const text = openingPgn([{ name: 'White', side: 'w', P: one.res.P, ans: one.res.ans, also: one.res.also }]);
  assert.match(text.replace(/\s+/g, ' '), /4\. c3 \(4\. d3\) \(4\. O-O\)/);
  const two = import1(text, 2000);
  assert.deepEqual([two.lines, two.ans, two.also], [one.lines, one.ans, one.also]);
});

test('a file of games between people gives no name to a group or a line, and none goes out again', () => {
  const game = (w, b, result, moves, more = '') => `[Event "Live Chess"]\n[White "${w}"]\n[Black "${b}"]\n[Result "${result}"]\n${more}\n${moves} ${result}\n\n`;
  const names = ['Zed Quill', 'Ona Brisk', 'Pim Varro'];
  const files = {
    results: game(names[0], names[1], '1-0', '1. e4 e5 2. Nf3') + game(names[0], names[2], '0-1', '1. e4 c5 2. Nf3'),
    ratings: game(names[0], names[1], '*', '1. e4 e5 2. Nf3', '[WhiteElo "900"]\n[BlackElo "950"]\n') + game(names[0], names[2], '*', '1. e4 c5 2. Nf3'),
    course: game(names[0], names[1], '*', '1. e4 e5 2. Nf3', '[TimeControl "600"]\n') + game(names[0], names[2], '*', '1. e4 c5 2. Nf3') + game(names[0], names[1], '*', '1. e4 e6 2. d4') + game(names[0], names[2], '*', '1. e4 c6 2. d4'),
    bothSides: game(names[0], names[1], '*', '1. e4 e5 2. Nf3') + game(names[1], names[0], '*', '1. e4 c5 2. Nf3'),
  };
  for (const [what, source] of Object.entries(files)) {
    const T = emptyTree('w', 'w'), plan = planImport({ chapters: read(source.replace(/\[Result/g, '[Orientation "white"]\n[Result')), trees: [T], startersOff: true, now: 1000, imp: 'i1' });
    const P = applyOwn(T.P, [], plan.writes.white, T).P, said = JSON.stringify(P.map(x => [x.name, x.group])) + openingPgn([{ name: 'White', side: 'w', P }]);
    assert.ok(P.length, what);
    for (const n of names) assert.ok(!said.includes(n), `${what}: ${n}`);
    assert.ok(P.every(x => x.group === 'Live Chess'), `${what}: ${P[0].group}`);
  }
});

test('a played model game in a course takes no chapter its name, and gives no player name', () => {
  const game = (tags, moves) => Object.entries({ Result: '*', Orientation: 'white', ...tags }).map(([k, v]) => `[${k} "${v}"]`).join('\n') + `\n\n${moves} ${tags.Result || '*'}\n\n`;
  const model = more => game({ White: 'Zed Quill', Black: 'Ona Brisk', Result: '1-0', ...more }, '1. e4 e5 2. Nf3 Nc6 3. d4');
  const line = (ch, title, moves) => game({ Event: 'My course', White: ch, Black: title }, moves);
  const files = {
    // one line a game: Event the course, White the chapter, Black the line
    lines: [line('1. Italian', 'Main', '1. e4 e5 2. Nf3 Nc6 3. Bc4'), line('1. Italian', 'Knight', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3'),
      line('2. Sicilian', 'Closed', '1. e4 c5 2. Nc3'), line('2. Sicilian', 'Grand Prix', '1. e4 c5 2. Nc3 Nc6 3. f4')],
    // one game a chapter
    chapters: [game({ Event: 'My course', White: '1. Italian' }, '1. e4 e5 2. Nf3 Nc6 3. Bc4'), game({ Event: 'My course', White: '2. Sicilian' }, '1. e4 c5 2. Nc3')],
  };
  for (const [what, course] of Object.entries(files)) for (const [event, named] of [['Some Open', 'Some Open'], ['My course', 'My course'], ['?', `Chapter ${course.length + 1}`]]) {
    const names = read(course.join('') + model({ Event: event })).map(c => c.name);
    assert.deepEqual(names, ['1. Italian', '2. Sicilian', named], `${what}, ${event}`);
  }
  // a line titled like a chapter costs that chapter its name (it reads as a name on both sides), not the others
  const cross = read(files.lines.join('') + line('1. Italian', '2. Sicilian', '1. e4 e5 2. Bc4')).map(c => c.name);
  assert.ok(cross.includes('1. Italian') && !cross.includes('2. Sicilian'), cross.join(' | '));
});

test('the opening\'s name is put before a group once, however often the file goes round', () => {
  let P = [L('a', 'e4 c5 Nf3', 'Lines')], text = '';
  const parts = lines => [{ name: 'White', side: 'w', P: [L('w', 'e4 e5 Nf3', 'Italian')] }, { name: 'Open Sicilian', side: 'w', P: lines }];
  const chapters = [];
  for (let round = 0; round < 3; round++) {
    text = openingPgn(parts(P));
    chapters.push([...text.matchAll(/\[ChapterName "([^"]*)"\]/g)].map(m => m[1]));
    const names = read(text).map(c => c.name);
    P = [L('a', 'e4 c5 Nf3', names[1])];
  }
  assert.deepEqual(chapters, Array(3).fill(['Italian', 'Open Sicilian: Lines']));
  // a group that is the opening's own name stands as it is
  assert.match(openingPgn(parts([L('a', 'e4 c5 Nf3', 'Open Sicilian')])), /\[ChapterName "Open Sicilian"\]/);
});

/* ---------- notes alone ---------- */
test('notes a file brought without a line are listed by import, and gone when undone', () => {
  const docs = addNotes([], 'own-white', new Map([['m1', 'one'], ['m2', 'two']]), 'i7', 500).writes;
  assert.deepEqual(noteImports(docs), [{ imp: 'i7', n: 2, at: 500 }]);
  assert.deepEqual(noteImports(dropNotes(docs, 'i7', 600, 'own-white')), []);
  // words two imports brought are listed for both, and stay when one is undone
  const both = addNotes(docs, 'own-white', new Map([['m1', 'one']]), 'i8', 700).writes;
  assert.deepEqual(noteImports(both), [{ imp: 'i7', n: 2, at: 500 }, { imp: 'i8', n: 1, at: 500 }]);
  assert.deepEqual([...noteMap(dropNotes(both, 'i7', 800, 'own-white'))], [['m1', 'one']]);
});

test('the new sentences are found in Hebrew, with their numbers and moves', async () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
  const { mask, unmaskHe } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  for (const s of ['You often play 6.h3', 'You often play 6.h3 (14 games).', 'Keep it?', 'After 5...Bc5. Keep it?', 'After 5...Bc5, your 6.c3 is better.', 'Your 1.e4 is better.', 'No, keep my line', "No, don't add it", 'Your line stays.', 'Not added.',
    'Save as PGN', 'Your lines and notes, in one file.', 'PGN saved.', '1 note from a PGN file', '3 notes from a PGN file']) {
    const { t, keep } = mask(s);
    assert.ok(HE[t], 'no Hebrew: ' + s);
    assert.ok(!/[A-Za-z]/.test(unmaskHe(HE[t], keep).replace(/PGN|[KQRBN]?[a-h]?x?[a-h][1-8]/g, '')), s);
  }
});
