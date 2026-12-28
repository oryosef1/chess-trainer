// Draw every piece of every set to a transparent PNG, the input of data.py.
//   node tools/photo-train/render.mjs <out-dir> [lichess-piece-dir]
// The app's own sprites are read from lib/cm-assets/pieces; the second argument is a folder of downloaded sets
// (<set>/wK.svg ...). An SVG is only ever drawn as an image here, so nothing in it can run.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const [out, extra] = process.argv.slice(2);
if (!out) { console.error('usage: node render.mjs <out-dir> [lichess-piece-dir]'); process.exit(1); }
const PIECES = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
const SIZE = 160;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<!doctype html><canvas></canvas>');

async function save(dir, id, svg) {
  const data = await page.evaluate(async ([svg, size]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const c = document.querySelector('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); g.clearRect(0, 0, size, size); g.drawImage(img, 0, 0, size, size);
    URL.revokeObjectURL(img.src);
    return c.toDataURL('image/png');
  }, [svg, SIZE]);
  writeFileSync(join(dir, id + '.png'), Buffer.from(data.split(',')[1], 'base64'));
}

// the app's sprites: one file per set, a <g id="wk"> per piece on a 40 x 40 box
const sprites = join(ROOT, 'lib', 'cm-assets', 'pieces');
for (const f of readdirSync(sprites).filter((f) => f.endsWith('.svg'))) {
  const dir = join(out, 'app-' + f.replace('.svg', ''));
  mkdirSync(dir, { recursive: true });
  const text = readFileSync(join(sprites, f), 'utf8');
  const parts = await page.evaluate(([text, ids]) => {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const defs = [...doc.querySelectorAll('defs')].map((d) => d.outerHTML).join('');
    return ids.map((id) => doc.getElementById(id) ? defs + doc.getElementById(id).outerHTML : null);
  }, [text, PIECES]);
  if (parts.some((p) => !p)) { console.error('skipped', f); continue; }
  for (let i = 0; i < 12; i++) await save(dir, PIECES[i], `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${SIZE}" height="${SIZE}" viewBox="0 0 40 40">${parts[i]}</svg>`);
}

if (extra) for (const set of readdirSync(extra)) {
  const files = PIECES.map((p) => join(extra, set, p[0] + p[1].toUpperCase() + '.svg'));
  if (!files.every(existsSync)) { console.error('skipped', set); continue; }
  const dir = join(out, 'li-' + set);
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < 12; i++) {
    let svg = readFileSync(files[i], 'utf8');
    // a set with no size of its own would draw at 300 x 150
    svg = svg.replace(/<svg\b([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${SIZE}" height="${SIZE}">`);
    await save(dir, PIECES[i], svg);
  }
}
await browser.close();
