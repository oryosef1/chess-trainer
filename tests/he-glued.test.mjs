// A line made of a computed sentence and a fixed one ("<why it fails> One more try.") is one text node: it has Hebrew when every sentence of
// it has, so no half of it stays in English.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { hasHebrew, heLine } = await import('../js/i18n.js');
const { provenWhy } = await import('../js/played.js');
const { dropLine } = await import('../js/truth.js');

const english = s => (s.match(/[A-Za-z]{3,}/g) || []);

test('a computed reason glued to "One more try." is all Hebrew', () => {
  // White's knight goes where a pawn takes it
  const why = provenWhy({ ok: false, fen: '6k1/5ppp/3p4/8/8/5N2/5PPP/6K1 w - - 0 1', uci: 'f3e5', after: { pv: ['d6e5'], t: 'cp', v: -300 }, bestLine: { pv: ['g2g3'], t: 'cp', v: 0 } });
  assert.ok(why, 'the reason is proved');
  const line = `${why} One more try.`;
  assert.ok(hasHebrew(line), line);
  assert.deepEqual(english(heLine(line).replace(/⁦[^⁩]*⁩/g, '')), [], heLine(line));
});

test('sentences glued elsewhere are all Hebrew too', () => {
  for (const line of [
    `${dropLine('Nf3', 80, 40)} Watch why on the board.`,
    'Not quite. One more try. Your move.',
    'Right: nothing of yours hangs. Your move.',
  ]) assert.ok(hasHebrew(line), line);
});

test('a line with one sentence that has no Hebrew stays as it is, never half and half', () => {
  const line = 'Your move. This sentence has no Hebrew anywhere at all.';
  assert.ok(!hasHebrew(line));
  assert.equal(heLine(line), line);
});

test('a move in a key of its own: "Undo Qxf6"', () => {
  for (const line of ['Undo Qxf6', 'Undo O-O', 'Undo e8=Q+', 'Retry last move', 'Move on']) assert.ok(hasHebrew(line), line);
});
