// markcheck: are the board marks of every set and every look readable on their own squares? (docs/specs/2026-12-17-looks.md, "Board marks")
//   node tools/markcheck.mjs            the table for the 23 sets and the 4 looks; boards whose image changed are sampled again first (Playwright)
//   node tools/markcheck.mjs --sample   sample every board image again
// Exit 1 when any row fails. tests/marks.test.mjs runs the same check on the stored samples (tools/marksamples.json) and fails when a
// board image no longer matches its sample (then run this tool once).
//
// The marks' tokens come from the CSS: a set's from the block whose selector names [data-marks=<id>] (css/set-skins.css, and the look
// files for club, arcade, study and classic), a look's from its [data-look=<id>] blocks. Every colour is #rrggbb, every opacity a number.
// What is checked, against every square the mark can sit on (the set's light and dark colours of img/sets/sets.json, and for a set with a
// board image, for each of its 64 squares, the mean colour of the square, of its centre, and of its darkest and its lightest 10% of pixels
// (a textured board's cracks, veins and grid lines); the Classic boards' four colour pairs; a look's default marks on its own set's board):
//   tints (last move from and to, selected, check, hint, zone; they fill a square, so against its mean colours): the mark at its opacity over
//     the square differs from it by CIEDE2000 >= 10 (Game Boy's last move >= 14: tests/marks.test.mjs)
//   lines (the four arrow kinds, the right-click arrows and circles, move dots, capture rings; thin, so also against the darkest and the lightest
//     10% of each square's pixels): WCAG contrast >= 2.1 of the mark (3 before the marks went translucent, 2026-12-18: arrows and circles are 0.65, dots and rings 0.75, so the pieces under them read), or of its outline (--mk-halo: arrows when --ar-halo-w > 0, dots and rings
//     when --mk-halo-w > 0; arrows also of their rim, --ar-rim, outside the outline); and the mark's own fill >= 1.5 against the square's colours, so the colour itself shows, not just its edge. Mark and outline both at the mark's opacity: it is the opacity of the
//     arrow's group (the outline drawn inside it) and of the dot's or ring's <use> (the outline is its stroke)
//   meanings: the four arrow kinds differ pairwise by CIEDE2000 >= 20; good and bad differ in L* by >= 15 (colour-blind safety);
//     bad is a danger hue (red to orange, or red-magenta) and good a go hue (yellow-green to violet-blue), both with chroma >= 20
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SAMPLES = 'tools/marksamples.json';
const read = f => readFileSync(ROOT + f, 'utf8');

// ---- the token set (every set and look defines all of these)
export const TINTS = ['mk-from', 'mk-to', 'mk-sel', 'mk-check', 'mk-hint', 'mk-zone'];
export const ARROWS = ['ar-good', 'ar-bad', 'ar-warn', 'ar-info'];
export const RCLICK = ['rc-ok', 'rc-bad', 'rc-info', 'rc-warn'];
export const COLOURS = [...TINTS, 'mk-dot', 'mk-cap', 'mk-halo', ...ARROWS, ...RCLICK, 'mk-promo', 'mk-promo-line', 'mk-hover'];
export const OPACITY = ['mk-last-op', 'mk-sel-op', 'mk-check-op', 'mk-hint-op', 'mk-zone-op', 'mk-dot-op', 'mk-cap-op', 'ar-op', 'rc-op', 'mk-promo-op'];
// style: arrow width (x the default) and line cap, dashes (x the width, or none), the arrows' outline (x the width; js/board.js draws it) and filter
// (glow, bevel, rough edge), the dots' and rings'
// outline width (sprite units, 40 a square) and filter, the shapes (round, or pixel: square dots and stepped heads), shape-rendering,
// the drag ghost's filter, the move-label badge's filter on the board and the opacity of its square highlights
export const STYLE = ['ar-w', 'ar-cap', 'ar-dash', 'ar-halo-w', 'ar-rim', 'ar-fx', 'mk-halo-w', 'mk-fx', 'mk-shape', 'mk-render', 'mk-ghost', 'mk-badge', 'mk-lb-op'];
export const TOKENS = [...COLOURS, ...OPACITY, ...STYLE];
const OP_OF = { 'mk-from': 'mk-last-op', 'mk-to': 'mk-last-op', 'mk-sel': 'mk-sel-op', 'mk-check': 'mk-check-op', 'mk-hint': 'mk-hint-op', 'mk-zone': 'mk-zone-op',
  'mk-dot': 'mk-dot-op', 'mk-cap': 'mk-cap-op', ...Object.fromEntries(ARROWS.map(a => [a, 'ar-op'])), ...Object.fromEntries(RCLICK.map(a => [a, 'rc-op'])) };
