// The day's credit as it is earned (js/plan.js creditDay): an answer counts once, whatever happens to the session after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creditDay, KIND_BLOCK, makeTimer, noteWrite, noteTaken, noteDrop, notesCredit } from '../js/plan.js';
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

// The 45 s timer and a page put away write a note in the browser, never the database (js/plan.js noteWrite)
const browser = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
const TODAY = '2026-01-05', PRE = 'ctPace:u1::';
const page = (id, now = 0, kind = 'pun') => ({ t: makeTimer(kind, now), skill: null, paid: { secs: 0, items: 0 }, key: PRE + id, note: 0 });
const write = (st, p, now, date = TODAY) => noteWrite(st, p, { now, date, skill: null });
const credit = (d, p, now) => { noteTaken(st0, p); creditDay(d.of, { kind: p.t.kind, secs: p.t.secs(now), items: 0, skill: null, at: now }, p.paid); noteDrop(st0, p); };
let st0;

test('a note holds only the time no save has, never more than the timer, and goes with the save that carries it', () => {
  st0 = browser();
  const d = day(), p = page('a');
  write(st0, p, 40000); write(st0, p, 60000);
  assert.equal(JSON.parse(st0.getItem(p.key)).secs, 60);
  assert.deepEqual(d.meta.daily, { date: TODAY }, 'the timer credits nothing');
  credit(d, p, 70000);
  assert.equal(st0.length, 0);
  write(st0, p, 80000);
  assert.equal(JSON.parse(st0.getItem(p.key)).secs, 10);
  assert.equal(d.meta.daily.blockSecs[B] + 10, Math.round(p.t.secs(80000)));
});

test('reload: the note of the closed page is credited once, at the next start', () => {
  st0 = browser();
  const d = day();
  write(st0, page('a'), 50000);
  assert.equal(notesCredit(st0, PRE, TODAY, d.of), true);
  assert.equal(notesCredit(st0, PRE, TODAY, d.of), false);
  assert.equal(d.meta.daily.blockSecs[B], 50);
  assert.equal(st0.length, 0);
});

test('two tabs: a note another page took is not credited again by the page that wrote it', () => {
  st0 = browser();
  const d = day(), a = page('a');
  write(st0, a, 50000);
  assert.equal(notesCredit(st0, PRE, TODAY, d.of), true); // a second tab starts
  write(st0, a, 75000); // the first goes on: only what came after
  assert.equal(JSON.parse(st0.getItem(a.key)).secs, 25);
  assert.equal(notesCredit(st0, PRE, TODAY, d.of), true);
  credit(d, a, 80000);
  assert.equal(d.meta.daily.blockSecs[B], 80, 'each second once');
});

test('a note of another day is dropped, and so is one of another account or profile left alone', () => {
  st0 = browser();
  const d = day();
  write(st0, page('a'), 50000, '2026-01-04');
  st0.setItem('ctPace:u2::b', JSON.stringify({ date: TODAY, kind: 'pun', secs: 9 }));
  st0.setItem(PRE + 'c', 'not a note');
  assert.equal(notesCredit(st0, PRE, TODAY, d.of), false);
  assert.deepEqual(d.meta.daily, { date: TODAY });
  assert.equal(st0.length, 1, "the other account's note is not read");
});

test('no storage, or one that refuses: nothing is thrown', () => {
  const p = page('a'), bad = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); }, removeItem: () => { throw new Error('no'); } };
  for (const st of [null, bad]) { write(st, p, 50000); p.note = 5; noteTaken(st, p); noteDrop(st, p); assert.equal(notesCredit(st, PRE, TODAY, day().of), false); }
});

test('the notes are removed with the other local copies at sign-out and erase', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const line = app.slice(app.indexOf('function forgetAccount()')).split('\n')[0];
  const re = new RegExp(line.match(/\/(\^\(ctCfg.*?)\/\.test\(k\)/)[1]);
  assert.ok(re.test('ctPace:u1::dev.x1'), line);
});

test('the timer and a page put away write no settings', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const keep = app.slice(app.indexOf('const paceKeep =')).split('\n')[0];
  assert.ok(!/saveMeta|paceCredit/.test(keep), keep);
  assert.match(app, /const putAway = \(\) => \{ paceKeep\(\); store\.sendHeld\(\); store\.journalFlush\(\); \};/); // (both send only what was already saved)
});

test('the placement test is done with its last answer, before Next', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const t = app.slice(app.indexOf('function placeTest()'), app.indexOf('onFinish:', app.indexOf('function placeTest()')));
  assert.match(t, /answers\.length >= ids\.length\) S\.meta\.placeDone = localDate\(\)/);
});
