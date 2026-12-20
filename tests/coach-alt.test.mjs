// A move labelled Brilliant, Great, Best, Excellent or Good is never followed by "Best was X": the label says it was best or close.
// ("Re1 is best. Best was Nbd2." on the analysis board, 2026-12-20.) The equal alternative is "X was just as good.", a slightly better one
// "The engine slightly preferred X."
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { T } from '../js/reviewtext.js';
import { HE_REVIEW } from '../js/i18n-he-review.js';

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

test('the three coach builders (review, analysis board, review lines) use altLine for a Best/Excellent/Good label, never bestWas', () => {
  for (const f of ['../js/app.js', '../js/rvlines.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8').split('\n');
    const hits = src.filter(l => l.includes("['best', 'excellent', 'good'].includes(label)"));
    assert.ok(hits.length >= (f.endsWith('app.js') ? 2 : 1), f + ': the Best/Excellent/Good branch is there');
    for (const l of hits) { assert.ok(!/bestWas/.test(l), f + ': ' + l.trim()); assert.ok(/altLine\(label,/.test(l), f + ': ' + l.trim()); }
  }
});

test('the two new sentences have their Hebrew', () => {
  for (const k of ['⟦0⟧ was just as good.', 'The engine slightly preferred ⟦0⟧.']) assert.ok(HE_REVIEW[k], k);
});