export const LIMITS = { tint: 10, line: 2.1, fill: 1.3, kinds: 20, light: 15, chroma: 20 };

// ---- colour maths (sRGB, D65)
const hex = h => { const m = /^#([0-9a-f]{6})$/i.exec(String(h).trim()); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const toHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export const lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// the browser blends in sRGB: the mark at opacity a over the square
export const over = (c, a, s) => c.map((v, i) => a * v + (1 - a) * s[i]);
export function lab(c) {
  const [r, g, b] = c.map(lin);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047, y = 0.2126 * r + 0.7152 * g + 0.0722 * b, z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
// CIEDE2000 between two sRGB colours (de2000) or two Lab colours (de2000Lab; tests/marks.test.mjs checks it on Sharma's published pairs)
export const de2000 = (c1, c2) => de2000Lab(lab(c1), lab(c2));
export function de2000Lab([L1, a1, b1], [L2, a2, b2]) {
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2, G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const A1 = (1 + G) * a1, A2 = (1 + G) * a2, C1p = Math.hypot(A1, b1), C2p = Math.hypot(A2, b2);
  const h = (b, a) => { if (!a && !b) return 0; const v = Math.atan2(b, a) / rad; return v < 0 ? v + 360 : v; };
  const h1 = h(b1, A1), h2 = h(b2, A2);
  const dL = L2 - L1, dC = C2p - C1p; let dh = 0;
  if (C1p * C2p) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(dh * rad / 2);
  const Lm = (L1 + L2) / 2, Cmp = (C1p + C2p) / 2;
  let hm = h1 + h2; if (C1p * C2p) { if (Math.abs(h1 - h2) > 180) hm += h1 + h2 < 360 ? 360 : -360; hm /= 2; }
  const T = 1 - 0.17 * Math.cos((hm - 30) * rad) + 0.24 * Math.cos(2 * hm * rad) + 0.32 * Math.cos((3 * hm + 6) * rad) - 0.2 * Math.cos((4 * hm - 63) * rad);
  const SL = 1 + 0.015 * (Lm - 50) ** 2 / Math.sqrt(20 + (Lm - 50) ** 2), SC = 1 + 0.045 * Cmp, SH = 1 + 0.015 * Cmp * T;
  const RT = -2 * Math.sqrt(Cmp ** 7 / (Cmp ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
export const lch = c => { const [L, a, b] = lab(c); let h = Math.atan2(b, a) * 180 / Math.PI; if (h < 0) h += 360; return [L, Math.hypot(a, b), h]; };
// danger: red to orange (LCh hue 0..75) or red-magenta (330..360); go: yellow-green to violet-blue (95..310)
const isDanger = h => h <= 75 || h >= 330, isGo = h => h >= 95 && h <= 310;

// ---- the tokens, read from the CSS
const strip = css => css.replace(/\/\*[\s\S]*?\*\//g, '');
const CSS_FILES = ['css/look-classic.css', 'css/look-club.css', 'css/look-arcade.css', 'css/look-study.css', 'css/set-skins.css'];
function blocks() {
  const out = [];
  for (const f of CSS_FILES) for (const m of strip(read(f)).matchAll(/([^{}]+)\{([^{}]*)\}/g)) out.push({ sels: m[1].split(',').map(s => s.trim()), body: m[2], file: f });
  return out;
}
// the declarations of every block one of whose selectors is exactly `sel`, var() resolved within them
export function tokensFor(sel, all = blocks()) {
  const raw = {};
  for (const b of all) {
    if (!b.sels.includes(sel)) continue;
    for (const d of b.body.split(';')) { const i = d.indexOf(':'); if (i < 0) continue; const k = d.slice(0, i).trim(); if (k.startsWith('--')) raw[k.slice(2)] = d.slice(i + 1).trim(); }
  }
  const res = (v, seen = []) => { const m = /^var\(--([\w-]+)\)$/.exec(v); return m && raw[m[1]] !== undefined && !seen.includes(m[1]) ? res(raw[m[1]], [...seen, m[1]]) : v; };
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, res(v)]));
}
// ---- the squares a mark can sit on
export const SETS = () => JSON.parse(read('img/sets/sets.json'));
export const CLASSIC_BOARDS = { green: ['#eeeed2', '#769656'], wood: ['#f0d9b5', '#b58863'], blue: ['#dee3e6', '#8ca2ad'], stone: ['#e4e4e0', '#9a9a94'] };
export const LOOK_SET = { club: 'club', arcade: 'arcade', study: 'study', classic: 'classic' };
const sha = f => createHash('sha1').update(readFileSync(ROOT + f)).digest('hex').slice(0, 16);
export const loadSamples = () => existsSync(ROOT + SAMPLES) ? JSON.parse(read(SAMPLES)) : {};
// board ids whose image is missing from the samples or changed since
export const staleBoards = (samples = loadSamples()) => SETS().filter(s => s.board && (!samples[s.id] || !samples[s.id].lo || samples[s.id].sha !== sha(`img/boards/${s.id}.webp`))).map(s => s.id);
export function squaresOfSet(id, samples) {
  if (id === 'classic') return Object.entries(CLASSIC_BOARDS).flatMap(([n, [l, d]]) => [{ c: hex(l), sq: 'L', at: n }, { c: hex(d), sq: 'D', at: n }]);
  const s = SETS().find(x => x.id === id); if (!s) throw new Error('no set ' + id);
  const out = [{ c: hex(s.light), sq: 'L', at: 'sets.json' }, { c: hex(s.dark), sq: 'D', at: 'sets.json' }];
  if (s.board) {
    const sm = samples[id]; if (!sm) throw new Error(`no sample of img/boards/${id}.webp: run node tools/markcheck.mjs`);
    for (let i = 0; i < 64; i++) {
      const r = i >> 3, f = i & 7, sq = (r + f) % 2 === 0 ? 'L' : 'D', name = 'abcdefgh'[f] + (8 - r);
      out.push({ c: hex(sm.sq[i]), sq, at: name }); out.push({ c: hex(sm.core[i]), sq, at: name + ' centre' });
      out.push({ c: hex(sm.lo[i]), sq, at: name + ' darkest 10%', px: true }); out.push({ c: hex(sm.hi[i]), sq, at: name + ' lightest 10%', px: true });
    }
  }
  return out;
}

// ---- the check of one token set against its squares -> { fails, worst }
export function checkTokens(tok, squares) {
  const fails = [], worst = {};
  for (const n of TOKENS) if (tok[n] === undefined || tok[n] === '') fails.push(`--${n} is not defined`);
  for (const n of COLOURS) if (tok[n] !== undefined && !hex(tok[n])) fails.push(`--${n} is not #rrggbb: ${tok[n]}`);
  for (const n of OPACITY) if (tok[n] !== undefined && !(+tok[n] >= 0 && +tok[n] <= 1)) fails.push(`--${n} is not an opacity: ${tok[n]}`);
  if (fails.length) return { fails, worst };
  const op = n => +tok[OP_OF[n]], H = hex(tok['mk-halo']);
  const haloOn = n => ARROWS.includes(n) || RCLICK.includes(n) ? +tok['ar-halo-w'] > 0 : +tok['mk-halo-w'] > 0;
  const note = (k, v, at) => { if (!worst[k] || v < worst[k].v) worst[k] = { v, at }; };
  const mark = {}; // the worst value per token (tests/marks.test.mjs: Game Boy's last move)
  const noteMark = (n, v) => { if (mark[n] === undefined || v < mark[n]) mark[n] = v; };
  for (const n of TINTS) for (const s of squares.filter(q => !q.px)) { const d = de2000(over(hex(tok[n]), op(n), s.c), s.c); noteMark(n, d); note('tint', d, `${n} on ${s.sq} ${s.at}`); if (d < LIMITS.tint) fails.push(`--${n} on the ${s.sq === 'L' ? 'light' : 'dark'} square (${s.at}, ${toHex(s.c)}): ΔE ${d.toFixed(1)} < ${LIMITS.tint}`); }
  const LINES = ['mk-dot', 'mk-cap', ...ARROWS, ...RCLICK];
  for (const n of LINES) for (const s of squares) {
    const a = op(n), fill = contrast(over(hex(tok[n]), a, s.c), s.c), halo = haloOn(n) ? contrast(over(H, a, s.c), s.c) : 0;
    const rim = (ARROWS.includes(n) || RCLICK.includes(n)) && haloOn(n) && hex(tok['ar-rim']) ? contrast(over(hex(tok['ar-rim']), a, s.c), s.c) : 0, v = Math.max(fill, halo, rim);
    note('line', v, `${n} on ${s.sq} ${s.at}${halo > fill ? ' (outline)' : ''}`); if (!s.px) note('fill', fill, `${n} on ${s.sq} ${s.at}`); noteMark(n, v);
    if (v < LIMITS.line) fails.push(`--${n} on the ${s.sq === 'L' ? 'light' : 'dark'} square (${s.at}, ${toHex(s.c)}): contrast ${v.toFixed(2)} < ${LIMITS.line}`);
    if (!s.px && fill < LIMITS.fill) fails.push(`--${n} on the ${s.sq === 'L' ? 'light' : 'dark'} square (${s.at}, ${toHex(s.c)}): its fill alone ${fill.toFixed(2)} < ${LIMITS.fill}`);
  }
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const d = de2000(hex(tok[ARROWS[i]]), hex(tok[ARROWS[j]])); note('kinds', d, `${ARROWS[i]}/${ARROWS[j]}`);
    if (d < LIMITS.kinds) fails.push(`--${ARROWS[i]} and --${ARROWS[j]} too alike: ΔE ${d.toFixed(1)} < ${LIMITS.kinds}`);
  }
  const g = lch(hex(tok['ar-good'])), b = lch(hex(tok['ar-bad'])), dl = Math.abs(g[0] - b[0]);
  note('light', dl, 'ar-good/ar-bad L*');
  if (dl < LIMITS.light) fails.push(`--ar-good and --ar-bad differ in L* by ${dl.toFixed(1)} < ${LIMITS.light}`);
  if (!isDanger(b[2]) || b[1] < LIMITS.chroma) fails.push(`--ar-bad ${tok['ar-bad']} is not a danger colour (hue ${b[2].toFixed(0)}, chroma ${b[1].toFixed(0)})`);
  if (!isGo(g[2]) || g[1] < LIMITS.chroma) fails.push(`--ar-good ${tok['ar-good']} is not a go colour (hue ${g[2].toFixed(0)}, chroma ${g[1].toFixed(0)})`);
  return { fails, worst, mark };
}

// every row: the 23 sets (sets.json order) and the 4 looks
export function checkAll(samples = loadSamples()) {
  const all = blocks(), rows = [];
  for (const s of SETS()) rows.push({ kind: 'set', id: s.id, ...checkTokens(tokensFor(`[data-marks=${s.id}]`, all), squaresOfSet(s.id, samples)) });
  // a look's own block (its default marks) against the board it draws on: its own set's (the look's --sq-light/--sq-dark are no longer drawn)
  for (const id of Object.keys(LOOK_SET)) rows.push({ kind: 'look', id, ...checkTokens(tokensFor(`[data-look=${id}]`, all), squaresOfSet(LOOK_SET[id], samples)) });
  return rows;
}

// ---- sampling the board images (Chromium decodes the WebP): per square the mean colour, and the mean of its middle half
export async function sampleBoards(ids) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch(), page = await browser.newPage(), out = {};
  try {
    for (const id of ids) {
      const url = 'data:image/webp;base64,' + readFileSync(ROOT + `img/boards/${id}.webp`).toString('base64');
      const r = await page.evaluate(async src => {
        const im = new Image(); im.src = src; await im.decode();
        const n = im.naturalWidth, cv = new OffscreenCanvas(n, n), cx = cv.getContext('2d'); cx.drawImage(im, 0, 0);
        const px = cx.getImageData(0, 0, n, n).data, q = n / 8, sq = [], core = [], lo = [], hi = [];
        // the mean colour of the darkest and of the lightest 10% of a square's pixels (by luma)
        const ends = (x0, y0) => { const p = [], [xa, ya, xb, yb] = [x0, y0, x0 + q, y0 + q].map(clip); for (let y = Math.floor(ya); y < yb; y++) for (let x = Math.floor(xa); x < xb; x++) { const i = (y * n + x) * 4; p.push([px[i], px[i + 1], px[i + 2], 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]]); }
          p.sort((a, b) => a[3] - b[3]); const k = Math.max(1, Math.floor(p.length / 10)), avg = list => [0, 1, 2].map(j => list.reduce((t, v) => t + v[j], 0) / list.length);
          return [avg(p.slice(0, k)), avg(p.slice(-k))]; };
        // a board image may have a frame round its edge (the outer 8 px at 1024, as art/readcheck.py takes it): it is not a square, so it is left out
        const F = Math.round(n * 8 / 1024), clip = v => Math.min(n - F, Math.max(F, v));
        const mean = (x0, y0, x1, y1) => { [x0, y0, x1, y1] = [x0, y0, x1, y1].map(clip); let r = 0, g = 0, b = 0, k = 0; for (let y = Math.floor(y0); y < y1; y++) for (let x = Math.floor(x0); x < x1; x++) { const i = (y * n + x) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; k++; } return [r / k, g / k, b / k]; };
        for (let rr = 0; rr < 8; rr++) for (let f = 0; f < 8; f++) { sq.push(mean(f * q, rr * q, (f + 1) * q, (rr + 1) * q)); core.push(mean((f + 0.25) * q, (rr + 0.25) * q, (f + 0.75) * q, (rr + 0.75) * q)); const [l, h] = ends(f * q, rr * q); lo.push(l); hi.push(h); }
        return { n, sq, core, lo, hi };
      }, url);
      out[id] = { sha: sha(`img/boards/${id}.webp`), size: r.n, sq: r.sq.map(toHex), core: r.core.map(toHex), lo: r.lo.map(toHex), hi: r.hi.map(toHex) };
    }
  } finally { await browser.close(); }
  return out;
}

