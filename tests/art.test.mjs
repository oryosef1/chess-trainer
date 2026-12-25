// Our own art (docs/specs/2026-12-17-looks.md, "Our own art", lane D): the 23 sets, the move-label badges, no Modern (staunty) left,
// the set preference and its migration, coordinates that read on every set, the service worker's art caching.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { migratePrefs, PREF_DEF, resolveSet, LOOK_SET, LOOK_IDS, classicBoard, coordColours, darkSet } from '../js/looks.js';
import { LABELS } from '../js/review.js';
import { HE } from '../js/i18n-he.js';

const path = f => new URL('../' + f, import.meta.url);
const read = f => readFileSync(path(f), 'utf8');
const has = f => existsSync(path(f));
const SETS = JSON.parse(read('img/sets/sets.json'));
const IDS = SETS.map(s => s.id);
const PIECES = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
const HEX = /^#[0-9a-f]{6}$/i;
const lum = h => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('sets.json: 23 sets in gallery order, the looks\' own first, each with its fields', () => {
  assert.equal(SETS.length, 23);
  assert.deepEqual(IDS.slice(0, 3), ['club', 'arcade', 'study'], 'the three looks\' own sets come first');
  assert.equal(new Set(IDS).size, IDS.length, 'ids are unique');
  for (const s of SETS) {
    assert.match(s.id, /^[a-z]+$/, `${s.id}: a plain id`);
    assert.ok(typeof s.name === 'string' && s.name.length > 1, `${s.id}: a name`);
    assert.equal(typeof s.board, 'boolean', `${s.id}: board is true or false`);
    assert.equal(typeof s.pixel, 'boolean', `${s.id}: pixel is true or false`);
    assert.match(s.light, HEX, `${s.id}: light`); assert.match(s.dark, HEX, `${s.id}: dark`);
  }
  assert.equal(SETS.filter(s => s.board).length, 22, '22 sets have a board image');
  assert.equal(SETS.find(s => s.id === 'study').board, false, 'Study fills its squares with its colours');
  assert.ok(!IDS.includes('classic') && !IDS.includes('look') && !IDS.includes('staunty'), 'no set takes a reserved name');
});

test('every set has a sprite with the 12 pieces, a tile, and its board image when it has one', () => {
  for (const s of SETS) {
    const f = `lib/cm-assets/pieces/${s.id}.svg`;
    assert.ok(has(f), `${f} exists`);
    const svg = read(f);
    for (const p of PIECES) assert.ok(svg.includes(`<g id="${p}">`), `${s.id}: the sprite has ${p}`);
    assert.ok(has(`img/sets/${s.id}.webp`), `img/sets/${s.id}.webp exists`);
    assert.equal(has(`img/boards/${s.id}.webp`), s.board, `img/boards/${s.id}.webp exists exactly when board is true`);
  }
  assert.ok(has('lib/cm-assets/pieces/standard.svg'), 'Classic keeps its pieces');
});

test('every move label has its badge image', () => {
  for (const l of LABELS) assert.ok(has(`img/marks/${l}.webp`), `img/marks/${l}.webp exists`);
});

