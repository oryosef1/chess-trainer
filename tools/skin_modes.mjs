// One-shot generator for the second mode of every set skin (docs/specs/2026-12-17-looks.md, "Modes for set skins").
// Each block of css/set-skins.css was written by hand in the set's one mode. This reads that block (the preferred mode, kept exactly), derives the
// opposite mode in OKLCH and rewrites each colour token as light-dark(light, dark) (the looks do the same; <html data-theme> or the system sets color-scheme).
// The method: the neutrals (bg, surface, tonal, line, band, ink, soft, faint) keep the set's hue (its ink's, or the hero panel's for Marble) at fixed
// lightness steps; each accent keeps its hue and chroma and moves only as far in lightness as its contrast rule needs (it stays as it was when it already passes);
// the area tiles share one ink per mode (white on the light variant, near-black on the dark one). The board, the hero panel and the squares do not change.
// Idempotent: a block that already holds light-dark() is left alone. Run: node tools/skin_modes.mjs (rewrites css/set-skins.css), then taste-edit by hand.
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

export function opposite(id, t) {
  const native = SKINS[id].mode, to = native === 'dark' ? 'light' : 'dark', light = to === 'light';
  const N = k => t['--' + k];
  const hueTok = N(HUE_FROM[id] || (light ? 'bg' : 'ink'));
  const hc = toLch(hueTok);
  const C0 = CHROMA[id] ?? (light ? Math.min(hc.C, 0.03) : Math.min(Math.max(hc.C, 0.02), 0.045));
  const n = (L, k = 1) => fromLch({ L, C: C0 * k, H: hc.H });
  const o = {};
  if (light) Object.assign(o, { bg: n(0.965), surface: n(0.992, 0.5), tonal: n(0.935), 'tonal-2': n(0.9), line: n(0.915), 'line-2': n(0.835), band: n(0.93), ink: n(0.2, 1.4), soft: n(0.42, 1.2), faint: n(0.52, 1.1) });
  else Object.assign(o, { bg: n(0.17), surface: n(0.21), tonal: n(0.255), 'tonal-2': n(0.3), line: n(0.265), 'line-2': n(0.35), band: n(0.135), ink: n(0.95, 0.35), soft: n(0.79, 0.6), faint: n(0.64, 0.8) });
  // the contract's contrast rules for the neutrals (tests/skins.test.mjs), repaired by lightness
  const dir = light ? -1 : 1;
  o.ink = repair(o.ink, h => ['bg', 'surface', 'tonal'].every(b => ratio(h, o[b]) >= 7.4), dir);
  o.soft = repair(o.soft, h => ['bg', 'surface', 'band'].every(b => ratio(h, o[b]) >= 4.9), dir);
  o.faint = repair(o.faint, h => ['bg', 'surface'].every(b => ratio(h, o[b]) >= 3.2), dir);
  o.scrim = light ? o.ink + '80' : '#000000cc'; o.shadow = light ? o.ink + '33' : '#000000b3'; o.knob = light ? '#ffffff' : o.ink;
  // fills: kept when they pass, else moved in lightness only as far as needed; the ink on a fill is the native ink when it passes, else the better of white and the dark ink
  const dark = n(0.14, 0.8), white = '#ffffff';
  const inkOn = (fill, native) => [native, white, dark].filter(hex6).sort((a, b) => ratio(b, fill) - ratio(a, fill)).find(c => ratio(c, fill) >= 4.6) || (ratio(white, fill) > ratio(dark, fill) ? white : dark);
  const fill = (k, vs, min, inkKey) => { const f = repair(N(k), h => vs.every(b => ratio(h, o[b]) >= min) && (!inkKey || ratio(inkOn(h, N(inkKey)), h) >= 4.6), dir); o[k] = f; if (inkKey) o[inkKey] = inkOn(f, N(inkKey)); };
  fill('brand', ['surface'], 3.05, 'brand-ink'); // a primary button is seen against its panel
  fill('acc', ['bg'], 3.05, 'acc-ink');
  o['acc-hi'] = light ? repair(N('acc-hi'), h => ratio(h, o.surface) >= 1.2, dir) : repair(N('acc-hi'), h => ratio(h, o.bg) >= 3, dir);
  o['acc-text'] = repair(N('acc-text'), h => ratio(h, o.bg) >= 4.6 && ratio(h, o.surface) >= 4.6 && ratio(h, o.band) >= 4.6, dir);
  for (const s of ['ok', 'bad', 'warn']) fill(s, ['surface', 'bg'], 3.05, s + '-ink' in t || t['--' + s + '-ink'] ? s + '-ink' : null);
  o.warn = repair(o.warn, h => ratio(h, o.surface) >= 3.05, dir);
  // the area tiles: one ink for all seven (Arcade draws every icon in --a-play-ink), the fills on the page
  const common = light ? white : dark;
  for (const a of AREAS) { const f = repair(N('a-' + a), h => ratio(common, h) >= 4.7 && ratio(h, o.surface) >= 3.05, dir); o['a-' + a] = f; o[`a-${a}-ink`] = common; const c = toLch(f); o[`a-${a}-edge`] = fromLch({ ...c, L: c.L - 0.09 }); }
  o.glow = N('glow');
  return { o, to };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const file = new URL('../css/set-skins.css', import.meta.url);
  let css = readFileSync(file, 'utf8'); const blocks = parseBlocks(css).filter(b => !b.body.includes('light-dark('));
  for (const b of blocks.reverse()) {
    const { t, order } = declsOf(b.body), { o, to } = opposite(b.id, t), nat = to === 'light' ? 'dark' : 'light';
    const lines = []; let line = '';
    for (const k of order) {
      const key = k.slice(2); let v = t[k];
      if (key in o && hex6(t[k].slice(0, 7)) && o[key] !== v) { const L = nat === 'light' ? v : o[key], D = nat === 'light' ? o[key] : v; v = `light-dark(${L},${D})`; }
      const d = `${k}:${v};`; if ((line + d).length > 150 && line) { lines.push(line); line = ''; } line += d;
    }
    if (line) lines.push(line);
    css = css.slice(0, b.start) + `html[data-skin=${b.id}]{\n  ` + lines.join('\n  ') + '\n}' + css.slice(b.end);
  }
  writeFileSync(file, css); console.log('rewrote', blocks.length, 'skin blocks');
}
