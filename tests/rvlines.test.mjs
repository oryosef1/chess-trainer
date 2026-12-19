// The review's side lines (js/rvlines.js): where a move goes (the game's, a step in a line, a new line, a fork), the numbers of a line's moves, the HTML
// of a line, and Hebrew for every word (js/rvlinestext.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { place, numbers, moveText, blockHtml, sameMove, legal, removeVar, make } = await import('../js/rvlines.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_RVLINES } = await import('../js/i18n-he-rvlines.js');
const { allSamples, T } = await import('../js/rvlinestext.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const { Chess } = await import('../lib/chess.js');

const game = ['e2e4', 'e7e5', 'g1f3', 'b8c6']; const fens = []; { const c = new Chess(); fens.push(c.fen()); for (const u of game) { c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }); fens.push(c.fen()); } }
const mk = () => ({ vars: [], seq: 0 });
const at = (rec, a, v = null, k = 0, fen = null) => ({ at: a, v, k, fen: fen || (v ? v.moves[k - 1].fen : fens[a]), gameUci: game });

test('the same move as the game steps on; another opens a line; the same line again steps into it', () => {
  const rec = mk();
  assert.equal(place(rec, at(rec, 2), 'g1f3').kind, 'game');
  assert.equal(rec.vars.length, 0);
  const a = place(rec, at(rec, 2), 'b1c3'); assert.equal(a.kind, 'new'); assert.equal(a.k, 1); assert.equal(a.v.at, 2);
  assert.equal(place(rec, at(rec, 2), 'b1c3').kind, 'step'); assert.equal(rec.vars.length, 1);
  assert.equal(place(rec, at(rec, 2), 'f1c4').kind, 'new'); assert.equal(rec.vars.length, 2); // several lines at one ply
  assert.equal(place(rec, at(rec, 2), 'e2e5'), null); // not a legal move
});
test('a line goes on, steps through its moves, and a different move inside it forks a line that shares the moves before', () => {
  const rec = mk(), a = place(rec, at(rec, 2), 'b1c3'), v = a.v;
  const b = place(rec, at(rec, 2, v, 1), 'g8f6'); assert.equal(b.kind, 'ext'); assert.equal(v.moves.length, 2);
  const c = place(rec, at(rec, 2, v, 2), 'f1c4'); assert.equal(c.kind, 'ext'); assert.equal(v.moves.length, 3);
  assert.equal(place(rec, at(rec, 2, v, 1), 'g8f6').kind, 'step'); // the line's own move again
  const f = place(rec, at(rec, 2, v, 1), 'f8c5'); assert.equal(f.kind, 'fork'); assert.equal(rec.vars.length, 2);
  assert.deepEqual(f.v.moves.map(m => m.uci), ['b1c3', 'f8c5']); assert.equal(f.v.at, 2); assert.equal(v.moves.length, 3);
  assert.equal(place(rec, at(rec, 2, v, 1), 'f8c5').kind, 'step'); assert.equal(f.v.moves.length, 2); // the fork found again, not made twice
  assert.equal(rec.vars.length, 2);
});
test('a line at the end of the game, and the promotion of a move is part of it', () => {
  const rec = mk(), a = place(rec, at(rec, 4), 'f1c4'); assert.equal(a.kind, 'new');
  assert.ok(sameMove('e7e8q', 'e7e8')); assert.ok(!sameMove('e7e8q', 'e7e8n'));
  assert.equal(legal(fens[0], 'e2e5'), null); assert.equal(legal(fens[0], 'e2e4').san, 'e4');
});
test('delete a line', () => { const rec = mk(); const a = place(rec, at(rec, 2), 'b1c3'); assert.ok(removeVar(rec, a.v.id)); assert.equal(rec.vars.length, 0); assert.ok(!removeVar(rec, 99)); });
test('the numbers: "6.Nc3" for White, "5...Nf6" for Black at the start of a line, Black bare after', () => {
  const w = numbers(fens[10 > 4 ? 0 : 0], 3); assert.deepEqual(w.map(x => x.white), [true, false, true]);
  assert.equal(moveText(w, 0, 'e4'), '1.e4'); assert.equal(moveText(w, 1, 'e5'), 'e5'); assert.equal(moveText(w, 2, 'Nf3'), '2.Nf3');
  const b = numbers(fens[1], 3); assert.equal(moveText(b, 0, 'e5'), '1...e5'); assert.equal(moveText(b, 1, 'Nf3'), '2.Nf3'); assert.equal(moveText(b, 2, 'Nc6'), 'Nc6');
});
test('the HTML of a line: LTR brackets, moves in bdi, a delete button, the move shown marked, no label icon until it is labelled', () => {
  const rec = mk(), a = place(rec, at(rec, 1), 'c7c5'); place(rec, at(rec, 1, a.v, 1), 'g1f3');
  a.v.moves[0].lab = { label: 'good' };
  const h = blockHtml(a.v, { cur: 2, fen0: fens[1], icon: (l, k) => `<i data-k="${k}">${l}</i>`, del: 'Delete this line', group: 'Your line' });
  assert.match(h, /dir="ltr"/); assert.match(h, /<bdi>1\.\.\.c5<\/bdi><i data-k="v1\.1">good<\/i>/); assert.match(h, /<button[^>]*class="rvm cur"[^>]*data-v="1:2"><bdi>2\.Nf3<\/bdi><\/button>/);
  assert.match(h, /data-vx="1" aria-label="Delete this line"/); assert.ok(h.indexOf('(') < h.indexOf('c5') && h.indexOf('c5') < h.lastIndexOf(')'));
});
test('Hebrew for every word of the lines, with the placeholders of its key, used', () => {
  for (const s of allSamples()) { const t = mask(s).t; assert.ok(HE[t], t); }
  for (const [k, v] of Object.entries(HE_RVLINES)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.ok(Object.values(T).includes(k), 'unused ' + k); }
});

