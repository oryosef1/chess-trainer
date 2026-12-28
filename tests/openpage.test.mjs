// js/openpage.js: the chapters of the Openings pages, the next line, and the surprise that may follow a line
// (docs/specs/2026-12-22-ui-plan.md, step 4)
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { chaptersOf, linesIn, pickNew, surpriseStart, followUp, firstSentence, MAX_CHAPTERS, SUR_PER_DAY } from '../js/openpage.js';
import { PIECES } from '../js/caro.js';
import { DRPIECES } from '../js/dragon.js';
import { WPIECES } from '../js/white.js';
import { DPIECES } from '../js/dtree.js';
import { GPIECES } from '../js/grunfeld.js';
import { NPIECES } from '../js/najdorf.js';
import { SW_PIECES } from '../js/starter-white.js';
import { goalHtml } from '../js/openui.js';
import { SB_DPIECES, SB_E4PIECES } from '../js/starter-black.js';

const white = (P = WPIECES.filter(x => !/^w-al-/.test(x.id))) => [{ key: 'white', name: 'White with 1.e4', P }, { key: 'najdorf', name: 'Open Sicilian', P: NPIECES }];
const ids = chapters => chapters.flatMap(c => linesIn(c).map(x => x.id)).sort();
const all = parts => parts.flatMap(p => p.P.map(x => x.id)).sort();

test('White: the Open Sicilian is one chapter of it, before the French; small groups share one chapter; no line is lost', () => {
  const parts = white(), ch = chaptersOf(parts);
  assert.ok(ch.length <= MAX_CHAPTERS, `${ch.length} chapters`);
  assert.deepEqual(ids(ch), all(parts));
  const titles = ch.map(c => c.title), os = titles.indexOf('Open Sicilian');
  assert.ok(os > 0);
  assert.equal(titles[os + 1], 'Against the French (1...e6)');
  assert.equal(titles[0], 'The start, and the Max Lange (3...Nf6)');
  assert.equal(titles.at(-1), 'Other lines');
  const open = ch[os];
  assert.ok(open.subs.length > 5 && open.subs.every(s => s.key === 'najdorf' && s.title));
  assert.equal(linesIn(open).length, NPIECES.length);
});

test('White with the Alapin back: its group stays, the Open Sicilian comes before the French, still few enough chapters', () => {
  const parts = white(WPIECES), ch = chaptersOf(parts);
  assert.ok(ch.length <= MAX_CHAPTERS);
  assert.deepEqual(ids(ch), all(parts));
  assert.ok(ch.some(c => c.title.startsWith('Against the Sicilian')));
});

test('a group that holds a line of his own is not the one put into "Other lines", however small it is', () => {
  const line = (group, i, own) => ({ id: `${group}-${i}`, group, moves: 'e4', ...(own ? { own: 'board' } : {}) });
  const sizes = { Start: 9, A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8 };
  const P = Object.entries(sizes).flatMap(([g, n]) => Array.from({ length: n }, (_, i) => line(g, i, g === 'A')));
  const ch = chaptersOf([{ key: 'white', name: 'White', P }]), titles = ch.map(c => c.title);
  assert.equal(ch.length, MAX_CHAPTERS);
  assert.ok(titles.includes('A'), titles.join());
  assert.deepEqual(ch.at(-1).subs.map(s => s.title), ['B', 'C']);
  assert.deepEqual(ids(ch), P.map(x => x.id).sort());
});

test('every other opening: at most 8 chapters, every line once, and each group keeps its sparring number', () => {
  for (const [key, P] of Object.entries({ caro: PIECES, dragon: DRPIECES, d: DPIECES, gr: GPIECES, najdorf: NPIECES, sw: SW_PIECES, sbd: SB_DPIECES, sbe: SB_E4PIECES })) {
    const parts = [{ key, name: key, P }], ch = chaptersOf(parts);
    assert.ok(ch.length <= MAX_CHAPTERS, `${key}: ${ch.length}`);
    assert.deepEqual(ids(ch), all(parts), key);
    const groups = [...new Set(P.map(x => x.group || ''))];
    for (const c of ch) for (const s of c.subs) {
      const n = +s.sid.split('-g')[1];
      assert.ok(s.sid.startsWith(key + '-g'));
      assert.deepEqual(s.lines, P.filter(x => (x.group || '') === groups[n]), s.sid);
    }
  }
});

test('a chapter is found by a line in it', () => {
  const ch = chaptersOf(white());
  assert.equal(ch.find(c => linesIn(c).some(x => x.id === NPIECES[0].id)).id, 'najdorf');
});

test('the next new line: the Open Sicilian first while the Alapin is parked, else the openings take turns', () => {
  const t = [{ key: 'white' }, { key: 'najdorf' }, { key: 'caro' }];
  assert.equal(pickNew([]), null);
  assert.equal(pickNew(t, { parked: true }).key, 'najdorf');
  assert.equal(pickNew(t, { parked: true, left: () => 0 }).key, 'white');
  assert.equal(pickNew(t, { newMoves: 0 }).key, 'white');
  assert.equal(pickNew(t, { newMoves: 8 }).key, 'najdorf');
  assert.equal(pickNew(t, { newMoves: 17 }).key, 'caro');
});

