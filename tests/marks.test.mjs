// Board marks (docs/specs/2026-12-17-looks.md, "Board marks"): every set and every look has its own overlay tokens, readable on its own squares.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TOKENS, COLOURS, OPACITY, LIMITS, LOOK_SET, SETS, tokensFor, checkAll, table, loadSamples, staleBoards, de2000Lab, contrast } from '../tools/markcheck.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const LOOKS = Object.keys(LOOK_SET);
const FILTER = /^(none|(drop-shadow\([^()]*\)\s*)+)$/; // drop-shadows only: no SVG filter (feTurbulence and the like) on any mark

test('marks 1. every set and every look defines every overlay token, each a valid value', () => {
  const rows = [...SETS().map(s => [`set ${s.id}`, tokensFor(`[data-marks=${s.id}]`)]), ...LOOKS.map(id => [`look ${id}`, tokensFor(`[data-look=${id}]`)])];
  assert.equal(rows.length, 27, '23 sets and 4 looks');
  const bad = [];
  for (const [name, t] of rows) {
    for (const n of TOKENS) if (t[n] === undefined || t[n] === '') bad.push(`${name}: --${n} missing`);
    for (const n of COLOURS) if (t[n] !== undefined && !/^#[0-9a-f]{6}$/i.test(t[n])) bad.push(`${name}: --${n} is not #rrggbb (${t[n]})`);
    for (const n of [...OPACITY, 'mk-lb-op']) if (t[n] !== undefined && !(+t[n] >= 0 && +t[n] <= 1)) bad.push(`${name}: --${n} is not an opacity (${t[n]})`);
    if (!['round', 'square', 'butt'].includes(t['ar-cap'])) bad.push(`${name}: --ar-cap ${t['ar-cap']}`);
    if (!(t['ar-dash'] === 'none' || /^([\d.]+ )+[\d.]+$/.test(t['ar-dash']))) bad.push(`${name}: --ar-dash ${t['ar-dash']}`);
    if (!(t['ar-rim'] === 'none' || /^#[0-9a-f]{6}$/i.test(t['ar-rim']))) bad.push(`${name}: --ar-rim ${t['ar-rim']}`);
    if (!(+t['ar-w'] >= 0.6 && +t['ar-w'] <= 1.6)) bad.push(`${name}: --ar-w ${t['ar-w']}`);
    if (!(+t['mk-halo-w'] >= 0 && +t['mk-halo-w'] <= 6)) bad.push(`${name}: --mk-halo-w ${t['mk-halo-w']}`);
    if (!(+t['ar-halo-w'] >= 0 && +t['ar-halo-w'] <= 0.4)) bad.push(`${name}: --ar-halo-w ${t['ar-halo-w']}`);
    if (!['round', 'pixel', 'brush'].includes(t['mk-shape'])) bad.push(`${name}: --mk-shape ${t['mk-shape']}`);
    if (!['auto', 'crispEdges'].includes(t['mk-render'])) bad.push(`${name}: --mk-render ${t['mk-render']}`);
    for (const n of ['ar-fx', 'mk-fx', 'mk-ghost', 'mk-badge']) if (!FILTER.test(t[n])) bad.push(`${name}: --${n} is not none or drop-shadows (${t[n]})`);
    for (const n of ['ar-fx', 'mk-fx']) if ((t[n].match(/drop-shadow/g) || []).length > 1) bad.push(`${name}: --${n} stacks ${t[n].match(/drop-shadow/g).length} filters (one at most: it is drawn per ring, check and arrow)`);
  }
  assert.deepEqual(bad, []);
});

test("marks 2. the looks' own sets (and Classic) draw the look's marks: one block for both", () => {
  const marksOf = t => Object.fromEntries(TOKENS.map(n => [n, t[n]]));
  for (const id of LOOKS) assert.deepEqual(marksOf(tokensFor(`[data-marks=${LOOK_SET[id]}]`)), marksOf(tokensFor(`[data-look=${id}]`)), `${id}: [data-marks=${LOOK_SET[id]}] and [data-look=${id}] draw the same marks`);
  // the 20 others are on the board only (css/set-skins.css), never on html[data-skin]: the switch "Match the app to the set" does not change them
  const skins = strip(read('css/set-skins.css'));
  for (const m of skins.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/--(mk|ar|rc)-/.test(m[2])) assert.match(m[1].trim(), /^\[data-marks=[a-z]+\]$/, `mark tokens only in [data-marks] blocks: ${m[1].trim()}`);
  // Classic's block is also the :root fallback, so every board resolves every token
  assert.ok(strip(read('css/look-classic.css')).includes(':where(:root),[data-look=classic],[data-marks=classic]{'), 'Classic marks on :where(:root)');
  // base.css keeps no fixed mark palette
  const root = strip(read('css/base.css')).match(/:root\{([^}]*)\}/)[1];
  assert.ok(!/--(mk|ar|rc)-/.test(root), 'no mark tokens in base.css :root');
});

test('marks 3. markcheck: all 23 sets and the 4 looks pass (tints, outlines and contrast, distinct kinds, colour-blind lightness, meanings)', () => {
  assert.deepEqual(LIMITS, { tint: 10, line: 2.1, fill: 1.3, kinds: 20, light: 15, chroma: 20 }, 'the limits are the brief\'s (line 3 and fill 1.5 until the marks went translucent, 2026-12-18)');
  const stale = staleBoards();
  assert.deepEqual(stale, [], `board images changed since they were sampled: run node tools/markcheck.mjs (${stale.join(' ')})`);
  const rows = checkAll(loadSamples());
  assert.equal(rows.length, 27);
  const fails = rows.filter(r => r.fails.length).map(r => `${r.kind} ${r.id}: ${r.fails.slice(0, 3).join('; ')}`);
  assert.deepEqual(fails, [], '\n' + table(rows));
  // Game Boy's last move on its yellow-green squares: the weakest tint once, now >= 14
  const gb = rows.find(r => r.kind === 'set' && r.id === 'gameboy');
  for (const n of ['mk-from', 'mk-to']) assert.ok(gb.mark[n] >= 14, `gameboy --${n}: ΔE ${gb.mark[n].toFixed(1)} < 14`);
  // the samples hold the darkest and the lightest 10% of each square's pixels (textured boards)
  const sm = loadSamples(); for (const s of SETS().filter(x => x.board)) assert.ok(sm[s.id].lo.length === 64 && sm[s.id].hi.length === 64, `${s.id}: worst-10% samples`);
});

test('marks 4. the colour maths: CIEDE2000 on Sharma, Wu and Dalal\'s published pairs, WCAG contrast', () => {
  const P = [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 0, 0], [50, -1, 2], 2.3669], [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373], [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082]];
  for (const [a, b, d] of P) assert.ok(Math.abs(de2000Lab(a, b) - d) < 1e-4, `${a} / ${b}: ${de2000Lab(a, b)} vs ${d}`);
  assert.equal(contrast([255, 255, 255], [0, 0, 0]), 21);
  assert.ok(Math.abs(contrast([118, 150, 86], [238, 238, 210]) - 2.83) < 0.02);
});

