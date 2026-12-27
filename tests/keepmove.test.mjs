// A move he keeps playing becomes his line (js/keepmove.js), an opening saved as PGN and read back (js/ownpgn.js), and the notes a file
// brought without a line (js/learnown.js noteImports). Made-up lines and games.
import test from 'node:test';
import assert from 'node:assert/strict';
import { repeated, decided, waiting, answer, pickRow, MIN_GAMES, WAIT } from '../js/keepmove.js';
import { openingPgn } from '../js/ownpgn.js';
import { moveKey, addNotes, notesFor, noteMap, noteImports, dropNotes, playedUpTo } from '../js/learnown.js';
import { propose, record, revert, mergeOwn, emptyDoc, applyOwn, ownId } from '../js/own.js';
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

test('a position his lines have no answer to counts as well', () => {
  const c = at(repeated(games('e4 e6 d4', 6), 'w', [WHITE]), 'd4');
  assert.deepEqual([c.n, c.path.join(' ')], [6, 'e4 e6 d4']);
});

/* ---------- the row ---------- */
const WEAK = { b: 'c3', x: 30, y: 55 };
// what js/app.js hands pickRow, with an engine that calls the moves in `weak` weak
function hands({ docs = {}, weak = [], silent = [], P = WHITE.P } = {}) {
  const kept = {}, asked = [], tree = { ...WHITE, P };
  return { asked, kept, h: {
    offer: path => propose([tree], path, 'white'), tree: () => tree, doc: k => docs[k],
    seen: (k, m) => kept[m], keep: (k, m, r) => { kept[m] = r; },
    look: async path => { const s = path[path.length - 1]; asked.push(s); return silent.includes(s) ? null : weak.includes(s) ? WEAK : {}; },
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

test('a weak move is never offered: the line is named as better, and only when the line passes', async () => {
  const hit = await pick(MANY, hands({ weak: ['d3'] }));
  assert.deepEqual([hit.kind, hit.p.san, hit.p.was], ['better', 'd3', 'c3']);
  // the line's move fails the same check: nothing is claimed about it, the next move is looked at
  const o = hands({ weak: ['d3', 'c3'] }), next = await pick(MANY, o);
  assert.deepEqual([next.kind, next.p.san], ['keep', 'Bb5+']);
  assert.ok(!Object.values(o.kept).some(r => r !== WEAK && r.b), 'a weak line move is not written down');
  assert.equal(Object.keys(o.kept).length, 2);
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
  for (const s of ['You often play 6.h3 here (14 games).', 'Keep it?', 'Your line plays 6...Nf6, which is better.', 'No, keep my line', "No, don't add it", 'Your line stays.', 'Not added.',
    'Save as PGN', 'Your lines and notes, in one file.', 'PGN saved.', '1 note from a PGN file', '3 notes from a PGN file']) {
    const { t, keep } = mask(s);
    assert.ok(HE[t], 'no Hebrew: ' + s);
    assert.ok(!/[A-Za-z]/.test(unmaskHe(HE[t], keep).replace(/PGN|[KQRBN]?[a-h]?x?[a-h][1-8]/g, '')), s);
  }
});
