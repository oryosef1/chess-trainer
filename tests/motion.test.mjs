// js/motion.js: the pure parts (count-up start value, the label-pop seen-set, on() under webdriver and reduced motion).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/motion.js';

const stub = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const env = ({ webdriver = false, reduce = false, search = '' } = {}) => {
  stub('navigator', { webdriver });
  stub('location', { search });
  stub('matchMedia', q => ({ matches: reduce && /reduce/.test(q) }));
};

test('count-up start: the last value shown this session, else at most 20% below, never 0 for a rating', () => {
  assert.equal(M.countFrom(40, 50), 40);                       // last value shown
  assert.equal(M.countFrom(undefined, 100), 80);               // first time: 20% below
  assert.equal(M.countFrom(undefined, 1650, { rating: true }), 1320);
  assert.ok(M.countFrom(undefined, 12, { rating: true }) > 0);
  assert.equal(M.countFrom(undefined, 0), 0);
  assert.equal(M.countFrom(undefined, 87.3, { dec: 1 }), 69.9);
  assert.equal(M.countFrom(undefined, 3), 3); assert.equal(M.countFrom(undefined, 1), 1); // too small to count: no animation
  assert.ok(M.countFrom(undefined, 37) >= 37 * 0.8 - 1e-9 && M.countFrom(undefined, 37) < 37);
});

test('count-up: the same value again does not count again', () => {
  assert.equal(M.countFrom(50, 50), 50);
  assert.equal(M.willCount(50, 50), false);
  assert.equal(M.willCount(undefined, 100), true);
  assert.equal(M.willCount(40, 50), true);
});

test('parseCount finds the first number, its decimals and the text around it', () => {
  assert.deepEqual(M.parseCount('3 of 12 min done'), { pre: '', num: 3, dec: 0, post: ' of 12 min done' });
  assert.deepEqual(M.parseCount('87.3'), { pre: '', num: 87.3, dec: 1, post: '' });
  assert.deepEqual(M.parseCount('+10 XP'), { pre: '+', num: 10, dec: 0, post: ' XP' });
  assert.equal(M.parseCount('–'), null);
  assert.equal(M.parseCount(''), null);
});

test('label pop: once per key, never on a redraw', () => {
  M.resetSeen();
  assert.equal(M.popFirst('3:blunder'), true);
  assert.equal(M.popFirst('3:blunder'), false);
  assert.equal(M.popFirst('3:best'), true);
  assert.equal(M.popFirst('4:blunder'), true);
  assert.equal(M.popFirst(''), false);
  assert.equal(M.popFirst(undefined), false);
});

test('on(): off under reduced motion, off under webdriver unless ?motion', () => {
  env(); assert.equal(M.on(), true);
  env({ reduce: true }); assert.equal(M.on(), false);
  env({ webdriver: true }); assert.equal(M.on(), false);
  env({ webdriver: true, search: '?dev' }); assert.equal(M.on(), false);
  env({ webdriver: true, search: '?dev&motion' }); assert.equal(M.on(), true);
  env({ webdriver: true, reduce: true, search: '?dev&motion' }); assert.equal(M.on(), false);
  env({ search: '?dev' }); assert.equal(M.on(), true);
});

test('the API is there', () => {
  for (const k of ['enter', 'good', 'bad', 'count', 'pop', 'tick', 'skeleton', 'on']) assert.equal(typeof M[k], 'function', k);
});

test('skeleton keeps Loading… as the aria-label and has no text', () => {
  stub('document', { documentElement: { lang: 'en', dir: 'ltr' } });
  for (const kind of ['review', 'drill', 'lesson']) {
    const h = M.skeleton(kind);
    assert.match(h, /aria-label="Loading…"/);
    assert.doesNotMatch(h.replace(/<[^>]*>/g, ''), /\S/);
  }
  stub('document', { documentElement: { lang: 'he', dir: 'rtl' } });
  assert.match(M.skeleton('drill'), /aria-label="טוען…"/);
});

test('tick gives 8ms, only when asked', () => {
  const calls = []; stub('navigator', { vibrate: ms => calls.push(ms) });
  M.tick(false); assert.deepEqual(calls, []);
  M.tick(true); assert.deepEqual(calls, [8]);
});