test('marks 5. the pixel sets draw pixel shapes (square dots and rings, stepped heads, crisp edges); the others round', () => {
  for (const s of SETS()) {
    const t = tokensFor(`[data-marks=${s.id}]`);
    if (s.pixel) assert.ok(t['mk-shape'] === 'pixel' && t['mk-render'] === 'crispEdges' && t['ar-cap'] === 'square', `${s.id}: pixel shapes`);
    else assert.ok(['round', 'brush'].includes(t['mk-shape']), `${s.id}: round shapes (brush: a hand-drawn head)`);
  }
});

test('marks 6. the sprites: both shapes have every id the board uses, valid XML comments, no colours of their own; precached', () => {
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  const files = { 'lib/cm-assets/extensions/markers/marks.svg': ['markerSquare', 'markerDot', 'markerCircle', 'markerCircleFilled'], 'lib/cm-assets/extensions/markers/marks-px.svg': ['markerSquare', 'markerDot', 'markerCircle', 'markerCircleFilled'],
    'lib/cm-assets/extensions/arrows/heads.svg': ['arrowDefault'], 'lib/cm-assets/extensions/arrows/heads-px.svg': ['arrowDefault'], 'lib/cm-assets/extensions/arrows/heads-brush.svg': ['arrowDefault'] };
  for (const [f, ids] of Object.entries(files)) {
    assert.ok(existsSync(new URL('../' + f, import.meta.url)), f);
    const svg = read(f);
    for (const id of ids) assert.match(svg, new RegExp(`id="${id}"`), `${f} has #${id}`);
    for (const c of svg.match(/<!--([\s\S]*?)-->/g) || []) assert.ok(!c.slice(4, -3).includes('--'), `${f}: a comment holds "--" (invalid XML: the sprite would not load)`);
    assert.ok(!/(fill|stroke)="#/.test(svg), `${f}: no colour of its own`);
    assert.ok(shell.includes(`'./${f}'`), `SHELL has ./${f}`);
  }
  const bj = read('js/board.js');
  assert.match(bj, /extensions\/markers\/marks\.svg/); assert.match(bj, /extensions\/markers\/marks-px\.svg/);
  assert.match(bj, /dataset\.marks = /, 'the board puts data-marks on its container');
  assert.ok(!/#[0-9a-f]{6}\b/i.test(bj), 'no colour in js/board.js');
  // no SVG filter anywhere for the marks (the rough edge is a dash pattern and a hand-drawn head sprite)
  // (the mark tokens themselves are checked in marks 1: drop-shadows or none)
  for (const f of ['js/board.js', 'css/base.css']) assert.ok(!/mk-rough|feTurbulence|feDisplacement|<filter/.test(read(f)) && (f.endsWith('.js') || !/url\(#/.test(read(f))), `${f}: no SVG filter`);
  // a theme change the app does not route through restyleBoards still makes the boards re-read their tokens
  assert.match(bj, /matchMedia\('\(prefers-color-scheme: dark\)'\)\.addEventListener\('change', restyleSoon\)/);
  assert.match(bj, /MutationObserver\(restyleSoon\)\.observe\(document\.documentElement, \{ attributes: true, attributeFilter: \['data-look', 'data-theme', 'data-skin'\] \}\)/);
});

test('marks 8. glow only where it is cheap: never on move dots; one drop-shadow per ring, check and arrow', () => {
  const base = strip(read('css/base.css'));
  const dotRule = base.match(/use\.marker:is\(\.mk-dot,[^)]*\)\{([^}]*)\}/); assert.ok(dotRule, 'the dots-and-rings rule');
  assert.ok(!/filter/.test(dotRule[1]), 'no filter on the rule that holds the move dots');
  const glow = base.match(/use\.marker:is\(([^)]*)\)\{filter:var\(--mk-fx\)\}/); assert.ok(glow, 'the glow rule');
  assert.ok(!glow[1].includes('mk-dot') && glow[1].includes('mk-cap') && glow[1].includes('mk-check'), `the glow is on rings and the check, not dots: ${glow[1]}`);
});

test("marks 7. the right-click annotator's four kinds, the promotion dialog, the drag ghost and the label badge take the set's tokens", () => {
  const base = strip(read('css/base.css'));
  for (const [cls, tok] of [['arrow-success', 'rc-ok'], ['arrow-danger', 'rc-bad'], ['arrow-info', 'rc-info'], ['arrow-warning', 'rc-warn']]) assert.ok(base.includes(`g.arrow.${cls}{--k:var(--${tok})`), `${cls} -> --${tok}`);
  for (const [cls, tok] of [['marker-circle-success', 'rc-ok'], ['marker-circle-danger', 'rc-bad'], ['marker-circle-info', 'rc-info'], ['marker-circle-warning', 'rc-warn']]) assert.ok(base.includes(`use.marker.${cls}{--k:var(--${tok})`), `${cls} -> --${tok}`);
  assert.match(base, /rect\.promotion-dialog\{fill:var\(--mk-promo\);fill-opacity:var\(--mk-promo-op\);stroke:var\(--mk-promo-line\)/);
  assert.match(base, /rect\.promotion-dialog-button:hover\{fill:var\(--mk-hover\)/);
  assert.match(base, /\.cm-chessboard-draggable-piece\{[^}]*filter:var\(--mk-ghost-now,none\)/);
  assert.match(base, /\.rvhl\{[^}]*opacity:var\(--mk-lb-op\)/); assert.match(base, /\.rvbadge\{[^}]*filter:var\(--mk-badge\)/);
  // the arrow kinds the app asks for (js: board.arrow(uci, kind)) all map to a mark class
  const bj = read('js/board.js');
  for (const k of ['success', 'good', 'danger', 'bad', 'warning', 'info']) assert.match(bj, new RegExp(`\\b${k}: \\{ class: 'ar-`), `board.arrow kind ${k}`);
});
