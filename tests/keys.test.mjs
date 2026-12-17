// Keys on a computer (js/keys.js, UX review 2026-12-17 finding 3): which key does what, and which button is the primary one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, pickPrimary } from '../js/keys.js';

test('Enter, H and Esc; nothing while typing, with a modifier or a key held down', () => {
  assert.equal(keyOf({ key: 'Enter' }), 'enter');
  assert.equal(keyOf({ key: 'Escape' }), 'back');
  assert.equal(keyOf({ key: 'h' }), 'hint'); assert.equal(keyOf({ key: 'H' }), 'hint');
  assert.equal(keyOf({ key: 'י', code: 'KeyH' }), 'hint', 'the H key on a Hebrew layout');
  assert.equal(keyOf({ key: 'Enter' }, { typing: true }), null, 'in a field Enter is the field\'s');
  assert.equal(keyOf({ key: 'h' }, { typing: true }), null);
  assert.equal(keyOf({ key: 'Enter', repeat: true }), null, 'a held key does not run through the screens');
  for (const m of ['ctrlKey', 'metaKey', 'altKey']) assert.equal(keyOf({ key: 'h', [m]: true }), null, m);
  for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End', ' ', 'b', 'Tab']) assert.equal(keyOf({ key }), null, key); // (A is 'analyze': tests/anahere.test.mjs)
});

test('the primary button: a marked one, else the last of the action bar, else the only one', () => {
  assert.equal(pickPrimary([]), -1);
  assert.equal(pickPrimary([{}]), 0, 'the only primary button of a panel (Next puzzle)');
  assert.equal(pickPrimary([{}, {}]), -1, 'two primary buttons outside the action bar: no guess');
  assert.equal(pickPrimary([{}, { bar: true }, { bar: true }]), 2, 'the action bar wins, its last button (Next in plan after Again)');
  assert.equal(pickPrimary([{ bar: true }, { marked: true }]), 1, 'a button marked data-key="enter" wins');
});
