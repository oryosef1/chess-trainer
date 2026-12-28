// The day's credit as it is earned (js/plan.js creditDay): an answer counts once, whatever happens to the session after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creditDay, KIND_BLOCK } from '../js/plan.js';
import { mergeMeta } from '../js/merge.js';

const day = () => { const meta = { daily: { date: '2026-01-05' } }; return { meta, of: () => meta.daily }; };
const session = (secs, items, over = {}) => ({ kind: 'pun', secs, items, skill: null, at: 1000, ...over });
const B = KIND_BLOCK.pun;

test('crediting a session many times adds only what is new', () => {
  const d = day(), paid = { secs: 0, items: 0 };
  creditDay(d.of, session(40, 1), paid);
  creditDay(d.of, session(40, 1), paid); // (a save with nothing new)
  creditDay(d.of, session(95, 2), paid);
  creditDay(d.of, session(95, 2), paid); // (and the finish, which credits the same totals)
  assert.equal(d.meta.daily.blockSecs[B], 95);
  assert.equal(d.meta.daily.blockItems[B], 2);
  assert.deepEqual(paid, { secs: 95, items: 2 });
});

test('a reload, then the rest of the drill, then the finish: every answer once', () => {
  const d = day();
  creditDay(d.of, session(50, 2), { secs: 0, items: 0 }); // two answered, then the page is gone
  const paid = { secs: 0, items: 0 }; // the resumed session counts only its own answers
  creditDay(d.of, session(30, 1), paid);
  creditDay(d.of, session(80, 3), paid);
  assert.equal(d.meta.daily.blockItems[B], 5);
  assert.equal(d.meta.daily.blockSecs[B], 130);
});

test('nothing done adds nothing, and a clock that steps back takes nothing away', () => {
  const d = day(), paid = { secs: 0, items: 0 };
  assert.deepEqual(creditDay(d.of, session(0, 0), paid), { secs: 0, items: 0 });
  assert.deepEqual(d.meta.daily, { date: '2026-01-05' });
  creditDay(d.of, session(60, 2), paid);
  creditDay(d.of, session(20, 1), paid);
  assert.equal(d.meta.daily.blockSecs[B], 60);
  assert.equal(d.meta.daily.blockItems[B], 2);
  assert.deepEqual(paid, { secs: 60, items: 2 });
});

test('two copies of the same day merged do not add the same answers twice', () => {
  const a = day();
  creditDay(a.of, session(50, 2), { secs: 0, items: 0 });
  const base = structuredClone(a.meta), b = structuredClone(a.meta); // another tab or device starts from the synced copy
  creditDay(() => b.daily, session(30, 1), { secs: 0, items: 0 });
  for (const [x, y] of [[a.meta, b], [b, a.meta]]) {
    const m = mergeMeta(base, x, y);
    assert.equal(m.daily.blockItems[B], 3);
    assert.equal(m.daily.blockSecs[B], 80);
    assert.equal(mergeMeta(base, m, y).daily.blockItems[B], 3);
  }
});

test('a review counts in its own totals, and old saved days without the new fields still take credit', () => {
  const d = day();
  creditDay(d.of, session(70, 1, { kind: 'review', skill: 'review' }), { secs: 0, items: 0 });
  assert.equal(d.meta.daily.reviewItems, 1);
  assert.equal(d.meta.daily.reviewSecs, 70);
  assert.equal(d.meta.daily.ss.review, 70);
  assert.equal(d.meta.daily.lastAt, undefined);
});

// a helper a screen module calls but js/app.js does not hand it is a crash on that screen only
test('every screen module is given the pace helpers it calls', () => {
  const read = f => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
  const app = read('app.js');
  for (const [file, make] of [['rookcui.js', 'makeRookCUI'], ['structui.js', 'makeStructUI'], ['replyui.js', 'makeReplyUI'], ['blindui.js', 'makeSeeUI']]) {
    const call = app.indexOf(`${make}({`); assert.ok(call >= 0, make);
    const given = app.slice(call, app.indexOf('});', call));
    for (const [, name] of read(file).matchAll(/env\.(pace\w+)\(/g)) assert.ok(new RegExp(`\\b${name}\\b`).test(given), `${make} is not given ${name}`);
  }
});
