// Set skins (docs/specs/2026-12-17-looks.md, "Set themes", lane F): each of the 20 extra sets colours the whole app (css/set-skins.css,
// html[data-skin=<id>]) and gives headings and big numbers its display font. Every skin fills the contract's colour tokens and passes its contrast rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKINS, SKIN_IDS, skinOf, skinFontHref, migratePrefs, PREF_DEF, LOOK_SET } from '../js/looks.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const CSS = strip(read('css/set-skins.css'));
const SETS = JSON.parse(read('img/sets/sets.json'));

// the declarations of the blocks whose selector is exactly html[data-skin=<id>]
function skinTokens(id) {
  const out = {};
  for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').some(s => s.trim() === `html[data-skin=${id}]`)) continue;
    for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i < 0) continue; const k = d.slice(0, i).trim(); if (k.startsWith('--')) out[k] = d.slice(i + 1).trim(); }
  }
  return out;
}
const splitTop = s => { const parts = []; let depth = 0, cur = ''; for (const ch of s) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth) { parts.push(cur.trim()); cur = ''; } else cur += ch; } parts.push(cur.trim()); return parts; };
function resolve(tok, name, mode, seen = []) {
  let v = tok[name]; assert.ok(v !== undefined, `${name} is not defined`); assert.ok(!seen.includes(name), 'var cycle at ' + name);
  for (let g = 0; g < 8; g++) {
    const ld = v.match(/^light-dark\((.*)\)$/s);
    if (ld) { const [l, d] = splitTop(ld[1]); v = mode === 'light' ? l : d; continue; }
    const vr = v.match(/^var\((--[\w-]+)\)$/);
    if (vr) { v = resolve(tok, vr[1], mode, [...seen, name]); continue; }
    break;
  }
  return v;
}
const hex = v => { const m = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v); if (!m) return null; const h = m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const ratio = (a, b) => { const x = lum(hex(a)), y = lum(hex(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const AREAS = ['tactics', 'calc', 'mine', 'endgames', 'lessons', 'play', 'openings'];
const COLOURS = ['bg', 'surface', 'tonal', 'tonal-2', 'line', 'line-2', 'band', 'scrim', 'ink', 'soft', 'faint', 'brand', 'brand-ink', 'acc', 'acc-ink', 'acc-hi', 'acc-text', 'glow', 'shadow', 'knob',
  'ok', 'bad', 'warn', 'ok-ink', 'bad-ink', 'sq-light', 'sq-dark', 'sq-last', ...AREAS.flatMap(a => [`a-${a}`, `a-${a}-ink`, `a-${a}-edge`])];
// the skin's own colours for the looks' private rules (css/set-skins.css maps Club Night's felt, Arcade's frame and tiles to them)
const HERO = ['sk-hero', 'sk-hero-hi', 'sk-hero-ink', 'sk-hero-soft', 'sk-hero-acc'];

test('skins: the 20 extra sets, and only those, have a skin with a natural mode, a boot colour and a display font', () => {
  const extra = SETS.map(s => s.id).filter(id => !Object.values(LOOK_SET).includes(id));
  assert.equal(extra.length, 20);
  assert.deepEqual(SKIN_IDS.slice().sort(), extra.slice().sort());
  for (const id of SKIN_IDS) {
    const k = SKINS[id];
    assert.ok(['light', 'dark'].includes(k.mode), `${id}: mode is light or dark`);
    assert.ok(hex(k.bg), `${id}: bg is a hex colour`);
    assert.ok(k.font && /^[A-Z][\w ]+$/.test(k.font), `${id}: a font family name`);
    assert.ok(k.name && SETS.find(s => s.id === id).name === k.name, `${id}: its name is the set's name`);
    assert.ok(skinFontHref(id).startsWith('https://fonts.googleapis.com/css2?family=' + k.font.replace(/ /g, '+')) && skinFontHref(id).endsWith('&display=swap'), `${id}: a css2 font link`);
  }
});

test('skins: every skin defines every contract colour (plain hex in its one mode), the hero colours and its font', () => {
  for (const id of SKIN_IDS) {
    const tok = skinTokens(id), mode = SKINS[id].mode;
    for (const n of [...COLOURS, ...HERO]) {
      assert.ok(tok['--' + n], `${id}: --${n} missing`);
      assert.ok(hex(resolve(tok, '--' + n, mode)), `${id}: --${n} is not a hex colour: ${tok['--' + n]}`);
    }
    assert.equal(resolve(tok, '--bg', mode).toLowerCase(), SKINS[id].bg.toLowerCase(), `${id}: js/looks.js boot colour is its --bg`);
    assert.ok(tok['--sk-font'] && tok['--sk-font'].startsWith(`"${SKINS[id].font}"`), `${id}: --sk-font starts with "${SKINS[id].font}"`);
    assert.ok(!Object.keys(tok).some(k => /^--f-(body|move)$/.test(k)), `${id}: body text keeps the look's font`);
  }
});

test('skins: contrast (the looks\' rules: ink 7, soft 4.5, faint 3, inks on fills 4.5, states 3), plus the hero and the Arcade tiles', () => {
  const fails = [];
  for (const id of SKIN_IDS) {
    const tok = skinTokens(id), mode = SKINS[id].mode;
    const c = n => resolve(tok, '--' + n, mode);
    const chk = (fg, bg, min) => { const r = ratio(c(fg), c(bg)); if (r < min) fails.push(`${id}: --${fg} on --${bg} = ${r.toFixed(2)} < ${min}`); };
    for (const b of ['bg', 'surface', 'tonal']) chk('ink', b, 7);
    for (const b of ['bg', 'surface', 'band']) chk('soft', b, 4.5);
    for (const b of ['bg', 'surface']) chk('faint', b, 3);
    chk('brand-ink', 'brand', 4.5); chk('acc-ink', 'acc', 4.5); chk('ok-ink', 'ok', 4.5); chk('bad-ink', 'bad', 4.5);
    for (const a of AREAS) chk(`a-${a}-ink`, `a-${a}`, 4.5);
    for (const s of ['ok', 'bad', 'warn']) chk(s, 'surface', 3);
    chk('acc-text', 'surface', 4.5); chk('acc-text', 'bg', 4.5);
    // the hero panel (Club Night's felt, the roast): its text, its muted text and its accent text (also the roast's button: hero-coloured text on the accent)
    chk('sk-hero-ink', 'sk-hero', 7); chk('sk-hero-soft', 'sk-hero', 4.5); chk('sk-hero-acc', 'sk-hero', 4.5); chk('sk-hero-ink', 'sk-hero-hi', 4.5);
    // Arcade's area tiles draw every icon in one ink (--a-play-ink)
    for (const a of AREAS) chk('a-play-ink', `a-${a}`, 4.5);
    // a primary button stands out on the page and on the hero
    for (const b of ['surface', 'sk-hero']) { const r = ratio(c('brand'), c(b)); if (r < 1.5) fails.push(`${id}: --brand on --${b} = ${r.toFixed(2)} < 1.5 (a button that melts into its panel)`); }
  }
  assert.deepEqual(fails, []);
});

test('skins: the head script, js/looks.js and the stylesheet agree; the file is linked after the looks and precached', () => {
  const html = read('index.html');
  const m = html.match(/var K = (\{[^;]*\});/); assert.ok(m, 'the head script has the skin table K');
  const K = JSON.parse(m[1]);
  assert.deepEqual(Object.keys(K).sort(), SKIN_IDS.slice().sort());
  for (const id of SKIN_IDS) {
    assert.equal(K[id][0], SKINS[id].mode, `${id}: head mode`); assert.equal(K[id][1].toLowerCase(), SKINS[id].bg.toLowerCase(), `${id}: head boot colour`);
    assert.equal('https://fonts.googleapis.com/css2?family=' + K[id][2] + '&display=swap', skinFontHref(id), `${id}: head font link`);
  }
  const at = f => html.indexOf(`href="css/${f}"`);
  assert.ok(at('set-skins.css') > at('look-study.css') && at('set-skins.css') > at('look-arcade.css') && at('set-skins.css') > at('look-club.css') && at('look-study.css') > 0, 'set-skins.css comes after the look files');
  const sw = read('sw.js'); assert.ok(sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL'))).includes("'./css/set-skins.css'"), 'SHELL has css/set-skins.css');
  // the set's board draws its own last move (and every other mark) from a block keyed on the board, so it keeps them with the skin off (tests/marks.test.mjs checks the rest)
  for (const id of SKIN_IDS) assert.ok(new RegExp(`(^|\\})\\s*\\[data-marks=${id}\\]\\{[^}]*--mk-from:#[0-9a-f]{6};--mk-to:#[0-9a-f]{6};`).test(CSS), `${id}: its board takes its own last-move marks`);
});

test('skins: setSkin defaults on; the skin is on only for one of the 20 sets with the switch on', () => {
  assert.equal(PREF_DEF.setSkin, true);
  assert.equal(migratePrefs({}).setSkin, true); assert.equal(migratePrefs({ setSkin: false }).setSkin, false); assert.equal(migratePrefs({ look: 'club', set: 'neon' }).setSkin, true);
  assert.equal(skinOf({ set: 'neon', setSkin: true }), 'neon');
  assert.equal(skinOf({ set: 'neon', setSkin: false }), null);
  for (const s of ['look', 'classic', 'club', 'arcade', 'study', 'nonsense', undefined]) assert.equal(skinOf({ set: s, setSkin: true }), null, String(s));
  assert.equal(skinOf(migratePrefs({ set: 'ocean' })), 'ocean');
});

test('skins: Hebrew for the switch and the Colours note (set names stay names)', async () => {
  const { HE } = await import('../js/i18n-he.js');
  for (const k of ['Match the app to the set', "The whole app in the set's colours and heading font", 'Set by']) assert.ok(HE[k] && /[֐-׿]/.test(HE[k]), `Hebrew for ${k}`);
  const app = read('js/app.js');
  assert.match(app, /Set by <b data-notr><\/b>/, 'the set name in "Set by" is a name (data-notr)');
});
