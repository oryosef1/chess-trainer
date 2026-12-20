// Set skins (docs/specs/2026-12-17-looks.md, "Set themes", lane F): each of the 20 extra sets colours the whole app (css/set-skins.css,
// html[data-skin=<id>]) and gives headings and big numbers its display font. Every skin fills the contract's colour tokens and passes its contrast rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKINS, SKIN_IDS, skinOf, skinFontHref, skinBg, skinTable, migratePrefs, PREF_DEF, LOOK_SET } from '../js/looks.js';
const MODES = ['light', 'dark'];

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

test('skins: the 20 extra sets, and only those, have a skin with a preferred mode, a boot colour and a display font', () => {
  const extra = SETS.map(s => s.id).filter(id => !Object.values(LOOK_SET).includes(id));
  assert.equal(extra.length, 20);
  assert.deepEqual(SKIN_IDS.slice().sort(), extra.slice().sort());
  for (const id of SKIN_IDS) {
    const k = SKINS[id];
    assert.ok(['light', 'dark'].includes(k.mode), `${id}: mode is light or dark`);
    assert.ok(hex(k.bg.light) && hex(k.bg.dark), `${id}: a boot colour for each mode`);
    assert.ok(k.font && /^[A-Z][\w ]+$/.test(k.font), `${id}: a font family name`);
    assert.ok(k.name && SETS.find(s => s.id === id).name === k.name, `${id}: its name is the set's name`);
    assert.ok(skinFontHref(id).startsWith('https://fonts.googleapis.com/css2?family=' + k.font.replace(/ /g, '+')) && skinFontHref(id).endsWith('&display=swap'), `${id}: a css2 font link`);
  }
});

test('skins: every skin defines every contract colour in both modes (plain hex or light-dark of hex), the hero colours and its font', () => {
  for (const id of SKIN_IDS) {
    const tok = skinTokens(id);
    for (const mode of MODES) for (const n of [...COLOURS, ...HERO]) {
      assert.ok(tok['--' + n], `${id}: --${n} missing`);
      assert.ok(hex(resolve(tok, '--' + n, mode)), `${id}: --${n} (${mode}) is not a hex colour: ${tok['--' + n]}`);
      if (n.startsWith('sq-')) assert.equal(resolve(tok, '--' + n, 'light'), resolve(tok, '--' + n, 'dark'), `${id}: --${n} (the board's squares) does not change with the mode`);
    }
    for (const mode of MODES) assert.equal(resolve(tok, '--bg', mode).toLowerCase(), SKINS[id].bg[mode].toLowerCase(), `${id}: js/looks.js boot colour (${mode}) is its --bg`);
    assert.ok(tok['--sk-font'] && tok['--sk-font'].startsWith(`"${SKINS[id].font}"`), `${id}: --sk-font starts with "${SKINS[id].font}"`);
    assert.ok(!Object.keys(tok).some(k => /^--f-(body|move)$/.test(k)), `${id}: body text keeps the look's font`);
  }
});

// the lowest ratio per rule and mode over every skin, printed by the contrast test (the builder's report quotes it)
export const LOW = { light: {}, dark: {} };
test('skins: contrast in both modes (ink 7, soft 4.5, faint 3, accent text 4.5, inks on fills 4.5, states and buttons 3), plus the hero and the Arcade tiles', () => {
  const fails = [];
  for (const id of SKIN_IDS) for (const mode of MODES) {
    const tok = skinTokens(id), pref = SKINS[id].mode === mode;
    const c = n => resolve(tok, '--' + n, mode);
    const chk = (fg, bg, min, tag = fg + ' on ' + bg) => { const r = ratio(c(fg), c(bg)); if (!LOW[mode][tag] || r < LOW[mode][tag].r) LOW[mode][tag] = { r, id }; if (r < min) fails.push(`${id} ${mode}: --${fg} on --${bg} = ${r.toFixed(2)} < ${min}`); };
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
    // a primary button's fill is 3:1 against the surfaces it sits on (the page, a card, the hero panel), 4.5:1 in the mode a skin was derived for; a pill's or secondary button's border (--line-2) is 3:1 on the page and a card
    for (const p of ['bg', 'surface', 'sk-hero']) chk('brand', p, pref ? 3 : 4.5, 'brand on ' + p + ' (button)');
    for (const p of ['bg', 'surface']) chk('line-2', p, 3, 'line-2 on ' + p + ' (pill border)');
    chk('acc', 'bg', pref ? 1 : 3, 'acc on bg');
  }
  assert.deepEqual(fails, []);
  for (const m of MODES) console.log('lowest contrast (' + m + '): ' + Object.entries(LOW[m]).map(([k, v]) => `${k} ${v.r.toFixed(2)} (${v.id})`).sort((x, y) => parseFloat(x.split(' ').slice(-2)[0]) - parseFloat(y.split(' ').slice(-2)[0])).slice(0, 4).join('; '));
});

