// Piece shapes (docs/specs/2026-12-19-shapes.md): the `shape` pref, the sprite files per set and shape, and the outline contrast.
// img/sets/sets.json "edge" holds each set's measured outline colour per family and piece colour (art/edgecheck.py reads the shipped
// sprites); each must stand out at 3:1 or more from BOTH square colours of the set, so a piece reads on a light and on a dark square.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { PREF_DEF, migratePrefs, pieceFile, SHAPES, contrast, oklabL, oklabE } from '../js/looks.js';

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

// edge: the outline colour of a piece colour, then any rings painted outside it (art/rim.py, in both families): a square is met when ONE of them
// stands out from it at 3:1 (sets.json "edge", measured by art/export_app.py and art/rim_studio.py).
const meets = (edge, sq) => edge.some(c => contrast(c, sq) >= 3);
test('outline contrast: every set, both shapes, both piece colours: 3:1 from the light and from the dark square', () => {
  const low = [];
  for (const s of SETS) for (const fam of SHAPES) for (const c of ['w', 'b']) {
    const e = s.edge && s.edge[fam] && s.edge[fam][c];
    assert.ok(Array.isArray(e) && e.length >= 1 && e.every(x => /^#[0-9a-f]{6}$/.test(x)), `${s.id} ${fam} ${c} has a measured edge`);
    for (const [q, sq] of [['light', s.light], ['dark', s.dark]]) if (!meets(e, sq)) low.push(`${s.id} ${fam} ${c} on ${q}`);
  }
  assert.deepEqual(low, []);
});

test('LICENSES.md names the cburnett source and its licence, and Settings shows the credit', () => {
  const l = readFileSync(file('LICENSES.md'), 'utf8');
  assert.match(l, /cburnett/i); assert.match(l, /CC BY-SA 3\.0/); assert.match(l, /-classic\.svg/);
  const app = readFileSync(file('js/app.js'), 'utf8');
  for (const need of ['Colin M.L. Burnett', 'Rfc1394', 'creativecommons.org/licenses/by-sa/3.0/', 'CC&nbsp;BY-SA&nbsp;3.0', '<bdi dir="ltr">']) assert.ok(app.includes(need), need);
  assert.match(l, /Rfc1394/);
});

// Fill tone (sets.json "fill": the mean interior colour of each piece colour, measured by art/fillcheck.py on the shipped sprites, a see-through piece over the mean of
// its squares). A piece must not vanish into its squares or into the other side:
//  - each colour's fill is at least 20 apart (OKLab L, 0..100) from one of the set's squares (no white piece can differ by 20 from a near-white square, so the better
//    of the two counts and the ring carries the other), or it is edged so strongly (3.5:1 to 4.5:1 or more on both squares, edge and rings together) that the fill is not what holds it;
//  - white and black fills are at least 30 apart in lightness, or in lightness and chroma together (OKLab distance), or their outlines are 40 apart (Neon's cyan and pink).
// FILL_EXCEPTIONS are the pieces that do not meet it and are not redrawn: Gold & Silver is told apart by hue alone, by design; the studio pieces of
// Candy, Chalk, Jade, Steam and Pixel are the older art (the classic family of each was repainted to pass). The list must stay exactly the failures.
const FILL_EXCEPTIONS = [
  'metal classic white to black', 'metal studio white to black', 'candy studio white to black', 'pixel studio white to black', 'chalk studio white to black', 'jade studio white to black', 'steam studio white to black',
];
test('fill tone: 20 (OKLab L) from a square, white and black 30 apart, both shapes, all sets', () => {
  const bad = [], lowest = [];
  for (const s of SETS) for (const fam of SHAPES) {
    const f = s.fill && s.fill[fam], ed = s.edge[fam];
    assert.ok(f && /^#[0-9a-f]{6}$/.test(f.w) && /^#[0-9a-f]{6}$/.test(f.b), `${s.id} ${fam} has a measured fill`);
    const sq = [s.light, s.dark];
    const gap = c => Math.max(...sq.map(q => Math.abs(oklabL(f[c]) - oklabL(q))));
    const edge = c => Math.min(...sq.map(q => Math.max(...ed[c].map(x => contrast(x, q)))));
    const wb = Math.max(Math.abs(oklabL(f.w) - oklabL(f.b)), oklabE(f.w, f.b)), eo = oklabE(ed.w[0], ed.b[0]);
    lowest.push(`${s.id} ${fam}: fill to square ${Math.min(gap('w'), gap('b')).toFixed(0)}, white to black ${Math.max(wb, 0).toFixed(0)}`);
    for (const [c, name] of [['w', 'white'], ['b', 'black']]) if (gap(c) < 20 && edge(c) < 3.5) bad.push(`${s.id} ${fam} ${name} fill to squares`);
    if (wb < 30 && eo < 40) bad.push(`${s.id} ${fam} white to black`);
  }
  console.log('# fill tone, lowest per set:\n# ' + lowest.join('\n# '));
  assert.deepEqual(bad, FILL_EXCEPTIONS);
});
