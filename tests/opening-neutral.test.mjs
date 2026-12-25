// The built-in opening texts are read by everyone, so they never say what the reader did in a game, what he usually plays
// or what he already knows. Texts computed from the signed-in user's own games are made at run time and are not here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const js = new URL('../js/', import.meta.url);
const isTree = v => Array.isArray(v) && v.length > 0 && v.every(p => p && typeof p.id === 'string' && typeof p.moves === 'string');

const CLAIMS = [
  /\byou have won with (it|this)\b/i,
  /\b(in|from) (one of )?your (own |last |recent )?games?\b/i,
  /\b(this|that) (was|is) your game\b/i,
  /\bwhat you (played|did)\b/i,
  /\byou (have )?played\b[^.?!]*\bhere\b/i,
  /\bhere and (lost|won)\b/i,
  /\bgame note\b|\bgame \d{6,}/i,
  /\byour (usual|habit|favou?rite|rating)\b/i,
  /\bDragon habit\b/i,
  /\byou already know\b|\byour own line\b/i,
];

// every tree of js/: the *PIECES and BINI_DR exports, what the second repertoire is built into, and its 5...Nc6 texts
async function trees() {
  const out = new Map();
  for (const f of readdirSync(js).filter(f => f.endsWith('.js'))) {
    for (const [, name] of readFileSync(new URL(f, js), 'utf8').matchAll(/^export const (\w*PIECES|BINI_DR)\b/gm)) {
      const v = (await import(new URL(f, js)))[name];
      if (isTree(v)) out.set(`${f} ${name}`, v);
    }
  }
  const { WPIECES, WORDER } = await import('../js/white.js');
  const { binifyRep, BINI_PIECES } = await import('../js/rep_bini.js');
  const { binisDragon, BINI_FIFTH } = await import('../js/dragon.js');
  for (const [name, v] of Object.entries(BINI_PIECES)) out.set(`rep_bini.js ${name}`, v);
  for (const [name, t] of Object.entries(binifyRep({ WPIECES, WORDER }))) out.set(`rep_bini.js binifyRep().${name}`, t.P);
  out.set('dragon.js binisDragon()', binisDragon());
  out.set('dragon.js BINI_FIFTH', Object.entries(BINI_FIFTH).map(([id, v]) => ({ id, ...v })));
  return out;
}

function strings(o, out = []) {
  if (typeof o === 'string') out.push(o);
  else if (o && typeof o === 'object') for (const v of Object.values(o)) strings(v, out);
  return out;
}

test('the patterns catch a claim about the reader\'s games and leave chess talk alone', () => {
  for (const s of ['In your game you played Nxd4 here and lost.', 'That was your game.', 'This is what you played.', 'Twice in your games you played Bxf7+ here.',
    'From your game of 21 December: 7.f3.', 'Game note (game 123456789): Black went 6.Nc6.', 'Your usual setup.', 'This is the Dragon habit.', 'A structure you already know.'])
    assert.ok(CLAIMS.some(r => r.test(s)), s);
  for (const s of ['Rxe4+ looks natural here. Is there something better?', 'Too passive. You played c3 to play d4.', 'After 9.a4 you have lost the right to castle.',
    'You are in your own Accelerated Dragon.'])
    assert.ok(!CLAIMS.some(r => r.test(s)), s);
});

test('no built-in opening text says what the reader did, usually plays or knows', async () => {
  const all = await trees(), bad = [];
  assert.ok(all.size > 10, 'the trees were found');
  for (const [tree, P] of all) for (const p of P) for (const s of strings(p)) if (CLAIMS.some(r => r.test(s))) bad.push(`${tree} ${p.id}: ${s}`);
  assert.deepEqual(bad, []);
});