test('no Modern (staunty) left: not in js/, css/, index.html, sw.js, and the file is gone', () => {
  assert.ok(!has('lib/cm-assets/pieces/staunty.svg'), 'staunty.svg is deleted (CC BY-NC-SA: no commercial use)');
  const files = [...readdirSync(path('js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f), ...readdirSync(path('css')).map(f => 'css/' + f), 'index.html', 'sw.js'];
  for (const f of files) assert.ok(!/staunty/i.test(read(f)), `${f} mentions staunty`);
  const app = read('js/app.js'), settings = app.slice(app.indexOf('function vSettings'), app.indexOf('\n}\n', app.indexOf('function vSettings')));
  assert.ok(settings.length > 1000, 'found vSettings');
  assert.ok(!/\bModern\b/.test(settings), 'Settings has no Modern option');
  assert.ok(!/data-k="\$\{k\}"[^`]*pieces|opt\('pieces'/.test(app), 'no Pieces option');
});

test('prefs: set replaces pieces; standard -> classic keeping the board, staunty and anything else -> the look\'s own', () => {
  assert.equal(PREF_DEF.set, 'look'); assert.ok(!('pieces' in PREF_DEF), 'PREF_DEF has no pieces');
  const std = migratePrefs({ pieces: 'standard', board: 'brown', look: 'club' });
  assert.equal(std.set, 'classic'); assert.equal(std.board, 'brown'); assert.ok(!('pieces' in std));
  assert.equal(migratePrefs({ pieces: 'standard', board: 'blue' }).board, 'blue', 'a pre-looks save keeps its board too');
  assert.equal(migratePrefs({ pieces: 'standard', board: 'green' }).set, 'classic');
  assert.equal(classicBoard(migratePrefs({ pieces: 'standard', board: 'green' }).board), 'green', 'old green + Classic pieces still shows green');
  assert.equal(migratePrefs({ pieces: 'staunty', board: 'grey', look: 'study' }).set, 'look');
  assert.equal(migratePrefs({ pieces: 'staunty' }).set, 'look');
  assert.equal(migratePrefs({}).set, 'look');
  assert.equal(migratePrefs({ pieces: 'nonsense', look: 'arcade' }).set, 'look');
  assert.ok(!('pieces' in migratePrefs({ pieces: 'staunty' })));
  // once: a save that already has a set keeps it
  assert.equal(migratePrefs({ set: 'neon', pieces: 'standard', look: 'club' }).set, 'neon');
  assert.equal(migratePrefs({ set: 'classic', look: 'club', board: 'blue' }).set, 'classic');
  assert.equal(migratePrefs({ set: 42, look: 'club' }).set, 'look');
  assert.equal(migratePrefs(migratePrefs({ pieces: 'standard', board: 'brown' })).set, 'classic', 'migrating twice changes nothing');
});

test('the set a board shows: the look\'s own by data-look, Classic, a picked set', () => {
  assert.deepEqual(LOOK_SET, { club: 'club', arcade: 'arcade', study: 'study', classic: 'classic' });
  for (const l of LOOK_IDS) assert.ok(LOOK_SET[l] === 'classic' || IDS.includes(LOOK_SET[l]), `${l}'s own set exists`);
  assert.equal(resolveSet('look', 'club', IDS), 'club'); assert.equal(resolveSet('look', 'arcade', IDS), 'arcade');
  assert.equal(resolveSet('look', 'study', IDS), 'study'); assert.equal(resolveSet('look', 'classic', IDS), 'classic');
  assert.equal(resolveSet('classic', 'arcade', IDS), 'classic');
  assert.equal(resolveSet('neon', 'study', IDS), 'neon'); assert.equal(resolveSet('pixel', 'classic', IDS), 'pixel');
  assert.equal(resolveSet('gone', 'arcade', IDS), 'arcade', 'an unknown set falls back to the look\'s own');
  assert.equal(resolveSet('neon', 'club', null), 'neon', 'before sets.json has loaded, an id is taken as it is');
  assert.equal(resolveSet(undefined, 'nonsense', IDS), 'club');
  for (const b of ['green', 'brown', 'blue', 'grey']) assert.equal(classicBoard(b), b);
  assert.equal(classicBoard('look'), 'green'); assert.equal(classicBoard(undefined), 'green');
});

test('coordinates read on every set: at least 4.5:1 on the square they sit on (they are small)', () => {
  for (const s of SETS) {
    const c = coordColours(s.light, s.dark);
    assert.match(c.onLight, HEX); assert.match(c.onDark, HEX);
    assert.ok(ratio(c.onLight, s.light) >= 4.5, `${s.id}: ${c.onLight} on ${s.light} = ${ratio(c.onLight, s.light).toFixed(2)}`);
    assert.ok(ratio(c.onDark, s.dark) >= 4.5, `${s.id}: ${c.onDark} on ${s.dark} = ${ratio(c.onDark, s.dark).toFixed(2)}`);
  }
  // the move dots: light on the boards whose squares are both dark
  assert.deepEqual(SETS.filter(s => darkSet(s.light)).map(s => s.id).sort(), ['chalk', 'cyber', 'lava', 'metal', 'neon', 'space', 'spooky', 'steam']);
  // a set whose squares contrast already uses its own colours, like the Classic boards
  assert.deepEqual(coordColours('#e8edff', '#2b3961'), { onLight: '#2b3961', onDark: '#e8edff' });
});

test('sw.js: badges, sets.json and tiles in SHELL; sprites and boards cached on first use in a kept cache, not precached', () => {
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  assert.ok(shell.includes('./img/sets/sets.json'), 'SHELL has sets.json');
  for (const s of SETS) assert.ok(shell.includes(`./img/sets/${s.id}.webp`), `SHELL has the ${s.id} tile`);
  for (const l of LABELS) assert.ok(shell.includes(`./img/marks/${l}.webp`), `SHELL has the ${l} badge`);
  assert.ok(!/img\/boards\//.test(shell), 'no board image is precached');
  assert.ok(!/cm-assets\/pieces\//.test(shell), 'no piece sprite is precached');
  const art = (/const ART = '([\w-]+)'/.exec(sw) || [])[1];
  assert.ok(art && !art.startsWith('ct-'), `the art cache has its own name outside ct-* (${art})`);
  assert.match(sw, /async function cacheFirstArt/);
  assert.match(sw, /cm-assets\\\/pieces\\\/[^\n]*img\\\/boards\\\/|img\\\/boards\\\/[^\n]*cm-assets\\\/pieces\\\//, 'the fetch branch covers the sprites and the boards');
  const act = sw.split('\n').find(l => l.startsWith('const oldCache = '));
  assert.match(act, /k !== ART/, 'activate keeps the current art cache');
  assert.match(sw, /caches\.keys\(\)\) if \(oldCache\(k\)/, 'activate drops by that rule');
  assert.match(act, /k !== 'fonts-ct'/, 'and still the fonts');
  assert.match(sw, /\\\.\(png\|svg\|webp\)/, 'images (badges, tiles) come from the cache');
});

test('the board: no sprite cache, the set from the look, pixel sets pixelated, badges as images', () => {
  const b = read('js/board.js');
  assert.match(b, /assetsCache:\s*false/, 'Board passes assetsCache: false');
  assert.match(b, /resolveSet\(/, 'Board resolves the set from the prefs and the look');
  const css = read('css/base.css');
  assert.match(css, /\.set-px[^{]*\{[^}]*image-rendering:\s*pixelated/, 'pixel sets use image-rendering: pixelated');
  assert.match(css, /\.set-img[^{]*\.square[^{]*\{[^}]*fill:\s*transparent/, 'squares are transparent over a board image');
  for (const l of LABELS) assert.ok(css.includes(`[data-label=${l}]`) && css.includes(`url(../img/marks/${l}.webp)`), `base.css shows the ${l} badge image`);
});

test('Hebrew for the gallery: its title, "The look\'s own", "Classic"', () => {
  for (const k of ['Board and pieces', "The look's own", 'Classic', 'Board colours', 'Green', 'Wood', 'Blue', 'Stone']) assert.ok(HE[k] && /[֐-׿]/.test(HE[k]), `Hebrew for ${k}`);
});
