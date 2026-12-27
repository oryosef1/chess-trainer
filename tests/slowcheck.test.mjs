// A check that takes long (js/bscreen.js slowCheck): "Show me" after a few seconds, and a check that answers late touches nothing
// of the one after it. A hand-made row stands in for the screen's button row.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slowCheck, offerShow } from '../js/bscreen.js';

const row = () => {
  const kids = [];
  return { kids, offShow: null, get firstChild() { return kids[0] || null; }, querySelectorAll: () => [],
    insertBefore: b => { kids.unshift(b); b.remove = () => { const i = kids.indexOf(b); if (i >= 0) kids.splice(i, 1); }; } };
};
const wait = ms => new Promise(r => setTimeout(r, ms));

test('slowCheck: a dropped check that answers after the next question leaves that question\'s "Show me" alone', async () => {
  globalThis.document = { createElement: () => ({ style: {} }) };
  const r = row();
  let late; const first = slowCheck(new Promise(res => { late = res; }), { row: r, drop: () => {}, delay: 1 });
  await wait(10); r.kids[0].onclick(); // "Show me": the first check is let go
  assert.deepEqual(await first, { ok: null, shown: true });
  offerShow(r, () => {}); // the next question's own offer, on the same row
  late({ ok: false }); await wait(5);
  assert.equal(r.kids.length, 1);
  delete globalThis.document;
});
