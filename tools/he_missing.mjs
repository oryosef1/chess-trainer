// node tools/he_missing.mjs js/caro.js PIECES  -> JSON array of the masked English strings with no Hebrew yet
// (keys exactly as js/i18n.js looks them up: moves, numbers and piece names replaced by ⟦n⟧)
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask } = await import(pathToFileURL(resolve('js/i18n.js')).href);
const { HE } = await import(pathToFileURL(resolve('js/i18n-he.js')).href);
const [file, path] = process.argv.slice(2);
const m = await import(pathToFileURL(resolve(file)).href);
let P = m; for (const k of path.split('.')) P = P[k];
const out = new Set();
const add = s => { if (typeof s !== 'string' || !s.trim()) return; const t = mask(s.trim()).t; if (/[A-Za-z]{2}/.test(t) && !HE[t]) out.add(t); };
for (const p of P) {
  add(p.name); add(p.group);
  for (const w of Object.values(p.why || {})) add(w);
  if (p.quiz) { add(p.quiz.q); for (const o of p.quiz.options || []) { add(o.t); add(o.why); } }
  if (p.plan) { add(p.plan.text); add(p.plan.q); for (const o of p.plan.options || []) add(o); }
  if (p.trap) add(p.trap.text);
}
process.stdout.write(JSON.stringify([...out], null, 1) + '\n');
