// node tools/desk_scale.mjs   -> rewrites css/*.css so every font size scales with --desk-scale (docs/specs/2026-12-19-desktop.md, "Text scale")
// font-size:14px          -> font-size:calc(14px*var(--desk-scale,1))
// font:600 15px/1.35 ...  -> font:600 calc(15px*var(--desk-scale,1))/1.35 ...
// --desk-scale is 1 everywhere but desktop mode, so the phone and laptop sizes stay exactly as written; a board sets it back to 1.
// Run it after adding CSS with a px font size: tests/desk.test.mjs fails until then. Idempotent.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const S = n => `calc(${n}px*var(--desk-scale,1))`;
// a declaration starts after {, ; or white space (not inside a custom property name such as --sk-font:)
export function scaleCss(css) {
  return css
    .replace(/(^|[{;\s])font-size:\s*(\d*\.?\d+)px(?=\s*[;}!])/g, (m, pre, n) => `${pre}font-size:${S(n)}`)
    .replace(/(^|[{;\s])font:\s*([^;{}]*?)(\d*\.?\d+)px(?=[\s/;}!])/g, (m, pre, before, n) => `${pre}font:${before}${S(n)}`);
}

// JS that writes a font size into the page (a style attribute or .style.fontSize): a literal px size there skips the scale too.
// -> the lines of js/*.js (not the dictionaries) with one: style="…font-size:14px…", .style.fontSize = '28px', fontSize: '12px'
export const JS_PX = /font-size:\s*\d*\.?\d+px|fontSize\s*[=:]\s*['"`]\d*\.?\d+px/;
export const JS_DIR = fileURLToPath(new URL('../js/', import.meta.url));
export const jsFiles = () => readdirSync(JS_DIR).filter(f => f.endsWith('.js') && !f.startsWith('i18n')).map(f => join(JS_DIR, f));
export const CSS_DIR = fileURLToPath(new URL('../css/', import.meta.url));
export const cssFiles = () => readdirSync(CSS_DIR).filter(f => f.endsWith('.css')).map(f => join(CSS_DIR, f));

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let n = 0;
  for (const f of cssFiles()) { const a = readFileSync(f, 'utf8'), b = scaleCss(a); if (a !== b) { writeFileSync(f, b); n++; console.log('scaled', f); } }
  console.log(n ? `${n} file(s) rewritten` : 'nothing to rewrite');
}
