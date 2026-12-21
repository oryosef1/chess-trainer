// Looks (docs/specs/2026-12-17-looks.md): tokens, contrast, no stray colour literals, the service worker, the prefs migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { migratePrefs, needsPicker, PREF_DEF, LOOKS, LOOK_IDS, fontHref, bootBg } from '../js/looks.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');

// ---- a small CSS token reader: every block whose selector names [data-look=<id>] (and Classic's :where(:root) fallback)
function tokensOf(id) {
  const css = strip(read(`css/look-${id}.css`)), out = {};
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!m[1].split(',').some(s => s.includes(`[data-look=${id}]`) || (id === 'classic' && /^\s*:where\(:root\)\s*$/.test(s)))) continue;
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
const OTHER = ['f-body', 'f-head', 'f-num', 'f-move', 'r', 'r-btn', 'r-chip', 'btn-edge', 'line-w', 'ease', 'ease-out', 'dur-s', 'dur-m', 'dur-l', 'glide'];

test('1. every look file defines every contract token, and the colours resolve in both modes', () => {
  assert.deepEqual(LOOK_IDS.slice().sort(), ['arcade', 'classic', 'club', 'study']);
  for (const id of LOOK_IDS) {
    const tok = tokensOf(id);
    for (const n of OTHER) assert.ok(tok['--' + n], `${id}: --${n} missing`);
    for (const n of COLOURS) for (const mode of ['light', 'dark']) {
      assert.ok(tok['--' + n], `${id}: --${n} missing`);
      assert.ok(hex(resolve(tok, '--' + n, mode)), `${id} ${mode}: --${n} is not a hex colour: ${resolve(tok, '--' + n, mode)}`);
    }
    assert.ok(/^\d+$/.test(tok['--glide']), `${id}: --glide is a plain number of ms`);
    for (const f of ['--f-body', '--f-head']) assert.ok(/Heebo|Assistant|Frank|Fredoka|Rubik|IBM Plex Sans Hebrew/.test(tok[f]) , `${id}: ${f} names a font with Hebrew`);
  }
});

test('2. contrast, each look, light and dark', () => {
  const fails = [];
  for (const id of LOOK_IDS) {
    const tok = tokensOf(id);
    for (const mode of ['light', 'dark']) {
      const c = n => resolve(tok, '--' + n, mode);
      const chk = (fg, bg, min) => { const r = ratio(c(fg), c(bg)); if (r < min) fails.push(`${id} ${mode}: --${fg} on --${bg} = ${r.toFixed(2)} < ${min}`); };
      for (const b of ['bg', 'surface', 'tonal']) chk('ink', b, 7);
      for (const b of ['bg', 'surface', 'band']) chk('soft', b, 4.5);
      for (const b of ['bg', 'surface']) chk('faint', b, 3);
      chk('brand-ink', 'brand', 4.5); chk('acc-ink', 'acc', 4.5); chk('ok-ink', 'ok', 4.5); chk('bad-ink', 'bad', 4.5);
      for (const a of AREAS) chk(`a-${a}-ink`, `a-${a}`, 4.5);
      for (const s of ['ok', 'bad', 'warn']) chk(s, 'surface', 3);
      chk('acc-text', 'surface', 4.5); chk('acc-text', 'bg', 4.5);
    }
  }
  assert.deepEqual(fails, []);
});

const LITERAL = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(|(?<![\w-])(?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|brown|navy|teal|silver|gold)(?![\w-])/i;
test('3. no colour, font or easing literal in base.css (outside the :root fallback and the stuck-boot rules)', () => {
  const css = strip(read('css/base.css')), bad = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim();
    if (/^:root$/.test(sel)) continue; // the fallback block
    for (const d of m[2].split(';')) {
      const i = d.indexOf(':'); if (i < 0) continue; const prop = d.slice(0, i).trim(), val = d.slice(i + 1);
      if (/^(white-space|content)$/.test(prop)) continue;
      if (LITERAL.test(val)) bad.push(`${sel} { ${prop}:${val.trim().slice(0, 60)} }`);
      const nov = val.replace(/var\([^)]*\)/g, '');
      if (/cubic-bezier|\bease(-in|-out|-in-out)?\b|(?<![\w-])linear(?![\w-])/.test(nov) && prop !== 'transition-property') bad.push(`easing literal: ${sel} { ${prop}:${val.trim().slice(0, 60)} }`);
      // (calc: a size scaled by --desk-scale, tools/desk_scale.mjs, is no family name)
      if (/font-family|^font$/.test(prop) && /[A-Za-z]{3,}/.test(val.replace(/var\([^)]*\)|\bcalc\(|inherit|\d|px|em|rem|\/|bold|normal/g, ''))) bad.push(`font literal: ${sel} { ${prop}:${val.trim().slice(0, 60)} }`);
    }
  }
  assert.deepEqual(bad, []);
});