test('past the day\'s number there is still a next opening', () => {
  const learnable = [{ key: 'white' }, { key: 'najdorf' }];
  assert.ok(pickNew(learnable, { newMoves: 200, left: () => 0 }));
  assert.ok(pickNew(learnable, { parked: true, newMoves: 200, left: () => 0 }));
  assert.equal(pickNew([]), null);
});

// his surprise as the app keeps it: the position after his move, and the move
const item = (moves, id = 'sur-1') => {
  const c = new Chess(); let m;
  for (const san of moves.split(' ')) m = c.move(san);
  return { id, fen: c.fen(), lastUci: m.from + m.to };
};

test('a surprise starts from a line only where he leaves it', () => {
  const line = 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4';
  assert.equal(surpriseStart(line, 'w', item('e4 e5 Nf3 d6')), 3);
  assert.equal(surpriseStart(line, 'w', item('e4 c5')), 1);
  assert.equal(surpriseStart(line, 'w', item('e4 e5 Nf3 Nc6')), -1, 'the line\'s own move');
  assert.equal(surpriseStart(line, 'w', item('d4 d5')), -1, 'another opening');
  assert.equal(surpriseStart(line, 'b', item('e4 e5 Nf3 d6')), -1, 'the other colour\'s surprise');
  assert.equal(surpriseStart(line, 'w', item('e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d6')), 7, 'after the line\'s end');
  assert.equal(surpriseStart(line, 'w', { fen: item('e4 c5').fen, lastUci: '' }), -1);
  // Black: the move he should not have been surprised by is White's
  assert.equal(surpriseStart('e4 c6 d4 d5 e5', 'b', item('e4 c6 Nc3')), 2);
});

test('one surprise follows: the last line done, its deepest one, at most 3 a day, none he passed on', () => {
  const a = item('e4 c5', 'sur-a'), b = item('e4 e5 Nf3 d6', 'sur-b'), c = item('d4 Nf6', 'sur-c');
  const italian = { moves: 'e4 e5 Nf3 Nc6 Bc4', side: 'w' }, queens = { moves: 'd4 d5 c4', side: 'w' }, due = [a, b, c];
  assert.equal(followUp({ lines: [italian], due }).id, 'sur-b');
  assert.equal(followUp({ lines: [italian, queens], due }).id, 'sur-c');
  assert.equal(followUp({ lines: [italian], due, skip: new Set(['sur-b']) }).id, 'sur-a');
  assert.equal(followUp({ lines: [italian], due, asked: SUR_PER_DAY }), null);
  assert.equal(followUp({ lines: [italian], due: [c] }), null);
  assert.equal(followUp({ lines: [], due }), null);
});

test('the one sentence of a plan is its first one, with moves and numbers left whole', () => {
  assert.equal(firstSentence('Castle and play 3...c5. Then the bishop goes to 4.Bg5.'), 'Castle and play 3...c5.');
  assert.equal(firstSentence('One sentence only'), 'One sentence only');
  assert.equal(firstSentence('The main line. Then castle. And push.'), 'The main line. Then castle.');
  assert.equal(firstSentence('שחק עכשיו את \u2066c5\u2069.\u2069 ואז המשך.'), 'שחק עכשיו את \u2066c5\u2069.\u2069');
  for (const P of [...PIECES, ...DRPIECES, ...WPIECES, ...NPIECES]) {
    const one = firstSentence(P.plan.text);
    assert.ok(P.plan.text.startsWith(one) && /[.!?]$/.test(one), `${P.id}: ${one}`);
  }
});

test('lines of his under "Other lines" share the one chapter of that name with the small groups; its name is translated', () => {
  const [main] = white(), mine = { ...main.P[0], id: 'own-x', group: 'Other lines', own: 'x' };
  const ch = chaptersOf([{ ...main, P: [...main.P, mine] }]);
  assert.ok(ch.length <= MAX_CHAPTERS, `${ch.length} chapters`);
  assert.deepEqual(ch.map(c => c.title).filter(t => t === 'Other lines'), ['Other lines']);
  assert.ok(linesIn(ch.at(-1)).includes(mine));
  assert.ok(ch.at(-1).subs.every(x => x.title !== 'Other lines'));
  assert.doesNotMatch(goalHtml({ name: 'Other lines', n: 1, total: 2 }), /data-notr/);
});

test('the result’s next line says "in this opening" when the Openings button starts another', async () => {
  const { nextLabel } = await import('../js/openpage.js');
  const a = { id: 'a' }, b = { id: 'b' };
  assert.equal(nextLabel(a, a), 'Next:');
  assert.equal(nextLabel(a, b), 'Next in this opening:');
  assert.equal(nextLabel(a, undefined), 'Next:');
});
