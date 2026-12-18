// Piece shapes (docs/specs/2026-12-19-shapes.md): the `shape` pref, the sprite files per set and shape, and the outline contrast.
// img/sets/sets.json "edge" holds each set's measured outline colour per family and piece colour (art/edgecheck.py reads the shipped
// sprites); each must stand out at 3:1 or more from BOTH square colours of the set, so a piece reads on a light and on a dark square.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PREF_DEF, migratePrefs, pieceFile, SHAPES, contrast } from '../js/looks.js';

const SETS = JSON.parse(readFileSync(new URL('../img/sets/sets.json', import.meta.url), 'utf8'));
const file = p => new URL('../' + p, import.meta.url);

test('the shape pref: classic by default, for everyone; studio kept; anything else classic', () => {
  assert.deepEqual(SHAPES, ['classic', 'studio']);
  assert.equal(PREF_DEF.shape, 'classic');
  assert.equal(migratePrefs(null).shape, 'classic');
  assert.equal(migratePrefs({ look: 'club', set: 'neon', lookAsked: true }).shape, 'classic'); // an existing profile with no shape yet
  assert.equal(migratePrefs({ shape: 'studio' }).shape, 'studio');
  assert.equal(migratePrefs({ shape: 'classic' }).shape, 'classic');
  assert.equal(migratePrefs({ shape: 'set' }).shape, 'classic');
  assert.equal(migratePrefs({ shape: 7 }).shape, 'classic');
  assert.equal(migratePrefs({ set: 'neon', shape: 'studio' }).set, 'neon'); // the set is its own pref
});

test('pieceFile: <set>.svg is the studio family, <set>-classic.svg the classic family; the old Classic set is one file', () => {
  assert.equal(pieceFile('neon', 'studio'), 'pieces/neon.svg');
  assert.equal(pieceFile('neon', 'classic'), 'pieces/neon-classic.svg');
  assert.equal(pieceFile('classic', 'studio'), 'pieces/standard.svg');
  assert.equal(pieceFile('classic', 'classic'), 'pieces/standard.svg');
});

test('all 23 sets ship both families, 12 pieces each, and the shipped classic sprites carry the CC BY-SA credit', () => {
  assert.equal(SETS.length, 23);
  for (const s of SETS) for (const shape of SHAPES) {
    const p = 'lib/cm-assets/' + pieceFile(s.id, shape);
    assert.ok(existsSync(file(p)), p);
    const txt = readFileSync(file(p), 'utf8');
    for (const id of ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp']) assert.ok(txt.includes(`<g id="${id}">`), `${p} has ${id}`);
    if (shape === 'classic') assert.match(txt, /CC BY-SA 3\.0/, p);
  }
});

// edge: the outline colour of a piece colour, then any rings the classic family was given outside it (art/rim.py): a square is met when ONE of them
// stands out from it at 3:1. The studio family is the earlier art, measured as it is; STUDIO_BELOW lists the pieces of it that do not meet 3:1 (a decision of
// art, not of code: redrawing a set's outline). The list must stay exactly the failures: a fix or a new failure changes it.
const STUDIO_BELOW = [
  'club w on light', 'club w on dark', 'club b on dark', 'study w on light', 'study w on dark', 'marble w on light', 'marble b on dark', 'lava w on light', 'lava b on light',
  'blueprint b on light', 'blueprint b on dark', 'jade w on light', 'jade b on dark', 'steam w on light', 'steam w on dark', 'steam b on light', 'space b on light',
  'space b on dark', 'cyber b on light', 'spooky w on light', 'ocean w on light', 'ocean w on dark',
];
const meets = (edge, sq) => edge.some(c => contrast(c, sq) >= 3);
test('outline contrast: every set, both piece colours: the classic shapes stand out from the light and from the dark square by 3:1', () => {
  const low = [];
  for (const s of SETS) for (const c of ['w', 'b']) {
    const e = s.edge && s.edge.classic && s.edge.classic[c];
    assert.ok(Array.isArray(e) && e.length >= 1 && e.every(x => /^#[0-9a-f]{6}$/.test(x)), `${s.id} classic ${c} has a measured edge`);
    for (const [q, sq] of [['light', s.light], ['dark', s.dark]]) if (!meets(e, sq)) low.push(`${s.id} classic ${c} on ${q}`);
  }
  assert.deepEqual(low, []);
});
test('outline contrast, studio shapes: the pieces below 3:1 are exactly the known list', () => {
  const low = [];
  for (const s of SETS) for (const c of ['w', 'b']) {
    const e = s.edge && s.edge.studio && s.edge.studio[c];
    assert.ok(Array.isArray(e) && e.length === 1, `${s.id} studio ${c} has a measured edge`);
    for (const [q, sq] of [['light', s.light], ['dark', s.dark]]) if (!meets(e, sq)) low.push(`${s.id} ${c} on ${q}`);
  }
  assert.deepEqual(low, STUDIO_BELOW);
});

test('LICENSES.md names the cburnett source and its licence, and Settings shows the credit', () => {
  const l = readFileSync(file('LICENSES.md'), 'utf8');
  assert.match(l, /cburnett/i); assert.match(l, /CC BY-SA 3\.0/); assert.match(l, /-classic\.svg/);
  assert.match(readFileSync(file('js/app.js'), 'utf8'), /Classic shapes: the cburnett pieces by Colin M\.L\. Burnett, CC BY-SA 3\.0\./);
});
