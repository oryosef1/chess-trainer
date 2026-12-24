// A move labelled Brilliant, Great, Best, Excellent or Good is never followed by "Best was X": the label says it was best or close.
// ("Re1 is best. Best was Nbd2." on the analysis board, 2026-12-20.) The equal alternative is "X was just as good.", a slightly better one
// "The engine slightly preferred X."
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T } from '../js/reviewtext.js';
import { HE_REVIEW } from '../js/i18n-he-review.js';
import { Chess } from '../lib/chess.js';
import { moveWords } from '../js/anacoach.js';

test('altLine: no Best-class label (Brilliant, Great, Best) says "Best was"; equal alternative', () => {
  for (const l of ['brilliant', 'great', 'best']) {
    const s = T.altLine(l, 'Nbd2');
    assert.equal(s, 'Nbd2 was just as good.', l);
    assert.ok(!/best was/i.test(s), l);
  }
});

test('altLine: Excellent and Good say the engine slightly preferred the other move', () => {
  for (const l of ['excellent', 'good']) assert.equal(T.altLine(l, 'Nbd2'), 'The engine slightly preferred Nbd2.', l);
});

test('the coach builders (the review step; the analysis board and the review lines through js/anacoach.js) use altLine for a Best/Excellent/Good label, never bestWas', () => {
  const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');
  const hits = read('../js/app.js').split('\n').filter(l => l.includes("['best', 'excellent', 'good'].includes(label)"));
  assert.ok(hits.length >= 1, 'app.js: the review step\'s Best/Excellent/Good branch is there');
  for (const l of hits) { assert.ok(!/bestWas/.test(l), l.trim()); assert.ok(/altLine\(label,/.test(l), l.trim()); }
  for (const f of ['../js/app.js', '../js/rvlines.js']) assert.ok(/moveWords\(/.test(read(f)), f + ' builds its lines with moveWords');
});

test('moveWords: the other move is told with altLine for every Best/Excellent/Good label, for either side', () => {
  const fenBefore = new Chess().fen(), c = new Chess(); c.move('d4');
  const before = { b: 'e2e4', l: [{ t: 'c', v: 30, pv: ['e2e4'] }] }, after = { b: 'd7d5', l: [{ t: 'c', v: 20, pv: ['d7d5'] }] };
  for (const label of ['best', 'excellent', 'good']) for (const mine of [true, false]) {
    const { lines } = moveWords({ fenBefore, fenAfter: c.fen(), uci: 'd2d4', san: 'd4', before, after, label, loss: 1, wb: 53, wa: 52, best: 'e2e4', mine });
    assert.deepEqual(lines, [T.altLine(label, 'e4')], label);
  }
});

test('the two new sentences have their Hebrew', () => {
  for (const k of ['⟦0⟧ was just as good.', 'The engine slightly preferred ⟦0⟧.']) assert.ok(HE_REVIEW[k], k);
});