test('3b. no colour literal in the style, fill or stroke of markup built in js/*.js', () => {
  const bad = [];
  for (const f of readdirSync(new URL('../js', import.meta.url))) {
    if (!f.endsWith('.js') || f.startsWith('i18n')) continue;
    const src = read('js/' + f).split('\n').filter(l => !(f === 'review.js' && /LABEL_COLOR\s*=/.test(l)));
    src.forEach((line, n) => {
      for (const m of line.matchAll(/\b(?:style|fill|stroke)=\\?["']([^"']*)["']/g)) if (LITERAL.test(m[1])) bad.push(`${f}:${n + 1} ${m[0].slice(0, 80)}`);
      if (/\.style\.\w+\s*=\s*['"`](?:#|rgb|hsl)/.test(line)) bad.push(`${f}:${n + 1} ${line.trim().slice(0, 80)}`);
      if (f === 'app.js' && /#[0-9a-f]{6}\b/i.test(line) && !/^\s*(\/\/|\*)/.test(line)) bad.push(`${f}:${n + 1} hex ${line.trim().slice(0, 80)}`);
    });
  }
  assert.deepEqual(bad, []);
});

test('3c. the head script and looks.js agree on boot colours and font links', () => {
  const html = read('index.html');
  for (const id of LOOK_IDS) {
    assert.ok(html.includes(fontHref(id)), `index.html head script has the ${id} font link`);
    for (const mode of ['light', 'dark']) { assert.ok(html.includes(bootBg(id, mode)), `head script has ${id} ${mode} boot colour`); assert.equal(bootBg(id, mode).toLowerCase(), resolve(tokensOf(id), '--bg', mode).toLowerCase(), `${id} ${mode} boot colour is --bg`); }
    assert.ok(fontHref(id).includes('display=swap') && fontHref(id).includes('fonts.googleapis.com/css2'));
    assert.ok((fontHref(id).match(/wght@[\d;]+/g) || []).every(w => w.slice(5).split(';').length <= 3), `${id}: at most 3 weights per family`);
  }
});

test('4. sw.js: SHELL covers every css file and motion.js, activate keeps fonts-ct, the font branch exists', () => {
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of readdirSync(new URL('../css', import.meta.url)).filter(f => f.endsWith('.css'))) assert.ok(shell.includes(`./css/${f}`), `SHELL has css/${f}`);
  for (const f of ['./js/motion.js', './js/looks.js']) assert.ok(shell.includes(f), `SHELL has ${f}`);
  assert.match(sw, /k !== 'fonts-ct'|k !== "fonts-ct"/);
  assert.match(sw, /fonts\.googleapis\.com/); assert.match(sw, /fonts\.gstatic\.com/); assert.match(sw, /'fonts-ct'/);
  assert.match(sw, /cacheFirstFonts|fonts-ct/);
});

test('5. prefs migration: green becomes look, the others stay, the picker shows once', () => {
  assert.equal(PREF_DEF.look, 'club'); assert.equal(PREF_DEF.mode, 'auto'); assert.equal(PREF_DEF.board, 'look');
  assert.equal(migratePrefs({ board: 'green' }).board, 'look');
  assert.equal(migratePrefs({}).board, 'look');
  for (const b of ['brown', 'blue', 'grey']) assert.equal(migratePrefs({ board: b }).board, b);
  assert.equal(migratePrefs({ board: 'green', look: 'arcade' }).board, 'green', 'a prefs1 that already has a look key is not migrated again');
  assert.equal(migratePrefs({ board: 'blue', sound: false }).sound, false);
  assert.equal(migratePrefs({ look: 'nonsense' }).look, 'club'); assert.equal(migratePrefs({ mode: 'x' }).mode, 'auto');
  assert.equal(needsPicker(migratePrefs({})), true);
  assert.equal(needsPicker({ ...migratePrefs({}), lookAsked: true }), false);
  assert.equal(needsPicker(migratePrefs({ look: 'study', lookAsked: true })), false);
  assert.ok(LOOKS.club && LOOKS.arcade && LOOKS.study && LOOKS.classic);
});

test('the analysis board\'s options: a save from before has them all on, a turned-off one stays off', async () => {
  const { migratePrefs, ANA_PREFS, PREF_DEF } = await import('../js/looks.js');
  assert.deepEqual(ANA_PREFS, ['anaEngine', 'anaArrow', 'anaEval', 'anaLines', 'anaFeedback', 'anaExplorer']);
  const old = migratePrefs({ look: 'club', set: 'look' }); for (const k of ANA_PREFS) assert.equal(old[k], true, k);
  const p = migratePrefs({ look: 'club', set: 'look', anaArrow: false, anaEngine: 'no' }); assert.equal(p.anaArrow, false); assert.equal(p.anaEngine, true, 'only false turns one off');
  for (const k of ANA_PREFS) assert.equal(PREF_DEF[k], true);
});

test('lead-in moves pref: "I play them" is the default for every profile, an unknown value falls back, "Played for me" stays', () => {
  assert.equal(PREF_DEF.leadin, 'me');
  assert.equal(migratePrefs({}).leadin, 'me');
  assert.equal(migratePrefs({ look: 'club', set: 'look', board: 'look' }).leadin, 'me', 'an older save with no leadin key gets "I play them"');
  assert.equal(migratePrefs({ leadin: 'auto' }).leadin, 'auto');
  assert.equal(migratePrefs({ leadin: 'nope' }).leadin, 'me');
});