// the label of a line's first move: both positions from the same search, never the game's deeper stored lines against a search made now
const START = new Chess().fen();
const line = (v, pv) => ({ t: 'c', v, pv });
function harness({ stored, shallow }) {
  const calls = [], g = { id: 'g1', san: ['e4'], uci: ['e2e4'], color: 'w', ev: [stored, null] };
  const after = new Chess(); after.move('d4');
  const rv = make({ id: 'g' + Math.random(), g, fens: [START, (() => { const c = new Chess(); c.move('e4'); return c.fen(); })()], LB: () => [], alive: () => true, change() {}, icon: () => '', book: () => null,
    search: async (fen, owner, front) => { calls.push({ fen, front }); return { b: null, l: [line(shallow(fen), [fen === START ? 'd2d4' : 'd7d5', 'g8f6'])] }; }, cancel() {}, quick: async () => 'a2a3', del: () => '', group: () => '' });
  return { rv, calls };
}
test('a quiet good first move of a line is not labelled worse than it is: its "before" is searched like its "after", not read from the deeper stored lines', async () => {
  // the stored (deep) lines like White at +90; a quick search sees +20 in both positions: the move d4 keeps it
  const stored = { b: 'e2e4', l: [line(90, ['e2e4', 'e7e5']), line(70, ['d2d4', 'd7d5']), line(60, ['g1f3', 'g8f6'])] };
  const { rv, calls } = harness({ stored, shallow: () => 20 });
  assert.equal(rv.play(0, 'd2d4').kind, 'new');
  await rv.judge();
  const lab = rv.move().lab;
  assert.ok(lab, 'labelled'); assert.ok(lab.loss < 1, 'loss ' + lab.loss); assert.ok(['best', 'excellent', 'good'].includes(lab.label), lab.label);
  assert.ok(calls.some(c => c.fen === START), 'the position before was searched');
});
test('a position he is no longer on is not kept pending: leaving the line drops its searches; the evaluation is pending ("…") until the search answers', async () => {
  const cancelled = [], g = { id: 'g2', san: ['e4'], uci: ['e2e4'], color: 'w', ev: [null, null] };
  let release; const gate = new Promise(r => { release = r; });
  const rv = make({ id: 'g' + Math.random(), g, fens: [START, new Chess().fen()], LB: () => [], alive: () => true, change() {}, icon: () => '', book: () => null,
    search: async () => { await gate; return { b: null, l: [line(20, ['d2d4'])] }; }, cancel: ow => cancelled.push(ow), quick: async () => 'a2a3', del: () => '', group: () => '' });
  rv.play(0, 'd2d4'); const j = rv.judge();
  assert.deepEqual(rv.evShown(), { w: 50, text: '…', pending: true });
  rv.leave(); assert.ok(cancelled.length >= 1, 'pending searches dropped');
  release(); await j;
});
test('the analysis board shares the moves a fork has in common (place with share), the game\'s moves are never touched', () => {
  const rec = mk(), a = place(rec, at(rec, 2), 'b1c3', m => m), v = a.v;
  place(rec, at(rec, 2, v, 1), 'g8f6', m => m);
  const f = place(rec, at(rec, 2, v, 1), 'f8c5', m => m);
  assert.equal(f.kind, 'fork'); assert.strictEqual(f.v.moves[0], v.moves[0], 'the shared first move is the same entry (its label is made once)');
  assert.deepEqual(game, ['e2e4', 'e7e5', 'g1f3', 'b8c6']);
  const g = place(mk(), { ...at(mk(), 2), v: null }, 'f1c4'); assert.equal(g.kind, 'new');
});
test('Hebrew for the analysis board\'s variation words', () => {
  for (const k of ['variation', 'delVar', 'backMain', 'tryVar']) assert.ok(HE_RVLINES[T[k]], k);
  assert.match(HE_RVLINES[T.variation], /וריאנט/); assert.ok(!/קו/.test(`${HE_RVLINES[T.variation]}${HE_RVLINES[T.delVar]}${HE_RVLINES[T.backMain]}${HE_RVLINES[T.tryVar]}`));
});
test('a line without its labels (the analysis board\'s Move feedback off)', () => {
  const rec = mk(), a = place(rec, at(rec, 1), 'c7c5'); a.v.moves[0].lab = { label: 'good' };
  const h = blockHtml(a.v, { cur: 0, fen0: fens[1], icon: (l) => `<i>${l}</i>`, del: 'x', group: 'g', labels: false });
  assert.ok(!/<i>good<\/i>/.test(h) && !/l-good/.test(h));
});
