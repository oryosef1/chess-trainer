// Every opening tree has Hebrew: each name, group, reason, quiz, plan, trap and tree name, with the placeholders of its English key.
// The trees are found, not listed: every *PIECES export of js/ and every tree binifyRep makes, so a new tree cannot ship without Hebrew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { keepsPlaceholders, phHe } from './he-ph.mjs';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_SCANDI } = await import('../js/i18n-he-scandi.js');

const js = new URL('../js/', import.meta.url);
const isTree = v => Array.isArray(v) && v.length > 0 && v.every(p => p && typeof p.id === 'string' && typeof p.moves === 'string');
async function trees() {
  const out = new Map();
  for (const f of readdirSync(js).filter(f => f.endsWith('.js'))) {
    for (const [, name] of readFileSync(new URL(f, js), 'utf8').matchAll(/^export const (\w*PIECES)\b/gm)) {
      const v = (await import(new URL(f, js)))[name];
      if (isTree(v)) out.set(`${f} ${name}`, v);
    }
  }
  const { WPIECES, WORDER } = await import('../js/white.js');
  const { binifyRep, BINI_PIECES } = await import('../js/rep_bini.js');
  for (const [name, v] of Object.entries(BINI_PIECES)) out.set(`rep_bini.js ${name}`, v);
  for (const [name, t] of Object.entries(binifyRep({ WPIECES, WORDER }))) out.set(`rep_bini.js binifyRep().${name}`, t.P);
  return out;
}

// the fields that hold moves and ids, not words
const MOVES = /^\.(id|moves|requires\.\d+|trap\.(start|moves)|quiz\.(before|mark\.\d+|options\.\d+(\.san)?))$/;
function strings(o, path = '', out = []) {
  if (typeof o === 'string') { if (!MOVES.test(path)) out.push([path, o]); }
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) strings(v, `${path}.${k}`, out);
  return out;
}

// The same set of placeholders in the key and its Hebrew. A piece in a compound may be written out in the plural instead ("pawn centre" is
// "מרכז רגלים", "pawn attack" is "התקפת רגלים"), and Hebrew may name it twice ("a queen trade" is "להחליף מלכה במלכה").
const COMPOUND = /⟦(\d+)⟧ (?:centre|attack|chain|pair|majority|storm|structure|break|endings?|trade|race)\b/g;
function samePlaceholders(k, v) {
  const want = new Set(phHe(k).match(/⟦\d+⟧/g)), have = new Set(v.match(/⟦\d+⟧/g));
  const plural = /רגלים|רצים|פרשים|צריחים|מלכות|מלכים/.test(v) ? new Set([...k.matchAll(COMPOUND)].map(m => `⟦${m[1]}⟧`)) : new Set();
  return [...have].every(x => want.has(x)) && [...want].every(x => have.has(x) || plural.has(x));
}

// -> what is wrong with this string's Hebrew, or null
function wrong(s) {
  s = s.trim();
  if (!hasHebrew(s)) return 'no Hebrew';
  const t = mask(s).t, v = HE[t]; // without one it is moves alone, or a word of the screen's own list
  // the trainer translates a quiz reason whole and then drops its first word, so the Hebrew must open the same way
  if (/^Right[.!]/.test(s) && !/^נכון[.!] /.test(v || '')) return `does not open with נכון: ${v}`;
  return v && !samePlaceholders(t, v) ? `placeholders differ: ${v}` : null;
}

test('every opening tree has Hebrew for every text, with the same placeholders', async () => {
  const all = await trees(), bad = new Map();
  for (const [tree, P] of all) for (const p of P) for (const [path, s] of strings(p)) {
    const w = wrong(s);
    if (w && !bad.has(s)) bad.set(s, `${tree}, ${p.id}${path}: ${w}\n    ${mask(s.trim()).t}`);
  }
  assert.ok(all.size >= 14, `only ${all.size} trees found`);
  assert.equal(bad.size, 0, `${bad.size} strings:\n${[...bad.values()].slice(0, 12).join('\n')}`);
});

test('the Scandinavian file keeps each placeholder of its key as many times as the key has it', () => {
  assert.ok(Object.keys(HE_SCANDI).length > 250);
  for (const [k, v] of Object.entries(HE_SCANDI)) { assert.ok(keepsPlaceholders(k, v), `${k}\n${v}`); assert.match(v, /[֐-׿]/, k); }
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes("'./js/i18n-he-scandi.js'"));
});

// The reason after a right answer is shown without its "Right.": the dictionary knows the whole sentence only, so it is translated first.
test('the trainer translates a quiz reason before it drops the first word', () => {
  assert.ok(readFileSync(new URL('app.js', js), 'utf8').includes("say: trNow(o.why || '').replace(/^(?:Right|נכון)[.!]\\s*/, '')"));
});

test("a wrong move's heading is two texts, each with Hebrew: the move it follows and the answer's own words", () => {
  assert.ok(readFileSync(new URL('app.js', js), 'utf8').includes('`<span>After ${esc(label(qk - 1))}:</span> ` : \'\'}<span>${esc(o.t)}</span>?'));
  for (const s of ['After 7.Nf3:', 'After 3...Nxd5:']) assert.ok(hasHebrew(s), s);
});

test('every opening tree has a Hebrew name and subtitle', async () => {
  const { REPCAT } = await import('../js/repcat.js');
  const app = readFileSync(new URL('app.js', js), 'utf8');
  const block = /^const TREES = \{$([\s\S]*?)^\};$/m.exec(app)[1];
  const names = [...block.matchAll(/\b(?:name|sub): '((?:[^'\\]|\\.)*)'/g)].map(m => m[1]);
  assert.ok(names.length >= 16, `only ${names.length} names read from js/app.js`);
  for (const c of Object.values(REPCAT)) { const l = c.lines && c.lines(); if (l && l.name) names.push(l.name, l.sub); }
  assert.deepEqual(names.filter(s => wrong(s.replace(/\\'/g, "'"))), []);
});