export function table(rows) {
  const f = (w, k) => w[k] ? `${w[k].v.toFixed(k === 'line' || k === 'fill' ? 2 : 1).padStart(5)} ${w[k].at}` : '';
  const lines = [`${'row'.padEnd(16)} ${'ok'.padEnd(4)} ${'min tint ΔE (≥10)'.padEnd(40)} ${'min line contrast (≥${LIMITS.line})'.padEnd(52)} ${'min fill alone (≥${LIMITS.fill})'.padEnd(46)} ${'min kinds ΔE (≥20)'.padEnd(30)} good/bad ΔL* (≥15)`];
  for (const r of rows) lines.push(`${(r.kind + ' ' + r.id).padEnd(16)} ${(r.fails.length ? 'FAIL' : 'ok').padEnd(4)} ${f(r.worst, 'tint').padEnd(40)} ${f(r.worst, 'line').padEnd(52)} ${f(r.worst, 'fill').padEnd(46)} ${f(r.worst, 'kinds').padEnd(30)} ${r.worst.light ? r.worst.light.v.toFixed(1) : ''}`);
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let samples = loadSamples();
  const want = process.argv.includes('--sample') ? SETS().filter(s => s.board).map(s => s.id) : staleBoards(samples);
  if (want.length) { console.log(`sampling ${want.length} board image(s): ${want.join(' ')}`); samples = { ...samples, ...await sampleBoards(want) }; writeFileSync(ROOT + SAMPLES, JSON.stringify(samples, null, 0).replace(/\},"/g, '},\n"') + '\n'); }
  const rows = checkAll(samples);
  console.log(table(rows));
  const bad = rows.filter(r => r.fails.length);
  for (const r of bad) { console.log(`\n${r.kind} ${r.id}: ${r.fails.length} failure(s)`); for (const x of r.fails.slice(0, 12)) console.log('  ' + x); if (r.fails.length > 12) console.log(`  … ${r.fails.length - 12} more`); }
  console.log(bad.length ? `\nmarkcheck: ${bad.length} of ${rows.length} rows FAIL` : `\nmarkcheck: all ${rows.length} rows pass`);
  process.exit(bad.length ? 1 : 0);
}
