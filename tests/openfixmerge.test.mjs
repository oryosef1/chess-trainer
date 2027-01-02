// The opening fixer's two stored documents (fix-checks, fix-log): merged entry by entry between devices, and read back whole (js/shape.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeOwn, isOwnDoc } from '../js/own.js';
import { checkDoc } from '../js/shape.js';
import { CHECKS_ID, LOG_ID } from '../js/fixer.js';

const checks = (last, entries) => ({ id: CHECKS_ID, kind: 'fixchk', last, checks: entries });
const log = (last, fixes, said = {}) => ({ id: LOG_ID, kind: 'fixlog', last, fixes, said });

test('two devices: the checks of both are kept, the later of one position wins', () => {
  const a = checks(100, { p1: { at: 100, d: 18, b: 'e2e4', w: { e2e4: 30 } }, p2: { at: 90, d: 18, b: 'd2d4', w: { d2d4: 10 } } });
  const b = checks(200, { p2: { at: 200, d: 18, b: 'd2d4', w: { d2d4: 25, c2c4: 5 } }, p3: { at: 150, d: 18, b: 'g1f3', w: { g1f3: 0 } } });
  for (const out of [mergeOwn(a, b), mergeOwn(b, a)]) {
    assert.deepEqual(Object.keys(out.checks).sort(), ['p1', 'p2', 'p3']);
    assert.equal(out.checks.p2.at, 200);
    assert.equal(out.checks.p2.w.c2c4, 5);
    assert.equal(out.last, 200);
  }
});

test('two devices: a fix made on either is never lost', () => {
  const a = log(100, { x: { at: 100, uci: 'e2e4' } }), b = log(50, { y: { at: 50, uci: 'd2d4' } }, { 'c-b-e4': { at: 50 } });
  for (const out of [mergeOwn(a, b), mergeOwn(b, a)]) {
    assert.deepEqual(Object.keys(out.fixes).sort(), ['x', 'y']);
    assert.deepEqual(Object.keys(out.said), ['c-b-e4']);
  }
  assert.equal(mergeOwn(log(1, { x: { at: 1, uci: 'a' } }), log(2, { x: { at: 2, uci: 'b' } })).fixes.x.uci, 'b');
});

test('both are documents of the merged kind and pass the shape check; a bad entry is left out and kept aside', () => {
  const c = checks(1, { p: { at: 1, d: 18, b: 'e2e4', w: { e2e4: 1 } } }), f = log(1, { p: { at: 1, uci: 'e2e4' } });
  for (const doc of [c, f]) { assert.ok(isOwnDoc(doc)); assert.equal(checkDoc('deck', doc.id, structuredClone(doc)).bad, false); }
  const r = checkDoc('deck', CHECKS_ID, checks(1, { p: { at: 1 }, q: 7 }));
  assert.equal(r.bad, true);
  assert.deepEqual(Object.keys(r.doc.checks), ['p']);
  assert.deepEqual(r.kept.checks, { q: 7 });
});

test('two devices with 300 checks each: the merge keeps the newest 400, whatever the order', () => {
  const many = (name, odd) => checks(600 + odd, Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`${name}${i}`, { at: 2 * i + 1 + odd }])));
  const a = many('a', 0), b = many('b', 1), out = mergeOwn(a, b);
  assert.equal(Object.keys(out.checks).length, 400);
  assert.equal(Math.min(...Object.values(out.checks).map(e => e.at)), 201);
  assert.deepEqual(mergeOwn(b, a).checks, out.checks);
  assert.equal(mergeOwn(out, b), out, 'nothing new: the same document, no write');
});
