// The review's side lines (js/rvlines.js): where a move goes (the game's, a step in a line, a new line, a fork), the numbers of a line's moves, the HTML
// of a line, and Hebrew for every word (js/rvlinestext.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { place, numbers, moveText, blockHtml, sameMove, legal, removeVar } = await import('../js/rvlines.js');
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