test('skins: the opposite mode keeps the set apart: each variant has its own hue and the two differ in lightness (light bg is light, dark bg is dark)', () => {
  for (const id of SKIN_IDS) { const l = lum(hex(SKINS[id].bg.light)), d = lum(hex(SKINS[id].bg.dark)); assert.ok(l > 0.3 && d < 0.1, `${id}: light bg ${l.toFixed(2)} / dark bg ${d.toFixed(2)}`); }
});

test('skins: the head script, js/looks.js and the stylesheet agree; the file is linked after the looks and precached', () => {
  const html = read('index.html');
  const m = html.match(/var K = (\{[^;]*\});/); assert.ok(m, 'the head script has the skin table K');
  const K = JSON.parse(m[1]);
  assert.deepEqual(Object.keys(K).sort(), SKIN_IDS.slice().sort());
  for (const id of SKIN_IDS) {
    assert.equal(K[id][0], SKINS[id].mode, `${id}: head preferred mode`);
    assert.equal(K[id][1].toLowerCase(), SKINS[id].bg.light.toLowerCase(), `${id}: head light boot colour`); assert.equal(K[id][2].toLowerCase(), SKINS[id].bg.dark.toLowerCase(), `${id}: head dark boot colour`);
    assert.equal('https://fonts.googleapis.com/css2?family=' + K[id][3] + '&display=swap', skinFontHref(id), `${id}: head font link`);
    assert.deepEqual(K[id], skinTable()[id], `${id}: head row is skinTable()`);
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

test('skins: the mode decides for every skin; a profile with a skin on keeps the skin\'s old mode whatever it stored, once', () => {
  assert.equal(skinBg('neon', 'dark'), SKINS.neon.bg.dark); assert.equal(skinBg('neon', 'light'), SKINS.neon.bg.light); assert.equal(skinBg('neon', 'auto'), SKINS.neon.bg.light);
  const dark = SKIN_IDS.filter(i => SKINS[i].mode === 'dark').sort(), light = SKIN_IDS.filter(i => SKINS[i].mode === 'light').sort();
  assert.deepEqual(dark, ['blueprint', 'chalk', 'cyber', 'lava', 'metal', 'neon', 'space', 'spooky', 'steam']);
  for (const id of SKIN_IDS) {
    const p = migratePrefs({ look: 'club', set: id, mode: 'auto', setSkin: true });
    assert.equal(p.mode, SKINS[id].mode, `${id}: auto becomes its old mode`); assert.equal(p.modeMig, true);
    assert.equal(migratePrefs(p).mode, SKINS[id].mode); // again: the same
  }
  // once: after it ran, a profile that chose Auto again keeps Auto
  const again = migratePrefs({ look: 'club', set: 'neon', mode: 'auto', setSkin: true, modeMig: true }); assert.equal(again.mode, 'auto');
  // a stored mode does not matter while a skin is on (the old Settings ignored it): Light chosen once, Neon picked later = dark Neon, and it stays dark Neon
  assert.equal(migratePrefs({ look: 'club', set: 'neon', mode: 'light' }).mode, 'dark');
  assert.equal(migratePrefs({ look: 'club', set: 'marble', mode: 'dark' }).mode, 'light');
  assert.equal(migratePrefs({ look: 'club', set: 'neon', mode: 'light', modeMig: true }).mode, 'light'); // once done: the choice is the user's
  // no skin, or the skin switched off: untouched
  assert.equal(migratePrefs({ look: 'club', set: 'look', mode: 'light' }).mode, 'light');
  assert.equal(migratePrefs({ look: 'club', set: 'neon', mode: 'light', setSkin: false }).mode, 'light');
  assert.equal(migratePrefs({ look: 'club', set: 'neon', mode: 'auto', setSkin: false }).mode, 'auto');
  assert.equal(migratePrefs({ look: 'club', set: 'classic', mode: 'auto' }).mode, 'auto');
  assert.equal(migratePrefs({}).mode, 'auto'); assert.equal(migratePrefs({}).modeMig, true);
});

test('skins: Hebrew for the switch, the mode button and the Colours note (set names stay names)', async () => {
  const { HE } = await import('../js/i18n-he.js');
  for (const k of ['Match the app to the set', "The whole app in the set's colours and heading font", 'Switch to light mode', 'Switch to dark mode', "Light, dark, or the phone's own setting. It applies to every look and every set."]) assert.ok(HE[k] && /[֐-׿]/.test(HE[k]), `Hebrew for ${k}`);
  const app = read('js/app.js'); assert.match(app, /id="modebtn"/, 'Me has the light/dark button'); assert.ok(!/id="modeby"/.test(app), 'no "Set by" note: the set no longer decides the mode');
});
