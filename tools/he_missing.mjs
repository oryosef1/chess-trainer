// node tools/he_missing.mjs js/caro.js PIECES  -> JSON array of the masked English strings with no Hebrew yet (lesson data: names, reasons, quizzes)
// node tools/he_missing.mjs js/app.js          -> the same for a screen's source, which node cannot import (no DOM, Firebase comes from the web):
//   the text of the strings in the file, read without running it. A candidate list to read, not a verdict: a text built from parts can be listed
//   although the screen translates it, and dev-only text is listed too.
// (keys exactly as js/i18n.js looks them up: moves, numbers and piece names replaced by ⟦n⟧)
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, hasHebrew } = await import(new URL('../js/i18n.js', import.meta.url));

const GAP = '\u0001'; // where a template puts a value
// every string and template of a source file, comments and regular expressions passed over -> [{ text, line }]
export function literals(src) {
  const out = [];
  let i = 0, line = 1, last = ''; // last: the token before, to tell a regular expression from a division
  const next = () => { const c = src[i++]; if (c === '\n') line++; return c; };
  const escape = () => { const c = next(); if (c === 'u' || c === 'x') { const m = /^(?:\{([0-9a-fA-F]+)\}|([0-9a-fA-F]{4})|([0-9a-fA-F]{2}))/.exec(src.slice(i, i + 8)); if (m) { i += m[0].length; return String.fromCodePoint(parseInt(m[1] || m[2] || m[3], 16)); } } return c === 'n' ? '\n' : c === 't' ? '\t' : c; };
  function code(inTemplate) {
    let depth = 0;
    while (i < src.length) {
      const c = next();
      if (c === '/' && src[i] === '/') { while (i < src.length && src[i] !== '\n') i++; }
      else if (c === '/' && src[i] === '*') { i++; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) next(); i += 2; }
      else if (c === '/' && (!last || /^(?:[(,=:[!&|?{};+\-*%<>~^]|return|typeof|case|of|in)$/.test(last))) {
        let set = false; while (i < src.length) { const d = next(); if (d === '\\') next(); else if (d === '[') set = true; else if (d === ']') set = false; else if (d === '/' && !set) break; }
        last = 'x';
      } else if (c === '\'' || c === '"') { const at = line; let t = ''; while (i < src.length) { const d = next(); if (d === c) break; t += d === '\\' ? escape() : d; } out.push({ text: t, line: at }); last = 'x'; }
      else if (c === '`') template();
      else if (/[\w$]/.test(c)) { let w = c; while (i < src.length && /[\w$]/.test(src[i])) w += src[i++]; last = w; }
      else if (!/\s/.test(c)) { if (c === '{') depth++; else if (c === '}') { if (inTemplate && !depth) return; depth--; } last = c; }
    }
  }
  function template() {
    const at = line; let t = '';
    while (i < src.length) {
      const d = next();
      if (d === '`') break;
      if (d === '\\') t += escape();
      else if (d === '$' && src[i] === '{') { i++; last = '{'; t += GAP; code(true); }
      else t += d;
    }
    out.push({ text: t, line: at }); last = 'x';
  }
  code(false);
  return out;
}

// the pieces of one literal a reader could see: the text between its tags and the words of title and placeholder (not aria-label or alt:
// js/i18n.js never translates attributes read aloud)
export function visible(text) {
  const said = [...text.matchAll(/(?:title|placeholder)="([^"]*)"/g)].map(m => m[1]);
  const body = text.replace(/<(bdi|span|b) [^<>]*data-notr[^<>]*>[\s\S]*?<\/\1>/g, GAP).replace(/<(style|script|svg)[\s\S]*?<\/\1>/g, '<>')
    .replace(/^[^<>]*?"\s*\/?>/, '<>').replace(/<\/?[a-zA-Z][^<>]*(?:>|$)|<>/g, '\n');
  const ent = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', '#39': '\'' };
  return [...said, ...body.split('\n')].map(s => s.replace(/&(amp|lt|gt|nbsp|quot|#39);/g, (_, e) => ent[e]).trim()).filter(Boolean);
}
// words a person reads, not a class, a selector, an id, a path or a piece of CSS
const prose = s => {
  const bare = s.replaceAll(GAP, ' ').trim();
  if (!/[A-Za-z]{2}/.test(bare) || /[֐-׿{}|\\=_]|=>|\/\/|^[#./@?&:-]|^\w+:\S|\.(?:js|json|png|svg|css)\b/.test(bare)) return false;
  return /^[^A-Za-z]*[A-Z][a-z'’]*(?:$|[\s,.:;!?…)])/.test(bare) || (/\s[a-z]+\s/.test(` ${bare} `) && /[.!?…:]$/.test(bare));
};
// has it Hebrew in some form the screen could show: a value can be a number, nothing, a plural "s", or words ("White", "a knight"), in which case
// any dictionary key with the same fixed parts counts
const { HE } = await import(new URL('../js/i18n-he.js', import.meta.url));
const bare = t => t.replace(/⟦\d+⟧/g, '⟦⟧');
const KEYS = Object.keys(HE).map(bare);
const asKey = s => {
  const parts = s.split(GAP).map(p => bare(mask(p).t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (parts.length < 2 || parts.join('').replace(/[^A-Za-z]/g, '').length < 8) return false; // (too little fixed text to tell one sentence from another)
  const re = new RegExp(`^${parts.join('.{0,80}?')}$`);
  return KEYS.some(k => re.test(k));
};
const known = s => [['5', '5'], ['', ''], ['5', 's'], ['5', '']].some(([a, b]) => hasHebrew(s.replace(/(?<=[A-Za-z])\u0001/g, b).replaceAll(GAP, a).trim())) || asKey(s.trim());
export function missingInSource(src) {
  const out = new Map();
  for (const { text, line } of literals(src)) for (const s of visible(text)) {
    if (!prose(s) || known(s)) continue;
    const t = mask(s.replaceAll(GAP, '5')).t; if (!out.has(t)) out.set(t, { key: t, line, text: s.replaceAll(GAP, '${}') });
  }
  return [...out.values()];
}

export async function missingInData(file, path) {
  let P = await import(pathToFileURL(resolve(file)).href); for (const k of path.split('.')) P = P[k];
  const out = new Set();
  const add = s => { if (typeof s !== 'string' || !s.trim()) return; if (!hasHebrew(s)) out.add(mask(s.trim()).t); };
  for (const p of P) {
    add(p.name); add(p.group);
    for (const w of Object.values(p.why || {})) add(w);
    if (p.quiz) { add(p.quiz.q); for (const o of p.quiz.options || []) { add(o.t); add(o.why); } }
    if (p.plan) { add(p.plan.text); add(p.plan.q); for (const o of p.plan.options || []) add(o); }
    if (p.trap) add(p.trap.text);
  }
  return [...out];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, path] = process.argv.slice(2);
  if (!file) { console.error('usage: node tools/he_missing.mjs <file.js> [export.path]'); process.exit(1); }
  process.stdout.write(JSON.stringify(path ? await missingInData(file, path) : missingInSource(readFileSync(file, 'utf8')), null, 1) + '\n');
}
