// Course questions (fixes B2): the right answer is not the longest by habit, and the options are shuffled each time they are shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { COURSES } = await import('../js/courses.js');
const picks = COURSES.flatMap(c => c.steps.filter(s => s.t === 'pick').map(s => ({ course: c.id, ...s })));

test('every pick question has 3 options and exactly one right answer', () => {
  assert.ok(picks.length >= 10);
  for (const p of picks) { assert.equal(p.options.length, 3, p.course); assert.equal(p.options.filter(o => o.ok).length, 1, p.course); }
});

test('the right option is not the longest by habit, and never much longer than the others', () => {
  let longest = 0;
  for (const p of picks) {
    const len = p.options.map(o => o.t.length), right = p.options.findIndex(o => o.ok), maxWrong = Math.max(...len.filter((_, i) => i !== right));
    if (len[right] > maxWrong) longest++;
    assert.ok(len[right] <= maxWrong * 1.35, `${p.course}: the right answer (${len[right]}) is much longer than the longest wrong one (${maxWrong})`);
    assert.ok(Math.max(...len) <= Math.min(...len) * 2.2, `${p.course}: option lengths differ too much (${len.join('/')})`);
  }
  // by chance 1 in 3 is the longest
  assert.ok(longest <= Math.ceil(picks.length / 2), `the right answer is the longest in ${longest} of ${picks.length}`);
});

test('vCourse shuffles the options each time it draws them', () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(src, /shuffle\(st\.options\.map\(\(o, k\) => k\)\)/);
});
