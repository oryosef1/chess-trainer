// "Check his reply": every sentence of js/replytext.js has Hebrew, every Hebrew string keeps its placeholders and is used, the glossary words hold,
// and the module is wired (service worker, index, dictionary, plan kinds, the skill).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_REPLY } = await import('../js/i18n-he-reply.js');
const { allSamples } = await import('../js/replytext.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const read = f => readFileSync(new URL(f, import.meta.url), 'utf8');

test('every sentence of Check his reply has Hebrew', () => {
  const miss = []; let n = 0;
  for (const s of allSamples()) { const t = mask(s).t; n++; if (!HE[t]) miss.push(t); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 30);
});
test('Hebrew keeps the placeholders of its English key, has Hebrew letters, and every key is used', () => {
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_REPLY)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k);
    assert.ok(used.has(k) || HE[k], 'unused key ' + k);
  }
});
test('the words follow the glossary (move is מסע, check is שח, capture is לקיחה)', () => {
  for (const v of Object.values(HE_REPLY)) assert.ok(!/מהלך|אכילה|תופס|פין\b|נעיצה|קו /.test(v), v);
});
test('it is wired: shell, index, dictionary, the plan kind, the skill and the Today and Train rows', async () => {
  const sw = read('../sw.js'), idx = read('../index.html'), app = read('../js/app.js');
  for (const f of ['./js/reply.js', './js/replytext.js', './js/replyui.js', './js/i18n-he-reply.js', './css/reply.css']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/reply.js', 'js/replytext.js', 'js/replyui.js', 'css/reply.css']) assert.ok(idx.includes(f), f);
  assert.match(read('../js/i18n-he.js'), /from '\.\/i18n-he-reply\.js'/);
  assert.match(app, /from '\.\/replyui\.js'/); assert.match(app, /rcdrill: a => RCD\.run/); assert.match(app, /href: '#rcdrill'/); assert.match(app, /act: 'rc'/);
  const PL = await import('../js/plan.js'), SK = await import('../js/skills.js'), SKT = await import('../js/skilltext.js');
  assert.equal(PL.KIND_BLOCK.rc, 'calc'); assert.ok(PL.START_PACE.rc > 0); assert.equal(SK.KIND_SKILL.rc, 'threats');
  assert.ok(SK.ENTRY.threats.some(e => e.task === 'rc' && e.kind === 'rc')); assert.ok(SKT.TRAINERS.threats.includes('Check his reply'));
});
