// One-shot generator for the second mode of every set skin (docs/specs/2026-12-17-looks.md, "Modes for set skins").
// Each block of css/set-skins.css was written by hand in the set's one mode. This reads that block (the preferred mode, kept exactly), derives the
// opposite mode in OKLCH and rewrites each colour token as light-dark(light, dark) (the looks do the same; <html data-theme> or the system sets color-scheme).
// The method: the neutrals (bg, surface, tonal, line, band, ink, soft, faint) keep the set's hue (its ink's, or the hero panel's for Marble) at fixed
// lightness steps; each accent keeps its hue and chroma and moves only as far in lightness as its contrast rule needs (it stays as it was when it already passes);
// the area tiles share one ink per mode (white on the light variant, near-black on the dark one). The board, the hero panel and the squares do not change.
// STATUS: this made the first draft (2026-12-18) from the single-mode blocks and its output was then edited by hand: css/set-skins.css is now the SOURCE of the
// palettes, not this file. Re-running it only touches a block that still has no light-dark() (none does); keep it as the record of the method.
import { readFileSync, writeFileSync } from 'node:fs';
import { SKINS } from '../js/looks.js';

const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const gam = v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); };
const rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toLab = h => { const [r, g, b] = rgbOf(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const fromLab = ([L, a, b]) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + rgb.map(v => gam(v).toString(16).padStart(2, '0')).join(''); };
const toLch = h => { const [L, a, b] = toLab(h); return { L, C: Math.hypot(a, b), H: Math.atan2(b, a) }; };
const fromLch = ({ L, C, H }) => fromLab([L, C * Math.cos(H), C * Math.sin(H)]);
const lum = h => { const [r, g, b] = rgbOf(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex6 = v => /^#[0-9a-f]{6}$/i.test(v);
const withL = (hx, L) => { const c = toLch(hx); return fromLch({ ...c, L }); };
// move hx in lightness (towards `dir`: +1 lighter, -1 darker) until ok(hx) holds; unchanged when it already does
function repair(hx, ok, dir) { if (ok(hx)) return hx; const c = toLch(hx); for (let L = c.L; L >= 0 && L <= 1; L += dir * 0.004) { const h = fromLch({ ...c, L }); if (ok(h)) return h; } return dir > 0 ? '#ffffff' : '#000000'; }

const AREAS = ['tactics', 'calc', 'mine', 'endgames', 'lessons', 'play', 'openings'];
// hue source for the neutrals of a dark variant: the skin's ink by default; Marble takes its verde antico panel (its ink is a neutral black)
const HUE_FROM = { marble: 'sk-hero', steam: 'band' };
const CHROMA = { gameboy: 0.05 }; // a skin whose neutrals are meant to be strongly coloured

function parseBlocks(css) {
  const out = [];
  for (const m of css.matchAll(/html\[data-skin=(\w+)\]\{([^{}]*)\}/g)) out.push({ id: m[1], start: m.index, end: m.index + m[0].length, body: m[2] });
  return out;
}
const declsOf = body => { const t = {}; const order = []; for (const d of body.split(';')) { const i = d.indexOf(':'); if (i < 0) continue; const k = d.slice(0, i).trim(); t[k] = d.slice(i + 1).trim(); order.push(k); } return { t, order }; };

// fit: the colour nearest to hx in lightness (same hue and chroma) that satisfies ok(), scanning outwards; null when none does
function fit(hx, ok) { if (ok(hx)) return hx; const c = toLch(hx); for (let d = 0.0015; d < 1; d += 0.0015) for (const L of [c.L + d, c.L - d]) if (L >= 0 && L <= 1) { const h = fromLch({ ...c, L }); if (ok(h)) return h; } return null; }
const alpha = (hx, a) => hx.slice(0, 7) + Math.round(a * 255).toString(16).padStart(2, '0');
// hand overrides after the derivation: {skin: {token: [light, dark]}}, null keeps what the derivation (or the original) gave. Each is named in the report.
const OVR = {
  marble: { 'acc-text': [null, '#e6c06a'] },                     // dark Marble: the gold collar is its accent text (tabs, MUST pills, Prep); the green read as dim
  candy: { 'acc-text': ['#b3245a', '#ff9ab8'] },                  // Candy's own pink for accent text (the teal was off-palette); light is an original-palette change
  chalk: { 'sk-hero': [null, '#141a18'], 'sk-hero-hi': [null, '#222d29'] }, // dark Chalkboard (original): the hero was the page's grey
  neon: { 'sk-grid': ['#7a4dff1c', '#00000000'] }, space: { 'sk-star': ['#3b2f8a70', '#00000000'] },
};
export function opposite(id, t, log) {
  const native = SKINS[id].mode, to = native === 'dark' ? 'light' : 'dark', light = to === 'light';
  const N = k => t['--' + k];
  const hueTok = N(HUE_FROM[id] || (light ? 'bg' : 'ink'));
  const hc = toLch(hueTok);
  const C0 = CHROMA[id] ?? (light ? Math.min(hc.C, 0.03) : Math.min(Math.max(hc.C, 0.02), 0.045));
  const n = (L, k = 1) => fromLch({ L, C: C0 * k, H: hc.H });
  const o = {}, nat = {};
  if (light) Object.assign(o, { bg: n(0.965), surface: n(0.992, 0.5), tonal: n(0.935), 'tonal-2': n(0.9), line: n(0.915), 'line-2': n(0.835), band: n(0.93), ink: n(0.2, 1.4), soft: n(0.42, 1.2), faint: n(0.52, 1.1) });
  else Object.assign(o, { bg: n(0.15), surface: n(0.215), tonal: n(0.27), 'tonal-2': n(0.325), line: n(0.3), 'line-2': n(0.5), band: n(0.115), ink: n(0.95, 0.35), soft: n(0.79, 0.6), faint: n(0.64, 0.8) });
  const dir = light ? -1 : 1;
  o.ink = repair(o.ink, h => ['bg', 'surface', 'tonal'].every(b => ratio(h, o[b]) >= 7.4), dir);
  o.soft = repair(o.soft, h => ['bg', 'surface', 'band'].every(b => ratio(h, o[b]) >= 4.9), dir);
  o.faint = repair(o.faint, h => ['bg', 'surface'].every(b => ratio(h, o[b]) >= 3.2), dir);
  o['line-2'] = repair(o['line-2'], h => ['bg', 'surface'].every(b => ratio(h, o[b]) >= 3.1), dir); // a pill's or secondary button's border
  o.scrim = light ? o.ink + '80' : '#000000cc'; o.shadow = light ? o.ink + '33' : '#000000b3'; o.knob = light ? '#ffffff' : o.ink;
  const dark = n(0.14, 0.8), white = '#ffffff';
  const inkOn = (f, native) => [native, white, dark].filter(hex6).sort((a, b) => ratio(b, f) - ratio(a, f)).find(c => ratio(c, f) >= 4.6) || (ratio(white, f) > ratio(dark, f) ? white : dark);
  // the hero panel (Club Night's felt, the roast, Arcade's frame): a pale card in the light variant of a dark set (same hue, accent border/glow), the original panel otherwise
  let hero = { 'sk-hero': N('sk-hero'), 'sk-hero-hi': N('sk-hero-hi'), 'sk-hero-ink': N('sk-hero-ink'), 'sk-hero-soft': N('sk-hero-soft'), 'sk-hero-acc': N('sk-hero-acc') };
  if (light) {
    const h0 = toLch(N('sk-hero')), h1 = toLch(N('sk-hero-hi'));
    hero['sk-hero'] = fromLch({ L: 0.978, C: Math.min(h0.C, 0.05) * 0.7 + 0.01, H: h0.H }); hero['sk-hero-hi'] = fromLch({ L: 0.945, C: Math.min(h1.C, 0.09) * 0.6 + 0.015, H: h1.H });
    hero['sk-hero-ink'] = o.ink; hero['sk-hero-soft'] = repair(o.soft, h => ['sk-hero', 'sk-hero-hi'].every(k => ratio(h, hero[k]) >= 4.9), -1);
    hero['sk-hero-acc'] = repair(N('sk-hero-acc'), h => ['sk-hero', 'sk-hero-hi'].every(k => ratio(h, hero[k]) >= 4.7), -1);
    hero['sk-hero-ink'] = repair(o.ink, h => ratio(h, hero['sk-hero']) >= 7.4 && ratio(h, hero['sk-hero-hi']) >= 7, -1);
  }
  for (const k in hero) o[k] = hero[k];
  const surf = ['surface', 'bg']; const heroOf = (m) => (m === to ? o['sk-hero'] : N('sk-hero'));
  // a primary button: confident in the derived mode (4.5:1 against its panels), 3:1 in the original; its text 4.5:1
  const brand = (m, min) => { const heroH = heroOf(m), panels = m === to ? [o.surface, o.bg, heroH] : [N('surface'), N('bg'), heroH];
    const cur = N('brand'); let f = fit(cur, h => panels.every(p => ratio(h, p) >= min) && ratio(inkOn(h, N('brand-ink')), h) >= 4.6) || fit(cur, h => panels.slice(0, 2).every(p => ratio(h, p) >= min) && ratio(inkOn(h, N('brand-ink')), h) >= 4.6);
    return f || cur; };
  o.brand = brand(to, 4.5); o['brand-ink'] = inkOn(o.brand, N('brand-ink'));
  let nb = brand(native, 3.05);
  if (ratio(nb, N('sk-hero')) < 3.05) { // no brand colour is 3:1 on both a pale page and this panel: the panel goes darker, as little as it takes (and the brand with it when it must)
    const hc0 = toLch(N('sk-hero')), np = [N('surface'), N('bg')];
    for (let L = hc0.L; L > 0; L -= 0.004) { const hh = fromLch({ ...hc0, L }); const bf = fit(N('brand'), h => [...np, hh].every(p => ratio(h, p) >= 3.05) && ratio(inkOn(h, N('brand-ink')), h) >= 4.6);
      if (bf) { nat['sk-hero'] = hh; nb = bf; log.push(`${id} ${native} (original): --sk-hero ${N('sk-hero')} -> ${hh} (Start button 3:1 on the hero)`); break; } }
  }
  if (nb !== N('brand')) { nat.brand = nb; nat['brand-ink'] = inkOn(nb, N('brand-ink')); log.push(`${id} ${native} (original): --brand ${N('brand')} -> ${nb} (button 3:1 on its panels)`); }
  const nl = repair(N('line-2'), h => ['bg', 'surface'].every(b => ratio(h, N(b)) >= 3.1), native === 'light' ? -1 : 1); if (nl !== N('line-2')) { nat['line-2'] = nl; log.push(`${id} ${native} (original): --line-2 ${N('line-2')} -> ${nl} (pill border 3:1)`); }
  const accFit = fit(N('acc'), h => ratio(h, o.bg) >= 3.05 && ratio(inkOn(h, N('acc-ink')), h) >= 4.6); o.acc = accFit || N('acc'); o['acc-ink'] = inkOn(o.acc, N('acc-ink'));
  o['acc-hi'] = light ? repair(N('acc-hi'), h => ratio(h, o.surface) >= 1.2, dir) : repair(N('acc-hi'), h => ratio(h, o.bg) >= 3, dir);
  o['acc-text'] = repair(N('acc-text'), h => ratio(h, o.bg) >= 4.6 && ratio(h, o.surface) >= 4.6 && ratio(h, o.band) >= 4.6, dir);
  for (const s of ['ok', 'bad', 'warn']) { const f = repair(N(s), h => ['surface', 'bg'].every(b => ratio(h, o[b]) >= 3.05) && (!t['--' + s + '-ink'] || ratio(inkOn(h, N(s + '-ink')), h) >= 4.6), dir); o[s] = f; if (t['--' + s + '-ink']) o[s + '-ink'] = inkOn(f, N(s + '-ink')); }
  const common = light ? white : dark;
  for (const a of AREAS) { const f = repair(N('a-' + a), h => ratio(common, h) >= 4.7 && ratio(h, o.surface) >= 3.05, dir); o['a-' + a] = f; o[`a-${a}-ink`] = common; const c = toLch(f); o[`a-${a}-edge`] = fromLch({ ...c, L: c.L - 0.09 }); }
  // identity in the derived mode: a faint wash of the set's brand and accent on the page, a glow round the hero (the original mode: none)
  const wa = light ? 0.14 : 0.1, wb = light ? 0.1 : 0.07;
  const extra = { 'sk-wash-a': alpha(o.brand, wa), 'sk-wash-b': alpha(o.acc, wb), 'sk-glow': light ? alpha(o.brand, 0.4) : '#00000000' };
  return { o, nat, to, extra };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = new URL('../css/set-skins.css', import.meta.url);
  let css = readFileSync(file, 'utf8'); const blocks = parseBlocks(css).filter(b => !b.body.includes('light-dark('));
  const log = [];
  for (const b of blocks.reverse()) {
    const { t, order } = declsOf(b.body), { o, nat, to, extra } = opposite(b.id, t, log), native = to === 'light' ? 'dark' : 'light';
    const ovr = OVR[b.id] || {}; const pair = (key, nv, ov) => { let L = native === 'light' ? nv : ov, D = native === 'light' ? ov : nv; const x = ovr[key]; if (x) { if (x[0]) L = x[0]; if (x[1]) D = x[1]; } return L === D ? L : `light-dark(${L},${D})`; };
    const lines = []; let line = ''; const put = d => { if ((line + d).length > 150 && line) { lines.push(line); line = ''; } line += d; };
    for (const k of order) {
      const key = k.slice(2), v = t[k], nv = nat[key] || v;
      let out = v;
      if (hex6(v.slice(0, 7)) && (key in o || key in nat || key in ovr)) out = pair(key, nv, key in o ? o[key] : nv);
      if (key in ovr && out !== v) log.push(`${b.id}: --${key} ${out}`);
      put(`${k}:${out};`);
    }
    for (const [key, v] of Object.entries({ ...extra })) { const [dl, dd] = ovr[key] || []; put(`--${key}:${native === 'light' ? `light-dark(${dl || '#00000000'},${dd || v})` : `light-dark(${dl || v},${dd || '#00000000'})`};`); }
    for (const key of ['sk-grid', 'sk-star']) if (ovr[key]) put(`--${key}:light-dark(${ovr[key][0]},${ovr[key][1]});`);
    if (line) lines.push(line);
    css = css.slice(0, b.start) + `html[data-skin=${b.id}]{\n  ` + lines.join('\n  ') + '\n}' + css.slice(b.end);
  }
  writeFileSync(file, css); console.log('rewrote', blocks.length, 'skin blocks'); console.log(log.reverse().join('\n'));
}
