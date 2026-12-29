// The game review (js/explain.js) gives the same reason and the same price for a move as the coach's box (js/coachwords.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem() {} };
const { coachWhy, coachBetter, reviewReason } = await import('../js/coachwords.js');
const { explain, lessBest } = await import('../js/explain.js');
const { cause } = await import('../js/cause.js');
const { classifyGame, uciToSan } = await import('../js/core.js');
const { CAUSES, causeArgs } = await import('./cause-fixture.mjs');
const { BOXES } = await import('./coach-fixture.mjs');

const review = a => {
  const g = { startFen: a.fenBefore, color: a.me, san: [uciToSan(a.fenBefore, a.uci)], uci: [a.uci], clk: [], tc: '0', ev: [{ b: a.mine.pv[0], l: [a.mine] }, { b: a.reply.pv[0], l: [a.reply] }] };
  const e = classifyGame(g).events[0];
  return e ? { e, x: explain(g, e) } : null;
};
const BARE = l => l.length > 0 && (/^I found no single/.test(l[0]) || (l.length === 1 && /^His best answer is .*you are/.test(l[0])));
const ALL = [...Object.keys(CAUSES).map(k => [k, causeArgs(k)]), ...Object.entries(BOXES)];

test('a cause proved on the board leads the review, in the coach\'s words', () => {
  let n = 0;
  for (const [k, a] of ALL) {
    const r = review(a), c = cause(a), why = coachWhy(a).lines;
    if (!r || r.x.mate || r.x.swap || !c || c.kind === 'missed' || !why.join(' ').includes(c.text[0])) continue; // (only where the box gives this cause)
    assert.deepEqual(r.x.lines.slice(0, why.length), why, k);
    n++;
  }
  assert.ok(n >= 10, `only ${n} compared`);
});

test('where the coach has a reason, the review never says only how much worse it got', () => {
  let n = 0;
  for (const [k, a] of ALL) {
    const r = review(a);
    if (!r || r.x.mate || r.x.swap) continue;
    const why = coachWhy(a).lines;
    if (!why.length || BARE(why)) continue;
    // (a hint before the retry, where the box after keeping the move has only how much worse it got: the review says as much as that box)
    if (/there was (a (move|chance)|something to win) here/i.test(why[0]) && coachBetter(a).every(l => /^With \S+ you are /.test(l))) continue;
    assert.ok(r.x.lines.some(l => !/^(After \S+ you are |You were |With \S+ you are |His best answer is \S+\.$|I found no single |This one is beyond )/.test(l)), `${k}: ${r.x.lines.join(' / ')}`);
    n++;
  }
  assert.ok(n >= 30, `only ${n} compared`);
});

test('one fact once: where the coach leads, the review adds no second price, no second telling of his move and no lesson', () => {
  let n = 0;
  for (const [k, a] of ALL) {
    const r = review(a), why = coachWhy(a).lines, led = reviewReason(a);
    if (!r || r.x.mate || r.x.swap || !led || !led.cause) continue; // (a cause on the board always leads)
    const added = r.x.lines.slice(why.length), at = `${k}: ${r.x.lines.join(' / ')}`;
    const aside = /^(This one is beyond |Better was \S+: |His last move, |\S+ kept the |\S+ held on best|\S+ was the best answer)/, price = /^In the end (he wins|you get only) /;
    assert.ok(added.every(l => aside.test(l) || price.test(l)), at);
    if (added.some(l => price.test(l))) assert.doesNotMatch(why.join(' '), /\bwins (him )?(a|an|two|three|four|the) |\btakes it\b|\btaking your /, at); // (a price only where the coach names none)
    assert.equal(r.x.storyAt, undefined, at);
    const best = uciToSan(a.fenBefore, a.mine.pv[0]);
    if (why.join(' ').includes(best)) assert.deepEqual(added.filter(l => !/^(This one is beyond |His last move, \S+, was a mistake\.$)/.test(l) && !price.test(l)), [], at);
    n++;
  }
  assert.ok(n >= 20, `only ${n} compared`);
});

test('the lines for a retry never name the better move', () => {
  for (const [k, a] of ALL) {
    const r = review(a);
    if (!r) continue;
    const best = r.x.bestSan;
    for (const l of lessBest(r.x, best)) assert.ok(!l.includes(best), `${k}: ${l}`);
  }
});
