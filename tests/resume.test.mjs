// js/resume.js: where he is in a multi-step screen, kept on this device across a reload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeResume, contentId, KEY, TTL_MS } from '../js/resume.js';

function memory() {
  const m = new Map();
  return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}
const make = (o = {}) => {
  const store = memory(), clock = { t: 1000 }, who = { id: 'a:main' };
  return { store, clock, who, AT: makeResume({ storage: () => store, now: () => clock.t, scope: () => who.id, ...o }) };
};

test('a saved step comes back with its state, under a key of this device only', () => {
  const { AT, store } = make();
  AT.save('course:#lesson-x', 'c1', 3, { by: { 1: { f: 0 } } });
  assert.deepEqual(AT.load('course:#lesson-x', 'c1'), { id: 'c1', step: 3, at: 1000, by: { 1: { f: 0 } } });
  assert.deepEqual([...store.m.keys()], [`${KEY}a:main:course:#lesson-x`]);
  assert.equal(AT.load('course:#lesson-y', 'c1'), null);
});

test('another account or profile does not see it', () => {
  const { AT, who } = make();
  AT.save('f', 'c', 2);
  who.id = 'b:main';
  assert.equal(AT.load('f', 'c'), null);
  who.id = 'a:main';
  assert.equal(AT.load('f', 'c').step, 2);
});

test('it is thrown away 24 hours after the last step', () => {
  const { AT, store, clock } = make();
  AT.save('f', 'c', 2);
  clock.t += TTL_MS - 1;
  assert.equal(AT.load('f', 'c').step, 2);
  AT.save('f', 'c', 3); // a step taken: the day starts again
  clock.t += TTL_MS - 1;
  assert.equal(AT.load('f', 'c').step, 3);
  clock.t += 1;
  assert.equal(AT.load('f', 'c'), null);
  assert.equal(store.m.size, 0);
});

test('it is thrown away when the content is not the one it was saved for', () => {
  const { AT, store } = make();
  const steps = ['show|fen1', 'find|fen2'], before = contentId(steps);
  AT.save('f', before, 1);
  assert.notEqual(contentId([...steps, 'sum|']), before, 'another number of steps');
  assert.notEqual(contentId(['show|fen1', 'find|fen3']), before, 'another position');
  assert.equal(contentId([...steps]), before);
  assert.equal(AT.load('f', contentId(['show|fen1', 'find|fen3'])), null);
  assert.equal(store.m.size, 0);
});

test('clear forgets the place: a finished flow starts at its beginning', () => {
  const { AT } = make();
  AT.save('f', 'c', 2);
  AT.clear('f');
  assert.equal(AT.load('f', 'c'), null);
});

test('has: a place is kept for this flow, for a day', () => {
  const { AT, store } = make();
  assert.equal(AT.has('f'), false);
  AT.save('f', 'c', 2);
  assert.equal(AT.has('f'), true);
  assert.equal(AT.has('g'), false);
  const k = [...store.m.keys()][0];
  store.m.set(k, JSON.stringify({ ...JSON.parse(store.m.get(k)), at: -TTL_MS * 2 }));
  assert.equal(AT.has('f'), false);
  store.m.set(k, 'not json');
  assert.equal(AT.has('f'), false);
});

test('what is not ours is not a place', () => {
  const { AT, store } = make();
  for (const bad of ['{', 'null', '7', JSON.stringify({ id: 'c', step: -1, at: 1000 }), JSON.stringify({ id: 'c', step: '2', at: 1000 })]) {
    store.setItem(`${KEY}a:main:f`, bad);
    assert.equal(AT.load('f', 'c'), null, bad);
  }
});

test('storage that throws, or is not there, is as if nothing was ever kept', () => {
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } };
  for (const storage of [() => broken, () => { throw new Error('denied'); }, () => undefined]) {
    const AT = makeResume({ storage });
    assert.doesNotThrow(() => AT.save('f', 'c', 1));
    assert.equal(AT.load('f', 'c'), null);
    assert.doesNotThrow(() => AT.clear('f'));
    assert.deepEqual(AT.page('f', 'c', true), { at: null, straight: false });
  }
});

test('a lesson page with its play screen: a fresh load opens the screen he was on, Back from it stays on the page', () => {
  const { AT, store } = make();
  const onScreen = () => AT.save('eg:x', 'c', 1, { on: true });
  // a fresh load while a position was on the board
  onScreen();
  assert.equal(AT.page('eg:x', 'c', true).straight, true);
  // Back from the play screen, in the same load: the lesson page, and a reload there stays there (the place is kept for Play)
  onScreen(); AT.playing('eg:x');
  assert.equal(AT.page('eg:x', 'c', true).straight, false);
  assert.equal(AT.page('eg:x', 'c', true).straight, false);
  assert.equal(AT.load('eg:x', 'c').step, 1);
  // opened from its list, not by a load: the page
  onScreen();
  assert.equal(AT.page('eg:x', 'c', false).straight, false);
  // after the address changed, a play screen of before is not a Back any more
  AT.playing('eg:x'); AT.away(); onScreen();
  assert.equal(AT.page('eg:x', 'c', true).straight, true);
  assert.equal(store.m.size, 1);
});
