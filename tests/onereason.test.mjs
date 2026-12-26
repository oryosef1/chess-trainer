// The one sentence of an opening move's reason is the one with the reason: "Step back now." says nothing by itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { oneLine } from '../js/bscreen.js';
import { NPIECES } from '../js/najdorf.js';
import { mask, unmaskHe } from '../js/i18n.js';
import { HE } from '../js/i18n-he.js';

const why = NPIECES.map(P => P.why && P.why.Bb3).find(t => t && t.startsWith('Step back now.'));

test('a bare first sentence gives way to the one that says why', () => {
  assert.equal(oneLine(why), 'With the bishop on c4, ...Nxe4 and then ...d5 would fork two of your pieces.');
});

test('in Hebrew the same sentence is taken', () => {
  const { t, keep } = mask(why), he = unmaskHe(HE[t], keep);
  const one = oneLine(he, 17, why);
  assert.match(one, /Nxe4/);
  assert.ok(he.includes(one));
});

test('a first sentence that points at something stays, and so does one followed by a plan', () => {
  assert.equal(oneLine('Attack e4 straight away. White must now decide: push e5 or exchange on d5.'), 'Attack e4 straight away.');
  assert.equal(oneLine('The only square. Next his knight takes your bishop on c8.'), 'The only square.');
  assert.equal(oneLine('Develop. The knight guards d5 and heads for g6.'), 'The knight guards d5 and heads for g6.');
});
